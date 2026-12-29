import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import FormattingLibrary from "../components/FormattingLibrary";
import { editorHtmlToText, formattingCapacityError, formattingDocumentForSave, formattingEditorHtml, formattingFilename, formattingFilenameFromContent, sanitizeFormattingHtml, storedTextSize, textToEditorHtml } from "../lib/formattingLibrary";
import { byteLen, FILE_MAX_BYTES, PROJECT_CAPACITY_BYTES, filesInLibrary } from "../lib/projectFilesShared";

jest.mock("../lib/projectFilesRepository", () => ({ projectFilesRepository: {} }));
jest.mock("firebase/firestore", () => ({ serverTimestamp: () => ({ seconds: 100 }) }));
jest.mock("next/dynamic", () => () => function Editor({ value, onChange }) {
  return <textarea aria-label="Test editor" value={value} onChange={event => onChange(event.target.value)} />;
});

const fixture = (id, extra = {}) => ({ id, uid: "owner", projectId: "default", library: "formatting", name: id + ".txt", content: "Original text", size: 13, format: "text", ...extra });
let dom, root, container, rows, repository, publish, sequence;
beforeEach(() => {
  dom = new JSDOM('<button id="outside">Outside</button><div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.HTMLElement = dom.window.HTMLElement;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.attachEvent = function (name, callback) { this.addEventListener(name.replace(/^on/, ""), callback); };
  dom.window.HTMLElement.prototype.detachEvent = function (name, callback) { this.removeEventListener(name.replace(/^on/, ""), callback); };
  // JSDOM has no layout. Give focusable elements a visible rectangle so the
  // actual focus-cycle code is exercised rather than its empty-panel fallback.
  dom.window.HTMLElement.prototype.getClientRects = function () { return [{ width: 44, height: 44 }]; };
  window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
  window.cancelAnimationFrame = id => window.clearTimeout(id);
  window.confirm = jest.fn(() => true);
  container = document.getElementById("root"); root = createRoot(container); sequence = 0;
  rows = [fixture("notes"), fixture("project", { library: undefined, size: 100 }), fixture("favorite", { library: "favorites", size: 40 }), fixture("foreign", { uid: "someone-else" }), fixture("other-project", { projectId: "other" })];
  repository = {
    subscribe: jest.fn((_, callback) => { publish = () => callback([...rows]); publish(); return jest.fn(); }),
    create: jest.fn(async data => { const id = "created-" + ++sequence; rows.push({ id, ...data }); publish(); return { id }; }),
    update: jest.fn(async (id, patch) => { rows = rows.map(row => row.id === id ? { ...row, ...patch } : row); publish(); }),
    remove: jest.fn(async id => { rows = rows.filter(row => row.id !== id); publish(); }),
  };
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  for (const key of ["window", "document", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"]) delete global[key];
});
const render = async (props = {}) => act(async () => root.render(<FormattingLibrary user={{ uid: "owner" }} repository={repository} {...props} />));
const dialog = label => document.querySelector('[role="dialog"][aria-label="' + label + '"]');
const button = (label, scope = document) => [...scope.querySelectorAll("button")].find(node => (node.getAttribute("aria-label") || node.textContent.trim()) === label);
const click = async node => { expect(node).toBeTruthy(); await act(async () => Simulate.click(node)); };
const change = async (label, value) => { const node = document.querySelector('input[aria-label="' + label + '"],textarea[aria-label="' + label + '"]'); expect(node).toBeTruthy(); await act(async () => Simulate.change(node, { target: { value } })); };
const outside = async kind => {
  const node = document.querySelector('[data-formatting-backdrop="' + kind + '"]'); expect(node).toBeTruthy();
  await act(async () => { Simulate.pointerDown(node, { button: 0 }); Simulate.click(node); });
};
const frame = async () => act(async () => { await new Promise(resolve => window.setTimeout(resolve, 5)); });
const key = async (value, shiftKey = false) => act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: value, shiftKey, bubbles: true, cancelable: true })));

test("plain TXT conversion preserves literal text and line breaks without HTML execution", () => {
  const raw = '<script>alert("x")</script> & <b>literal</b>\n第二行\n';
  expect(editorHtmlToText(textToEditorHtml(raw))).toBe(raw);
  expect(editorHtmlToText('<h2>Heading</h2><p>Hello <strong>world</strong> &amp; everyone<br>Next</p><script>bad()</script>')).toBe("Heading\n\nHello world & everyone\nNext\n\n");
  expect(editorHtmlToText('<ul><li><p>First</p></li><li>Second</li></ul><p>Done</p>')).toBe("• First\n• Second\n\nDone");
  expect(editorHtmlToText('<table><tbody><tr><td>A</td><td>B</td></tr><tr><td>C</td><td>D</td></tr></tbody></table>')).toBe("A\tB\nC\tD\n");
  expect(editorHtmlToText("<p></p>")).toBe("");
});

test("TXT filenames and shared capacity enforce existing limits", () => {
  expect(formattingFilename("  My notes.md  ")).toBe("My notes.txt");
  expect(formattingFilename("bad/name:here.html")).toBe("bad name here.txt");
  expect(formattingFilename(" ")).toBe("未命名.txt");
  expect(formattingCapacityError([], FILE_MAX_BYTES + 1)).toBe("單檔上限 512 KB");
  expect(formattingCapacityError([{ id: "x", size: PROJECT_CAPACITY_BYTES }], 1)).toContain("5 MB");
  expect(formattingCapacityError([{ id: "x", size: PROJECT_CAPACITY_BYTES }], 1, "x")).toBe("");
  expect(formattingCapacityError([{ kind: "folder", size: PROJECT_CAPACITY_BYTES }], 1)).toBe("");
});

test("formatting list isolates owners, project ids and other libraries", async () => {
  await render();
  expect(repository.subscribe).toHaveBeenCalledWith({ uid: "owner", projectId: "default" }, expect.any(Function), expect.any(Function));
  expect(document.querySelectorAll("[data-formatting-file]")).toHaveLength(1);
  expect(button("編輯 notes.txt")).toBeDefined(); expect(button("編輯 foreign.txt")).toBeUndefined();
  expect(filesInLibrary(rows, "projects").some(row => row.library === "formatting")).toBe(false);
  expect(filesInLibrary(rows, "favorites").some(row => row.library === "formatting")).toBe(false);
  await click(button("搜尋格式化")); await change("搜尋格式化", "missing");
  expect(document.querySelectorAll("[data-formatting-file]")).toHaveLength(0);
  await change("搜尋格式化", "notes"); expect(document.querySelectorAll("[data-formatting-file]")).toHaveLength(1);
});

test("automatic TXT names use the first English vocabulary or phrase with safe fallbacks", () => {
  for (const [content, expected] of [
    ["Crowded with 是一個非常實用的固定搭配。", "Crowded with.txt"],
    ["  # 1. pull an all-nighter（短語）\n其他內容", "pull an all-nighter.txt"],
    ["中文說明：don't give up — 不要放棄", "don't give up.txt"],
    ["Mother’s day：母親節", "Mother’s day.txt"],
    ["Crowded\nwith", "Crowded.txt"],
    ["• crowded\t with, packed with", "crowded with.txt"],
    ["Only中文next phrase", "Only.txt"],
  ]) expect(formattingFilenameFromContent(content, "Old.txt")).toBe(expected);
  expect(formattingFilenameFromContent("純中文內容", "學習.md")).toBe("學習.txt");
  expect(formattingFilenameFromContent("")).toBe("未命名.txt");
  const long = formattingFilenameFromContent("Practice ".repeat(40));
  expect(long.length).toBeLessThanOrEqual(124);
  expect(long).toMatch(/Practice\.txt$/);
});

test("saving existing content keeps TXT and restores bold formatting on reopening the same file", async () => {
  await render(); await click(button("編輯 notes.txt"));
  await change("檔名", "Old title.txt");
  await change("Test editor", "<p><strong>Crowded with</strong> 是一個固定搭配。</p>");
  await click(button("存入格式化"));
  expect(repository.update).toHaveBeenCalledWith("notes", expect.objectContaining({ name: "Crowded with.txt", content: "Crowded with 是一個固定搭配。", editorHtml: "<p><strong>Crowded with</strong> 是一個固定搭配。</p>", format: "text" }));
  expect(repository.create).not.toHaveBeenCalled();
  await click(button("編輯 Crowded with.txt"));
  expect(document.querySelector('[aria-label="檔名"]').value).toBe("Crowded with.txt");
  expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p><strong>Crowded with</strong> 是一個固定搭配。</p>");
});

test("rich sidecars retain headings, lists and supported style while counting TXT and HTML bytes", () => {
  const html = '<h2 style="text-align: center">Practice</h2><ul><li><p><strong>中文</strong> <em>one</em></p></li></ul><p><span style="font-size: 24px; color: red">Two</span></p>';
  const saved = formattingDocumentForSave(html);
  expect(saved.content).toBe("Practice\n\n• 中文 one\n\nTwo");
  expect(saved.editorHtml).toContain("<h2"); expect(saved.editorHtml).toContain("<ul>");
  expect(saved.editorHtml).toContain("<strong>中文</strong>"); expect(saved.editorHtml).toContain("<em>one</em>");
  expect(saved.editorHtml).toContain("font-size: 24px"); expect(saved.editorHtml).toContain("text-align: center");
  expect(saved.size).toBe(byteLen(saved.content) + byteLen(saved.editorHtml));
  expect(formattingEditorHtml(saved)).toBe(saved.editorHtml);
  expect(storedTextSize({ ...saved, size: byteLen(saved.content) })).toBe(saved.size);
});

const tableHtml = (cellValues = [["Word", "Meaning"], ["Practice", "練習"], ["", ""], ["", ""]]) =>
  '<div class="tableWrapper"><table style="min-width: 180px"><colgroup><col style="min-width: 90px"><col style="min-width: 90px"></colgroup><tbody>' +
  cellValues.map((values, row) => '<tr>' + values.map(value => {
    const tag = row === 0 ? "th" : "td";
    return `<${tag} colspan="1" rowspan="1"><p>${value}</p></${tag}>`;
  }).join("") + '</tr>').join("") + '</tbody></table></div>';

test("real Tiptap wrapper and column markup preserve table structure and canonical TXT rows", () => {
  const saved = formattingDocumentForSave(tableHtml());
  expect(saved.content).toBe("Word\tMeaning\nPractice\t練習\n\t\n\t\n");
  expect(saved.editorHtml).toContain('<div class="tableWrapper"><table>');
  expect(saved.editorHtml).toContain('<colgroup><col style="min-width: 90px;"><col style="min-width: 90px;"></colgroup>');
  expect(saved.editorHtml.match(/<tr>/g)).toHaveLength(4);
  expect(saved.editorHtml.match(/<th /g)).toHaveLength(2);
  expect(saved.editorHtml.match(/<td /g)).toHaveLength(6);
  expect(saved.size).toBe(byteLen(saved.content) + byteLen(saved.editorHtml));
  expect(formattingEditorHtml(saved)).toBe(saved.editorHtml);
  expect(editorHtmlToText(saved.editorHtml)).toBe(saved.content);
});

test("blank table grids and structurally empty tables keep their HTML sidecar", () => {
  const blank = formattingDocumentForSave(tableHtml(Array.from({ length: 4 }, () => ["", ""])));
  expect(blank.content).toBe("\t\n\t\n\t\n\t\n");
  expect(blank.editorHtml).toContain('<table>');
  expect(formattingEditorHtml(blank)).toBe(blank.editorHtml);
  const empty = formattingDocumentForSave('<div class="tableWrapper"><table><tbody></tbody></table></div>');
  expect(empty.content).toBe(""); expect(empty.editorHtml).toContain('<table><tbody></tbody></table>');
  expect(empty.size).toBe(byteLen(empty.editorHtml));
  expect(formattingEditorHtml(empty)).toBe(empty.editorHtml);
  expect(formattingDocumentForSave('<p></p>')).toEqual({ content: "", editorHtml: "", size: 0 });
});

test("saved tables reopen as editable HTML and keep existing bold cells", async () => {
  await render(); await click(button("新增文字"));
  await change("Test editor", tableHtml([["Word", "Meaning"], ["<strong>Practice</strong>", "練習"]]));
  await click(button("存入格式化"));
  const record = rows.find(row => row.id === "created-1");
  expect(record).toMatchObject({ name: "Word Meaning.txt", format: "text", content: "Word\tMeaning\nPractice\t練習\n" });
  expect(record.editorHtml).toContain('<strong>Practice</strong>');
  expect(record.size).toBe(byteLen(record.content) + byteLen(record.editorHtml));
  await click(button("編輯 Word Meaning.txt"));
  const reopened = document.querySelector('[aria-label="Test editor"]').value;
  expect(reopened).toBe(record.editorHtml); expect(reopened).toContain('<tbody><tr><th');
});

test("table headers and footers retain text while bounded cell spans and widths remain editable", () => {
  const raw = '<table><colgroup><col width="120"><col style="width: 180px"></colgroup><thead><tr><th colspan="2" rowspan="1" colwidth="120,180"><p>Summary</p></th></tr></thead><tbody><tr><td rowspan="2" colwidth="120" align="right"><p>A</p></td><td colwidth="180"><p>B</p></td></tr><tr><td><p>C</p></td></tr></tbody><tfoot><tr><td colspan="2"><p>Total</p></td></tr></tfoot></table>';
  const saved = formattingDocumentForSave(raw);
  expect(saved.content).toBe("Summary\nA\tB\nC\nTotal\n");
  expect(saved.editorHtml).toContain('<thead>'); expect(saved.editorHtml).toContain('<tfoot>');
  expect(saved.editorHtml).toContain('colspan="2"'); expect(saved.editorHtml).toContain('rowspan="2"');
  expect(saved.editorHtml).toContain('colwidth="120,180"'); expect(saved.editorHtml).toContain('width="120"');
  expect(saved.editorHtml).toContain('text-align: right'); expect(saved.editorHtml).not.toContain('align="');
  expect(formattingEditorHtml(saved)).toBe(saved.editorHtml);
});

test("table sanitization rejects unsafe markup, unbounded spans and non-column sizing", () => {
  const raw = '<div class="tableWrapper hidden" onclick="window.evil=1"><table style="position:fixed;width:999999px;background:url(https://example.invalid)"><colgroup><col width="999999" style="width:calc(100vw);min-width:999999px"><col width="150" style="width:150px;background-image:url(https://example.invalid)"></colgroup><tbody><tr><th colspan="999999" rowspan="0" colwidth="999999" onmouseover="window.evil=1"><p>Safe<img src=x onerror="window.evil=1"><script>window.evil=1</script></p></th><td colspan="2" rowspan="2" colwidth="120,200" style="text-align:center;filter:url(https://example.invalid)"><p>Cell</p></td></tr></tbody></table></div><p colspan="2" rowspan="2" colwidth="100,100" width="10" class="tableWrapper">End</p>';
  const safe = sanitizeFormattingHtml(raw);
  expect(safe).not.toMatch(/999999|onmouseover|onclick|onerror|script|<img|background|position|filter|url\(|calc\(|class="[^"]*hidden/i);
  expect(safe).toContain('<div class="tableWrapper"><table>');
  expect(safe).toContain('<th><p>Safe</p></th>');
  expect(safe).toContain('colspan="2" rowspan="2" colwidth="120,200"');
  expect(safe).toContain('<col width="150" style="width: 150px;">');
  expect(safe).toContain('<p>End</p>'); expect(window.evil).toBeUndefined();
  const invalidWidth = sanitizeFormattingHtml('<table><tbody><tr><td colspan="2" colwidth="100"><p>A</p></td><td colwidth="2001"><p>B</p></td><td colwidth="-1"><p>C</p></td></tr></tbody></table>');
  expect(invalidWidth).not.toContain('colwidth=');
  expect(formattingEditorHtml({ content: "Changed TXT", editorHtml: tableHtml() })).toBe('<p>Changed TXT</p>');
});

test("plain TXT and empty drafts do not store redundant sidecars", () => {
  expect(formattingDocumentForSave("<p>First<br>第二行</p>")).toEqual({ content: "First\n第二行", editorHtml: "", size: byteLen("First\n第二行") });
  expect(formattingDocumentForSave("<p></p>")).toEqual({ content: "", editorHtml: "", size: 0 });
  expect(formattingEditorHtml({ content: '<b>literal</b>\nNext' })).toBe('<p>&lt;b&gt;literal&lt;/b&gt;<br>Next</p>');
});

test("untrusted sidecar markup is sanitized without executing scripts or retaining unsafe styles", () => {
  const html = '<p onclick="window.evil=1" style="text-align:center;position:fixed;background-image:url(https://example.invalid/pixel)"><strong>Original text</strong><script>window.evil=1</script><img src=x onerror="window.evil=1"><iframe srcdoc="bad"></iframe></p>';
  const clean = formattingEditorHtml({ content: "Original text", editorHtml: html });
  expect(clean).toContain('<strong>Original text</strong>');
  expect(clean).toContain('text-align: center');
  expect(clean).not.toMatch(/onclick|script|img|iframe|position|background|url\(/i);
  expect(window.evil).toBeUndefined();
  const styles = sanitizeFormattingHtml('<p start="9" style="color:rgb(10,20,30);font-size:24px;display:none;transform:rotate(1deg)">Safe</p><ol start="3"><li>Three</li></ol>');
  expect(styles).toContain('font-size: 24px'); expect(styles).toContain('color: rgb(10, 20, 30)');
  expect(styles).not.toMatch(/display|transform|<p start/); expect(styles).toContain('<ol start="3">');
});

test("stale, malformed and text-changing sidecars fall back to literal TXT", () => {
  for (const editorHtml of ['<p><strong>Old words</strong></p>', 10, { text: 'anything' }, '<p><strong>New &amp; words</strong></p>']) {
    expect(formattingEditorHtml({ content: 'New <words>', editorHtml })).toBe('<p>New &lt;words&gt;</p>');
  }
  expect(formattingEditorHtml({ content: 'New text', editorHtml: '<script>New text</script>' })).toBe('<p>New text</p>');
});

test("removing rich content overwrites its old sidecar and keeps empty document size zero", async () => {
  rows[0] = fixture("notes", { content: "Original text", editorHtml: '<p><strong>Original text</strong></p>', size: 48 });
  await render(); await click(button("編輯 notes.txt"));
  expect(document.querySelector('[aria-label="Test editor"]').value).toContain('<strong>Original text</strong>');
  await change("Test editor", '<p></p>'); await click(button("存入格式化"));
  expect(repository.update).toHaveBeenCalledWith("notes", expect.objectContaining({ content: '', editorHtml: '', size: 0 }));
  await click(button("編輯 notes.txt")); expect(document.querySelector('[aria-label="Test editor"]').value).toBe('<p></p>');
});

test("combined sidecar bytes enforce the per-file and shared limits before writing", async () => {
  await render(); await click(button("新增文字"));
  const plainUnderLimit = 'a'.repeat(FILE_MAX_BYTES / 2);
  await change("Test editor", '<p><strong>' + plainUnderLimit + '</strong></p>'); await click(button("存入格式化"));
  expect(repository.create).not.toHaveBeenCalled(); expect(dialog("編輯格式化").textContent).toContain("512 KB");
  rows[1].size = PROJECT_CAPACITY_BYTES - 200;
  await act(async () => publish());
  await change("Test editor", '<p><strong>' + 'b'.repeat(100) + '</strong></p>'); await click(button("存入格式化"));
  expect(repository.create).not.toHaveBeenCalled(); expect(dialog("編輯格式化").textContent).toContain("5 MB");
});

test("saving a new rich editor draft creates real TXT and closes only editor", async () => {
  const onClose = jest.fn(); await render({ onClose }); const opener = button("新增文字"); await click(opener);
  await change("檔名", "Old title.html"); await change("Test editor", "<h2>Practice</h2><p>One <strong>two</strong><br>三</p>");
  await click(button("存入格式化")); await frame();
  expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ uid: "owner", projectId: "default", library: "formatting", name: "Practice.txt", format: "text", content: "Practice\n\nOne two\n三" }));
  expect(dialog("編輯格式化")).toBeNull(); expect(dialog("格式化")).not.toBeNull(); expect(onClose).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(opener); expect(document.body.style.overflow).toBe("hidden");
});

test("reopening plain text escapes markup, updating retains record and empty content saves", async () => {
  rows[0].content = '<img src=x onerror=alert(1)>\nSecond'; await render();
  const opener = button("編輯 notes.txt"); await click(opener);
  expect(document.querySelector('[aria-label="Test editor"]').value).toBe('<p>&lt;img src=x onerror=alert(1)&gt;<br>Second</p>');
  await change("Test editor", "<p></p>"); await click(button("存入格式化")); await frame();
  expect(repository.update).toHaveBeenCalledWith("notes", expect.objectContaining({ content: "", size: 0, format: "text", library: "formatting" }));
  expect(repository.create).not.toHaveBeenCalled(); expect(document.activeElement).toBe(opener);
});

test("failed write retains editable draft and retries safely", async () => {
  repository.update.mockRejectedValueOnce(new Error("Synthetic failure")); await render(); await click(button("編輯 notes.txt"));
  await change("Test editor", "<p>Keep this draft</p>"); await click(button("存入格式化"));
  expect(dialog("編輯格式化")).not.toBeNull(); expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p>Keep this draft</p>");
  expect(dialog("編輯格式化").textContent).toContain("儲存失敗"); expect(rows[0].content).toBe("Original text");
  await click(button("存入格式化")); expect(dialog("編輯格式化")).toBeNull(); expect(rows[0].content).toBe("Keep this draft");
});

test("pending writes prevent duplicate saves and dismissal", async () => {
  let finish; repository.create.mockImplementationOnce(data => new Promise(resolve => { finish = () => { rows.push(fixture("saved", data)); publish(); resolve({ id: "saved" }); }; }));
  await render(); await click(button("新增文字")); await change("Test editor", "<p>Pending</p>");
  const save = button("存入格式化"); await act(async () => { Simulate.click(save); Simulate.click(save); });
  await outside("editor"); await key("Escape"); expect(dialog("編輯格式化")).not.toBeNull(); expect(repository.create).toHaveBeenCalledTimes(1);
  expect(button("關閉編輯").disabled).toBe(true); await act(async () => finish()); expect(dialog("編輯格式化")).toBeNull();
});

test("outside click on dirty editor can cancel discard, while confirmed discard closes only editor", async () => {
  const onClose = jest.fn(); await render({ onClose }); await click(button("新增文字")); await change("Test editor", "<p>Unsaved</p>");
  window.confirm.mockReturnValueOnce(false); await outside("editor");
  expect(dialog("編輯格式化")).not.toBeNull(); expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p>Unsaved</p>");
  await outside("editor"); expect(dialog("編輯格式化")).toBeNull(); expect(dialog("格式化")).not.toBeNull(); expect(onClose).not.toHaveBeenCalled();
  await outside("library"); expect(onClose).toHaveBeenCalledTimes(1); expect(repository.create).not.toHaveBeenCalled();
});

test("drag from editor content onto backdrop never dismisses", async () => {
  await render(); await click(button("新增文字")); const editor = document.querySelector('[aria-label="Test editor"]');
  const backdrop = document.querySelector('[data-formatting-backdrop="editor"]');
  await act(async () => { Simulate.pointerDown(editor); Simulate.click(backdrop); }); expect(dialog("編輯格式化")).not.toBeNull();
});

test("Tab and Shift+Tab stay in active editor, then closing returns original file focus", async () => {
  await render(); const opener = button("編輯 notes.txt"); await click(opener);
  expect(document.activeElement).toBe(document.querySelector('[aria-label="檔名"]'));
  expect(dialog("格式化").hasAttribute("inert")).toBe(true);
  button("存入格式化").focus(); await key("Tab"); expect(document.activeElement).toBe(document.querySelector('[aria-label="檔名"]'));
  await key("Tab", true); expect(document.activeElement).toBe(button("存入格式化"));
  await key("Escape"); await frame(); expect(document.activeElement).toBe(opener); expect(dialog("格式化").hasAttribute("inert")).toBe(false);
});

test("shared quota includes project and favorites rows and rejects oversized TXT before writing", async () => {
  rows[1].size = PROJECT_CAPACITY_BYTES; await render(); await click(button("新增文字")); await change("Test editor", "<p>Small</p>");
  await click(button("存入格式化")); expect(repository.create).not.toHaveBeenCalled(); expect(dialog("編輯格式化").textContent).toContain("5 MB");
  rows[1].size = 10; await act(async () => publish()); await change("Test editor", "<p>" + "a".repeat(FILE_MAX_BYTES + 1) + "</p>");
  await click(button("存入格式化")); expect(repository.create).not.toHaveBeenCalled(); expect(dialog("編輯格式化").textContent).toContain("512 KB");
});

test("deletion acts only on selected formatting file; failed deletion preserves it", async () => {
  repository.remove.mockRejectedValueOnce(new Error("Synthetic failure")); await render(); await click(button("刪除 notes.txt"));
  expect(button("編輯 notes.txt")).toBeDefined(); expect(dialog("格式化").textContent).toContain("刪除失敗");
  await click(button("刪除 notes.txt")); expect(button("編輯 notes.txt")).toBeUndefined();
  expect(rows.find(row => row.id === "project")).toBeDefined(); expect(rows.find(row => row.id === "foreign")).toBeDefined();
});

test("initial text enters editor, leaves list open after saving and never saves without a loaded account", async () => {
  repository.subscribe.mockImplementationOnce(() => jest.fn()); await render({ initialText: "From clipboard" });
  expect(dialog("編輯格式化")).not.toBeNull(); expect(button("存入格式化").disabled).toBe(true);
  await click(button("存入格式化")); expect(repository.create).not.toHaveBeenCalled();
});

test("account switch clears old editor and ignores stale write resolution", async () => {
  let finish; repository.update.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await render(); await click(button("編輯 notes.txt")); await change("Test editor", "<p>Account A</p>"); await click(button("存入格式化"));
  await render({ user: { uid: "someone-else" } }); expect(dialog("編輯格式化")).toBeNull();
  await click(button("編輯 foreign.txt")); await change("Test editor", "<p>Account B draft</p>");
  await act(async () => finish()); expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p>Account B draft</p>");
});

test("returning to the same account cannot let an earlier write dismiss a newer draft", async () => {
  let finish; repository.update.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await render(); await click(button("編輯 notes.txt")); await change("Test editor", "<p>Old pending draft</p>"); await click(button("存入格式化"));
  await render({ user: { uid: "someone-else" } }); await render();
  await click(button("新增文字")); await change("Test editor", "<p>New draft after return</p>");
  await act(async () => finish()); expect(document.querySelector('[aria-label="Test editor"]').value).toBe("<p>New draft after return</p>");
});

test("StrictMode and nested close preserve one body scroll lock and restore on library unmount", async () => {
  document.body.style.overflow = "auto";
  await act(async () => root.render(<React.StrictMode><FormattingLibrary user={{ uid: "owner" }} repository={repository} /></React.StrictMode>));
  await click(button("新增文字")); await click(button("關閉編輯")); await frame(); expect(document.body.style.overflow).toBe("hidden");
  await act(async () => root.render(null)); expect(document.body.style.overflow).toBe("auto");
});
