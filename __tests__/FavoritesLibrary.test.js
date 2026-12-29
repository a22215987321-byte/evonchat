import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import ProjectFilesPanel from "../components/ProjectFilesPanel";
import FavoritesNavItem from "../components/nav/FavoritesNavItem";
import { filesInLibrary, PROJECT_CAPACITY_BYTES } from "../lib/projectFilesShared";

jest.mock("../lib/projectFilesRepository", () => ({ projectFilesRepository: {} }));
jest.mock("firebase/firestore", () => ({ serverTimestamp: () => ({ seconds: 100 }) }));
// Use Marked's browser build so this CommonJS test renders the same Markdown tables as the app.
jest.mock("marked", () => require(require.resolve("marked").replace("marked.esm.js", "marked.umd.js")));
jest.mock("next/dynamic", () => () => function Editor({ value, onChange, onBlur }) {
  return <textarea aria-label="Test editor" value={value} onChange={e => onChange(e.target.value)} onBlur={onBlur} />;
});

const fixtures = [
  { id: "old-ai", source: "ai-answer", name: "AI 收藏－晚間英文.md", content: "Original answer", size: 40, folder: "" },
  { id: "new-ai", source: "ai-answer", library: "favorites", name: "AI 收藏－日常單字.md", content: "Vocabulary", size: 20, folder: "" },
  { id: "project", name: "Ordinary project.md", content: "Project content", size: 1024 * 1024, folder: "" },
  { id: "project-folder", name: "Project folder", kind: "folder", size: 0 },
];
let dom, root, container, rows, repository, publish, unsubscribe, sequence;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.localStorage = dom.window.localStorage;
  global.HTMLElement = dom.window.HTMLElement; global.getComputedStyle = dom.window.getComputedStyle;
  // React is loaded before this per-test DOM and selects its legacy input-event
  // fallback. Supply that DOM adapter without suppressing real console errors.
  dom.window.HTMLElement.prototype.attachEvent = function (name, listener) { this.addEventListener(name.replace(/^on/, ""), listener); };
  dom.window.HTMLElement.prototype.detachEvent = function (name, listener) { this.removeEventListener(name.replace(/^on/, ""), listener); };
  global.requestAnimationFrame = callback => setTimeout(callback, 0); global.cancelAnimationFrame = clearTimeout;
  global.IS_REACT_ACT_ENVIRONMENT = true; window.innerWidth = 1440; window.confirm = jest.fn(() => true);
  container = document.getElementById("root"); root = createRoot(container);
  rows = fixtures.map(file => ({ ...file })); unsubscribe = jest.fn(); sequence = 0;
  repository = {
    subscribe: jest.fn((_, callback) => { publish = () => callback([...rows]); publish(); return unsubscribe; }),
    create: jest.fn(async data => { const id = "created-" + ++sequence; rows.push({ ...data, id }); publish(); return { id }; }),
    update: jest.fn(async (id, patch) => { rows = rows.map(file => file.id === id ? { ...file, ...patch } : file); publish(); }),
    remove: jest.fn(async id => { rows = rows.filter(file => file.id !== id); publish(); }),
  };
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  for (const key of ["window", "document", "localStorage", "HTMLElement", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "IS_REACT_ACT_ENVIRONMENT"]) delete global[key];
});
const render = async (library = "favorites", props = {}) => act(async () => root.render(<ProjectFilesPanel key={library} library={library} user={{ uid: "owner" }} repository={repository} {...props} />));
const click = async element => { expect(element).toBeTruthy(); await act(async () => Simulate.click(element)); };
const button = (name, scope = document) => [...scope.querySelectorAll("button")].find(el => (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent.trim()) === name);
const dialog = name => document.querySelector('[role="dialog"][aria-label="' + name + '"]');
const card = id => document.querySelector('[data-favorite-card="' + id + '"]');
const fileRow = name => [...container.querySelectorAll(".pf-file")].find(el => el.querySelector(".pf-name")?.textContent === name);
const change = async (element, value) => { expect(element).toBeTruthy(); await act(async () => Simulate.change(element, { target: { value } })); };
const confirmForm = async input => {
  const form = input.closest("form");
  if (form) await act(async () => Simulate.submit(form)); else await click(button("確定"));
};
const openFavorite = async (id = "old-ai") => click(button("開啟 " + rows.find(row => row.id === id).name, card(id)));
const manageFavorite = async (id = "old-ai") => click(button("管理 " + rows.find(row => row.id === id).name, card(id)));
const editFavorite = async (content, id = "old-ai") => {
  await openFavorite(id); await click(button("編輯", dialog("收藏內容")));
  await change(document.querySelector('[aria-label="Test editor"]'), content);
};
const clickReaderBackdrop = async () => {
  const backdrop = document.querySelector('[data-favorites-backdrop="reader"]');
  expect(backdrop).toBeTruthy();
  await act(async () => { Simulate.pointerDown(backdrop, { button: 0, pointerId: 1 }); Simulate.click(backdrop); });
};

test("legacy and new AI favorites use cards without migration writes; projects remain vertical rows", async () => {
  await render();
  expect(document.querySelector("[data-favorites-grid]")).not.toBeNull();
  expect(card("old-ai")).not.toBeNull();
  expect(card("new-ai")).not.toBeNull();
  expect(container.querySelectorAll(".pf-file")).toHaveLength(0); expect(card("project")).toBeNull();
  expect(repository.create).not.toHaveBeenCalled(); expect(repository.update).not.toHaveBeenCalled();
  expect(repository.subscribe).toHaveBeenCalledWith({ uid: "owner", projectId: "default" }, expect.any(Function), expect.any(Function));
  await render("projects");
  expect(document.querySelector("[data-favorites-grid]")).toBeNull();
  expect(container.querySelectorAll(".pf-file")).toHaveLength(1); expect(fileRow("Ordinary project.md")).toBeDefined();
  expect(container.querySelector(".pf-list").textContent).toContain("Project folder");
  expect(container.querySelector(".pf-list").textContent).not.toContain("AI 收藏"); expect(unsubscribe).toHaveBeenCalled();
});

test("manual favorites keep their category and project capacity includes both libraries", async () => {
  expect(filesInLibrary([{ id: "a", library: "favorites" }, { id: "b" }], "favorites")).toEqual([{ id: "a", library: "favorites" }]);
  await render("projects"); expect(container.querySelector(".pf-cap").textContent).toContain("20%");
});

test("search, reading and editing work from a favorite card", async () => {
  const close = jest.fn(); await render("favorites", { onClose: close });
  await click(button("搜尋")); await change(document.querySelector('[placeholder="搜尋收藏"]'), "晚間");
  expect(document.querySelectorAll("[data-favorite-card]")).toHaveLength(1); await openFavorite();
  expect(dialog("收藏內容").textContent).toContain("Original answer");
  await click(button("編輯", dialog("收藏內容"))); await change(document.querySelector('[aria-label="Test editor"]'), "<p>Edited favorite</p>");
  await click(button("關閉閱讀"));
  expect(repository.update).toHaveBeenCalledWith("old-ai", expect.objectContaining({ content: "<p>Edited favorite</p>", format: "html" }));
  expect(dialog("收藏內容")).toBeNull(); expect(dialog("收藏")).not.toBeNull(); expect(close).not.toHaveBeenCalled();
  expect(rows.find(row => row.id === "old-ai").source).toBe("ai-answer");
  await click(button("關閉收藏")); expect(close).toHaveBeenCalledTimes(1);
});

test("outside pointer click closes only the reader; inside clicks leave it open", async () => {
  const close = jest.fn(); await render("favorites", { onClose: close }); await openFavorite();
  const content = dialog("收藏內容").querySelector(".pf-doc");
  await act(async () => { Simulate.pointerDown(content, { button: 0 }); Simulate.click(content); });
  expect(dialog("收藏內容")).not.toBeNull(); await clickReaderBackdrop();
  expect(dialog("收藏內容")).toBeNull(); expect(card("old-ai")).not.toBeNull(); expect(close).not.toHaveBeenCalled();
});

test("dragging from the document to the backdrop does not dismiss the reader", async () => {
  await render(); await openFavorite();
  const content = dialog("收藏內容").querySelector(".pf-doc");
  const backdrop = document.querySelector('[data-favorites-backdrop="reader"]');
  await act(async () => { Simulate.pointerDown(content, { button: 0 }); Simulate.click(backdrop); });
  expect(dialog("收藏內容")).not.toBeNull();
});

test("outside closing flushes unsaved edits before returning to cards", async () => {
  await render(); await editFavorite("<p>Save on outside tap</p>"); await clickReaderBackdrop();
  expect(rows.find(row => row.id === "old-ai").content).toBe("<p>Save on outside tap</p>"); expect(dialog("收藏內容")).toBeNull();
});

test("an in-flight blur save must finish before closing the reader", async () => {
  let resolveWrite;
  repository.update.mockImplementationOnce((id, patch) => new Promise(resolve => {
    resolveWrite = () => { rows = rows.map(row => row.id === id ? { ...row, ...patch } : row); publish(); resolve(); };
  }));
  await render(); await editFavorite("<p>Wait for save</p>");
  await act(async () => Simulate.blur(document.querySelector('[aria-label="Test editor"]')));
  expect(repository.update).toHaveBeenCalledTimes(1); await clickReaderBackdrop(); expect(dialog("收藏內容")).not.toBeNull();
  await act(async () => resolveWrite());
  expect(dialog("收藏內容")).toBeNull(); expect(repository.update).toHaveBeenCalledTimes(1);
  expect(rows.find(row => row.id === "old-ai").content).toBe("<p>Wait for save</p>");
});

test("a failed save keeps the reader and draft, allowing a safe retry", async () => {
  repository.update.mockRejectedValueOnce(new Error("Synthetic save failure"));
  await render(); await editFavorite("<p>Keep my changes</p>"); await clickReaderBackdrop();
  expect(dialog("收藏內容")).not.toBeNull();
  expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p>Keep my changes</p>");
  expect(rows.find(row => row.id === "old-ai").content).toBe("Original answer");
  await click(button("關閉閱讀")); expect(dialog("收藏內容")).toBeNull();
  expect(rows.find(row => row.id === "old-ai").content).toBe("<p>Keep my changes</p>");
});

test("clearing the entire document persists blank content rather than restoring the old answer", async () => {
  await render(); await editFavorite(""); await click(button("關閉閱讀"));
  expect(repository.update).toHaveBeenCalledWith("old-ai", expect.objectContaining({ content: "", size: 0, format: "html" }));
  await openFavorite(); expect(dialog("收藏內容").textContent).not.toContain("Original answer");
});

test("folder cards and new documents retain the favorites category", async () => {
  await render(); await click(button("新增資料夾"));
  const folder = document.querySelector('[aria-label="資料夾名稱"]'); await change(folder, "English"); await confirmForm(folder);
  expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ kind: "folder", library: "favorites", name: "English" }));
  const folderRecord = rows.find(row => row.kind === "folder" && row.library === "favorites"); expect(card(folderRecord.id)).not.toBeNull();
  await click(button("新增檔案"));
  const name = document.querySelector('[aria-label="檔名"]'); await change(name, "English/My examples"); await confirmForm(name);
  expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ name: "My examples.md", folder: "English", library: "favorites", uid: "owner" }));
  expect(rows.find(row => row.id === "project").content).toBe("Project content");
});

test("the card management menu supports rename and delete without touching other files", async () => {
  await render(); await manageFavorite(); await click(button("重新命名", dialog("管理收藏")));
  const input = document.querySelector('[aria-label="名稱"]'); await change(input, "Saved English.md"); await confirmForm(input);
  expect(repository.update).toHaveBeenCalledWith("old-ai", expect.objectContaining({ name: "Saved English.md" }));
  await manageFavorite(); await click(button("刪除", dialog("管理收藏")));
  expect(repository.remove).toHaveBeenCalledWith("old-ai"); expect(rows.some(row => row.id === "project")).toBe(true);
});

test("upload creates favorites and the shared quota counts ordinary project data", async () => {
  await render(); const upload = document.querySelector('input[type="file"]');
  await act(async () => Simulate.change(upload, { target: { files: [{ name: "Import.md", size: 8, text: async () => "Imported" }], value: "" } }));
  expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ name: "Import.md", library: "favorites", content: "Imported" }));
  repository.create.mockClear(); rows.find(row => row.id === "project").size = PROJECT_CAPACITY_BYTES; await act(async () => publish());
  await act(async () => Simulate.change(upload, { target: { files: [{ name: "Blocked.md", size: 8, text: async () => "Too much" }], value: "" } }));
  expect(repository.create).not.toHaveBeenCalled();
});

test("touch-accessible management moves a file into a folder", async () => {
  rows.push({ id: "favorites-folder", kind: "folder", library: "favorites", name: "English", size: 0 });
  await render(); await manageFavorite(); await change(dialog("管理收藏").querySelector('[aria-label="移至資料夾"]'), "English");
  await click(button("移動", dialog("管理收藏")));
  expect(repository.update).toHaveBeenCalledWith("old-ai", expect.objectContaining({ folder: "English" }));
  await click(button("開啟 English", card("favorites-folder"))); expect(card("old-ai")).not.toBeNull();
});

test("touch-accessible ordering persists the new order", async () => {
  await render(); await manageFavorite("new-ai"); await click(button("往前移", dialog("管理收藏")));
  expect(repository.update).toHaveBeenCalledWith("new-ai", expect.objectContaining({ order: 0 }));
  expect(repository.update).toHaveBeenCalledWith("old-ai", expect.objectContaining({ order: 1 }));
  expect([...document.querySelectorAll('[data-favorite-kind="file"]:not([data-shared-favorite])')].map(element => element.dataset.favoriteCard)).toEqual(["new-ai", "old-ai"]);
});

test("renaming and deleting a folder keeps its documents and never touches project folders", async () => {
  rows.push({ id: "favorites-folder", kind: "folder", library: "favorites", name: "English", size: 0 });
  rows.find(row => row.id === "old-ai").folder = "English";
  await render(); await manageFavorite("favorites-folder"); await click(button("重新命名", dialog("管理收藏")));
  const name = document.querySelector('[aria-label="名稱"]'); await change(name, "Practice"); await confirmForm(name);
  expect(rows.find(row => row.id === "old-ai").folder).toBe("Practice");
  await manageFavorite("favorites-folder"); await click(button("刪除", dialog("管理收藏")));
  expect(rows.find(row => row.id === "old-ai").folder).toBe("");
  expect(card("old-ai")).not.toBeNull(); expect(rows.find(row => row.id === "project-folder").name).toBe("Project folder");
});

test("project file editing still saves and closes through the original list interface", async () => {
  const close = jest.fn(); await render("projects", { onClose: close }); await click(fileRow("Ordinary project.md"));
  await click(button("編輯")); await change(document.querySelector('[aria-label="Test editor"]'), "<p>Project edit</p>");
  await click(container.querySelector('.pf-tb-right [title="關閉"]'));
  expect(rows.find(row => row.id === "project").content).toBe("<p>Project edit</p>"); expect(close).toHaveBeenCalledTimes(1);
  expect(document.querySelector("[data-favorites-grid]")).toBeNull();
});

test("project save failures show unsaved status and preserve the draft until a successful retry", async () => {
  repository.update.mockRejectedValueOnce(new Error("Synthetic project save failure"));
  const close = jest.fn(); await render("projects", { onClose: close }); await click(fileRow("Ordinary project.md"));
  await click(button("編輯")); await change(document.querySelector('[aria-label="Test editor"]'), "<p>Keep this project draft</p>");
  await click(container.querySelector('.pf-tb-right [title="關閉"]'));
  expect(container.querySelector(".pf-savestate").textContent).toBe("未儲存");
  expect(close).not.toHaveBeenCalled();
  expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p>Keep this project draft</p>");
  expect(rows.find(row => row.id === "project").content).toBe("Project content");
  await click(container.querySelector('.pf-tb-right [title="關閉"]'));
  expect(rows.find(row => row.id === "project").content).toBe("<p>Keep this project draft</p>");
  expect(close).toHaveBeenCalledTimes(1);
});

test("the shared favorites navigation opens its library", async () => {
  const open = jest.fn(); await act(async () => root.render(<FavoritesNavItem onClick={open} />));
  expect(container.textContent).toContain("收藏"); await click(container.querySelector("button")); expect(open).toHaveBeenCalledTimes(1);
});

test("accounts without private favorites can read both shared Spanish tables without writing to their library", async () => {
  rows = rows.filter(row => row.id === "project"); await render();
  expect(document.querySelectorAll("[data-favorite-card]")).toHaveLength(2);
  expect(container.textContent).not.toContain("點擊 AI 回答下方的收藏圖示");
  for (const [slug, name, headers, terms] of [
    ["adjectives", "西班牙語形容詞與例句.md", ["西語", "中文", "例句"], ["frío", "caliente", "hambriento", "sediento", "cansado", "asustado", "apurado", "afortunado", "dolorido", "interesado"]],
    ["nouns", "西班牙語名詞與詞義.md", ["西語", "詞性", "說明"], ["frío", "calor", "hambre", "sed", "sueño", "miedo", "prisa", "suerte", "dolor", "interés"]],
  ]) {
    const shared = document.querySelector(`[data-shared-favorite="${slug}"]`);
    expect(shared).not.toBeNull();
    expect(button("管理 " + name, shared)).toBeUndefined();
    await click(button("開啟 " + name, shared));
    const reader = dialog("收藏內容");
    expect([...reader.querySelectorAll("thead th")].map(cell => cell.textContent)).toEqual(headers);
    expect([...reader.querySelectorAll("tbody tr")].map(row => row.cells[0].textContent)).toEqual(terms);
    expect(button("編輯", reader)).toBeUndefined();
    await click(button("關閉閱讀", reader));
  }
  expect(repository.create).not.toHaveBeenCalled();
  expect(repository.update).not.toHaveBeenCalled();
  expect(repository.remove).not.toHaveBeenCalled();
  expect(rows).toEqual([fixtures.find(row => row.id === "project")]);
});
