import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import FormattingLibrary from "../components/FormattingLibrary";
import { FORMATTING_TEMPLATES } from "../lib/formattingTemplates";
import { editorHtmlToText } from "../lib/formattingLibrary";
import { PROJECT_CAPACITY_BYTES, FILE_MAX_BYTES } from "../lib/projectFilesShared";

jest.mock("../lib/projectFilesRepository", () => ({ projectFilesRepository: {} }));
jest.mock("firebase/firestore", () => ({ serverTimestamp: () => ({ seconds: 100 }) }));
jest.mock("next/dynamic", () => () => function Editor({ value, onChange }) {
  return <textarea aria-label="Test editor" value={value} onChange={event => onChange(event.target.value)} />;
});

const TEMPLATE_ID = "learning-answer-v1";
const builtin = () => FORMATTING_TEMPLATES.find(template => template.id === TEMPLATE_ID);
const fixture = (id, extra = {}) => ({ id, uid: "owner", projectId: "default", library: "formatting", name: id + ".txt", content: "Original text", size: 13, format: "text", ...extra });
let dom, root, rows, repository, listeners, sequence, originalTemplates;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.HTMLElement = dom.window.HTMLElement;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.attachEvent = function (name, callback) { this.addEventListener(name.replace(/^on/, ""), callback); };
  dom.window.HTMLElement.prototype.detachEvent = function (name, callback) { this.removeEventListener(name.replace(/^on/, ""), callback); };
  dom.window.HTMLElement.prototype.getClientRects = function () { return [{ width: 44, height: 44 }]; };
  window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
  window.confirm = jest.fn(() => true);
  root = createRoot(document.getElementById("root")); rows = []; listeners = new Set(); sequence = 0;
  originalTemplates = JSON.stringify(FORMATTING_TEMPLATES);
  repository = {
    subscribe: jest.fn((scope, next, fail) => {
      const listener = { scope, next, fail }; listeners.add(listener); next([...rows]); return () => listeners.delete(listener);
    }),
    create: jest.fn(async data => { const id = "private-" + ++sequence; rows.push({ id, ...data }); publish(); return { id }; }),
    update: jest.fn(async (id, data) => { rows = rows.map(row => row.id === id ? { ...row, ...data } : row); publish(); }),
    remove: jest.fn(async id => { rows = rows.filter(row => row.id !== id); publish(); }),
  };
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  for (const key of ["window", "document", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"]) delete global[key];
  expect(JSON.stringify(FORMATTING_TEMPLATES)).toBe(originalTemplates);
});
const publish = () => listeners.forEach(listener => listener.next([...rows]));
const render = async (props = {}) => act(async () => root.render(<FormattingLibrary user={{ uid: "owner" }} repository={repository} {...props} />));
const button = (label, scope = document) => [...scope.querySelectorAll("button")].find(node => (node.getAttribute("aria-label") || node.textContent.trim()) === label);
const templateRow = () => document.querySelector(`[data-formatting-template="${TEMPLATE_ID}"]`);
const privateRows = () => [...document.querySelectorAll("[data-formatting-file]")];
const editor = () => document.querySelector('[aria-label="Test editor"]');
const dialog = label => document.querySelector(`[role="dialog"][aria-label="${label}"]`);
const click = async node => { expect(node).toBeTruthy(); await act(async () => Simulate.click(node)); };
const openTemplate = () => click(templateRow()?.querySelector("button"));
const change = async (label, value) => {
  const node = document.querySelector(`input[aria-label="${label}"],textarea[aria-label="${label}"]`); expect(node).toBeTruthy();
  await act(async () => Simulate.change(node, { target: { value } }));
};
const saveTemplate = async (html = "<p>My learning content</p>", name = "我的學習模板.txt") => {
  await openTemplate(); await change("Test editor", html); await change("檔名", name); await click(button("存入格式化"));
};

test("the built-in learning template is available to every account without creating private records", async () => {
  expect(builtin()).toEqual(expect.objectContaining({ id: TEMPLATE_ID, name: "學習回答模板.txt", format: "text" }));
  expect(builtin().content.trim()).not.toBe("");
  for (const uid of ["owner", "second-account"]) {
    await render({ user: { uid } }); expect(templateRow()).toBeTruthy(); expect(privateRows()).toHaveLength(0);
    expect(templateRow().textContent).toContain("學習回答模板.txt");
    expect(templateRow().querySelectorAll("button")).toHaveLength(1);
    await openTemplate(); expect(editorHtmlToText(editor().value)).toBe(builtin().content);
    await click(button("關閉編輯"));
  }
  expect(repository.create).not.toHaveBeenCalled(); expect(repository.update).not.toHaveBeenCalled();
  expect(repository.remove).not.toHaveBeenCalled(); expect(rows).toHaveLength(0);
});

test("saving a template forks a private TXT with the current owner/project and preserves its chosen filename", async () => {
  await render({ projectId: "spanish" }); await saveTemplate("<p><strong>Practice every day</strong></p>", "我的西語模板.txt");
  expect(repository.create).toHaveBeenCalledTimes(1);
  expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ uid: "owner", projectId: "spanish", library: "formatting", sourceTemplateId: TEMPLATE_ID, name: "我的西語模板.txt", content: "Practice every day", editorHtml: "<p><strong>Practice every day</strong></p>", format: "text" }));
  expect(repository.update).not.toHaveBeenCalled(); expect(repository.remove).not.toHaveBeenCalled();
  expect(dialog("編輯格式化")).toBeNull(); expect(templateRow()).toBeNull(); expect(privateRows()).toHaveLength(1);
  expect(rows[0].id).not.toBe(TEMPLATE_ID);
});

test("account A sees its edited copy while account B still sees the original template", async () => {
  await render(); await saveTemplate("<p>Owner private answer</p>");
  const privateId = rows[0].id;
  await render({ user: { uid: "second-account" } }); expect(templateRow()).toBeTruthy(); expect(privateRows()).toHaveLength(0);
  await openTemplate(); expect(editorHtmlToText(editor().value)).toBe(builtin().content);
  expect(editor().value).not.toContain("Owner private answer");
  await render(); expect(templateRow()).toBeNull();
  await click(document.querySelector(`[data-formatting-file="${privateId}"] button`));
  expect(editorHtmlToText(editor().value)).toBe("Owner private answer");
});

test("reopening and saving the same private template updates its own record instead of duplicating it", async () => {
  await render(); await saveTemplate(); const privateId = rows[0].id;
  await click(privateRows()[0].querySelector("button"));
  await change("Test editor", "<p>Updated answer</p>"); await change("檔名", "Revised template.txt"); await click(button("存入格式化"));
  expect(repository.create).toHaveBeenCalledTimes(1); expect(repository.update).toHaveBeenCalledTimes(1);
  expect(repository.update).toHaveBeenCalledWith(privateId, expect.objectContaining({ uid: "owner", projectId: "default", sourceTemplateId: TEMPLATE_ID, name: "Revised template.txt", content: "Updated answer" }));
  expect(rows).toHaveLength(1); expect(templateRow()).toBeNull(); expect(privateRows()).toHaveLength(1);
});

test("deleting the private copy reveals the unchanged built-in and never deletes a shared record", async () => {
  await render(); await saveTemplate(); const privateId = rows[0].id;
  await click(button("刪除 我的學習模板.txt"));
  expect(repository.remove).toHaveBeenCalledTimes(1); expect(repository.remove).toHaveBeenCalledWith(privateId);
  expect(privateRows()).toHaveLength(0); expect(templateRow()).toBeTruthy();
  await openTemplate(); expect(editorHtmlToText(editor().value)).toBe(builtin().content);
});

test("other owners, projects, libraries and folders cannot hide the shared template", async () => {
  rows = [
    fixture("other-owner", { sourceTemplateId: TEMPLATE_ID, uid: "other" }),
    fixture("other-project", { sourceTemplateId: TEMPLATE_ID, projectId: "other" }),
    fixture("project-file", { sourceTemplateId: TEMPLATE_ID, library: undefined }),
    fixture("favorite", { sourceTemplateId: TEMPLATE_ID, library: "favorites" }),
    fixture("folder", { sourceTemplateId: TEMPLATE_ID, kind: "folder" }),
  ];
  await render(); expect(templateRow()).toBeTruthy(); expect(privateRows()).toHaveLength(0);
  await saveTemplate();
  expect(repository.create).toHaveBeenCalledTimes(1); expect(repository.update).not.toHaveBeenCalled();
  expect(rows.slice(0, 5).map(row => row.content)).toEqual(Array(5).fill("Original text"));
});

test("the same owner gets the original template in another project and the override only in its saved project", async () => {
  await render({ projectId: "first" }); await saveTemplate("<p>First project</p>");
  await render({ projectId: "second" }); expect(templateRow()).toBeTruthy(); expect(privateRows()).toHaveLength(0);
  await saveTemplate("<p>Second project</p>");
  expect(rows.map(row => row.projectId)).toEqual(["first", "second"]);
  await render({ projectId: "first" }); expect(templateRow()).toBeNull(); expect(privateRows()).toHaveLength(1);
  await click(privateRows()[0].querySelector("button")); expect(editorHtmlToText(editor().value)).toBe("First project");
});

test("cancelling a dirty template close retains the draft and confirmed discard writes nothing", async () => {
  await render(); await openTemplate(); await change("Test editor", "<p>Unsaved personal draft</p>");
  window.confirm.mockReturnValueOnce(false); await click(button("關閉編輯"));
  expect(editor().value).toBe("<p>Unsaved personal draft</p>"); expect(repository.create).not.toHaveBeenCalled();
  await click(button("關閉編輯")); expect(editor()).toBeNull(); expect(templateRow()).toBeTruthy();
  await openTemplate(); expect(editorHtmlToText(editor().value)).toBe(builtin().content);
  expect(repository.create).not.toHaveBeenCalled(); expect(repository.update).not.toHaveBeenCalled();
});

test("a failed template save preserves content, filename and original, then retry creates only a private copy", async () => {
  repository.create.mockRejectedValueOnce(new Error("Synthetic save failure"));
  await render(); await saveTemplate("<p>Keep the pending answer</p>", "Pending template.txt");
  expect(editor().value).toBe("<p>Keep the pending answer</p>");
  expect(document.querySelector('[aria-label="檔名"]').value).toBe("Pending template.txt");
  expect(dialog("編輯格式化").textContent).toContain("儲存失敗"); expect(rows).toHaveLength(0);
  await click(button("存入格式化")); expect(rows).toHaveLength(1); expect(rows[0].sourceTemplateId).toBe(TEMPLATE_ID);
  expect(repository.update).not.toHaveBeenCalled(); expect(dialog("編輯格式化")).toBeNull();
});

test("the public template consumes no private capacity until saved, and saving enforces normal file limits", async () => {
  rows = [fixture("project", { library: undefined, size: PROJECT_CAPACITY_BYTES - 4 })];
  await render(); expect(templateRow()).toBeTruthy(); expect(repository.create).not.toHaveBeenCalled();
  await saveTemplate("<p>One</p>"); expect(rows.at(-1).size).toBe(3); expect(repository.create).toHaveBeenCalledTimes(1);
  await click(privateRows()[0].querySelector("button")); await change("Test editor", "<p>Too long</p>"); await click(button("存入格式化"));
  expect(repository.update).not.toHaveBeenCalled(); expect(dialog("編輯格式化").textContent).toContain("5 MB");
  await change("Test editor", "<p>" + "a".repeat(FILE_MAX_BYTES + 1) + "</p>"); await click(button("存入格式化"));
  expect(repository.update).not.toHaveBeenCalled(); expect(dialog("編輯格式化").textContent).toContain("512 KB");
});

test("a public template opens during a pending subscription but does not save before ownership data is ready", async () => {
  let receive;
  repository.subscribe.mockImplementationOnce((scope, next) => { receive = next; return jest.fn(); });
  await render(); expect(templateRow()).toBeTruthy(); await openTemplate();
  expect(editorHtmlToText(editor().value)).toBe(builtin().content); expect(button("存入格式化").disabled).toBe(true);
  await change("Test editor", "<p>Pending personal version</p>"); await click(button("存入格式化"));
  expect(repository.create).not.toHaveBeenCalled();
  await act(async () => receive([])); expect(button("存入格式化").disabled).toBe(false);
  expect(editor().value).toBe("<p>Pending personal version</p>");
});

test("a private copy arriving after the public template was opened is updated once, with its previous quota replaced", async () => {
  let receive;
  repository.subscribe.mockImplementationOnce((scope, next) => { receive = next; return jest.fn(); });
  await render(); await openTemplate(); await change("Test editor", "<p>Current draft</p>");
  rows = [
    fixture("existing-private", { sourceTemplateId: TEMPLATE_ID, size: FILE_MAX_BYTES }),
    fixture("project", { library: undefined, size: PROJECT_CAPACITY_BYTES - FILE_MAX_BYTES }),
  ];
  await act(async () => receive([...rows])); await click(button("存入格式化"));
  expect(repository.create).not.toHaveBeenCalled(); expect(repository.update).toHaveBeenCalledTimes(1);
  expect(repository.update).toHaveBeenCalledWith("existing-private", expect.objectContaining({ sourceTemplateId: TEMPLATE_ID, content: "Current draft", uid: "owner", projectId: "default" }));
  expect(rows.filter(row => row.sourceTemplateId === TEMPLATE_ID)).toHaveLength(1);
  expect(dialog("編輯格式化")).toBeNull();
});

test("the built-in remains usable after private loading fails and a retry preserves the template draft", async () => {
  repository.subscribe.mockImplementationOnce((scope, next, fail) => { fail({ code: "unavailable" }); return jest.fn(); });
  await render(); expect(templateRow()).toBeTruthy(); await openTemplate();
  await change("Test editor", "<p>Draft after load failure</p>"); expect(button("存入格式化").disabled).toBe(true);
  await click(button("重試")); expect(editor().value).toBe("<p>Draft after load failure</p>");
  expect(button("存入格式化").disabled).toBe(false); await click(button("存入格式化"));
  expect(rows[0].sourceTemplateId).toBe(TEMPLATE_ID); expect(rows[0].content).toBe("Draft after load failure");
});

test("signed-out visitors can read the shared source without subscribing or writing private data", async () => {
  await render({ user: null }); expect(templateRow()).toBeTruthy(); await openTemplate();
  expect(editorHtmlToText(editor().value)).toBe(builtin().content); expect(button("存入格式化").disabled).toBe(true);
  await click(button("存入格式化")); expect(repository.subscribe).not.toHaveBeenCalled();
  expect(repository.create).not.toHaveBeenCalled(); expect(repository.update).not.toHaveBeenCalled();
});

test("switching accounts during a pending fork cannot close or overwrite another account's template draft", async () => {
  let complete;
  repository.create.mockImplementationOnce(data => new Promise(resolve => { complete = () => { rows.push({ id: "old-fork", ...data }); publish(); resolve({ id: "old-fork" }); }; }));
  await render(); await saveTemplate("<p>Account A fork</p>");
  await render({ user: { uid: "account-b" } }); await openTemplate(); await change("Test editor", "<p>Account B draft</p>");
  await act(async () => complete());
  expect(editor().value).toBe("<p>Account B draft</p>"); expect(privateRows()).toHaveLength(0);
  expect(rows[0].uid).toBe("owner"); expect(rows[0].content).toBe("Account A fork");
});

test("template search and private search share the visible filter without confusing their storage types", async () => {
  rows = [fixture("notes")]; await render(); await click(button("搜尋格式化"));
  await change("搜尋格式化", "學習回答"); expect(templateRow()).toBeTruthy(); expect(privateRows()).toHaveLength(0);
  await change("搜尋格式化", "notes"); expect(templateRow()).toBeNull(); expect(privateRows()).toHaveLength(1);
  await change("搜尋格式化", "no-matching-name"); expect(templateRow()).toBeNull(); expect(privateRows()).toHaveLength(0);
  expect(document.body.textContent).toContain("找不到文件");
});
