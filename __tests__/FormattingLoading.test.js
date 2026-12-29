import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import FormattingLibrary, { FORMATTING_LOAD_TIMEOUT_MS } from "../components/FormattingLibrary";

jest.mock("../lib/projectFilesRepository", () => ({ projectFilesRepository: {} }));
jest.mock("firebase/firestore", () => ({ serverTimestamp: () => ({ seconds: 100 }) }));
jest.mock("next/dynamic", () => () => function Editor({ value, onChange }) {
  return <textarea aria-label="Test editor" value={value} onChange={event => onChange(event.target.value)} />;
});

const file = (id = "notes", extra = {}) => ({ id, uid: "owner", projectId: "default", library: "formatting", name: id + ".txt", content: "Original text", size: 13, format: "text", ...extra });
let dom, root, repository, subscriptions;
beforeEach(() => {
  jest.useFakeTimers();
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.HTMLElement = dom.window.HTMLElement;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.attachEvent = function (name, callback) { this.addEventListener(name.replace(/^on/, ""), callback); };
  dom.window.HTMLElement.prototype.detachEvent = function (name, callback) { this.removeEventListener(name.replace(/^on/, ""), callback); };
  window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
  window.confirm = jest.fn(() => true);
  root = createRoot(document.getElementById("root")); subscriptions = [];
  repository = {
    subscribe: jest.fn((scope, next, fail) => {
      const subscription = { scope, next, fail, stop: jest.fn() }; subscriptions.push(subscription); return subscription.stop;
    }),
    create: jest.fn(async () => ({ id: "new" })), update: jest.fn(async () => {}), remove: jest.fn(async () => {}),
  };
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close(); jest.clearAllTimers(); jest.useRealTimers();
  for (const key of ["window", "document", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"]) delete global[key];
});
const render = async (props = {}) => act(async () => root.render(<FormattingLibrary user={{ uid: "owner" }} repository={repository} {...props} />));
const button = label => [...document.querySelectorAll("button")].find(node => (node.getAttribute("aria-label") || node.textContent.trim()) === label);
const click = async node => { expect(node).toBeTruthy(); await act(async () => Simulate.click(node)); };
const emit = async (values, metadata, index = subscriptions.length - 1) => act(async () => subscriptions[index].next(values, metadata));
const fail = async (code, index = subscriptions.length - 1) => act(async () => subscriptions[index].fail({ code }));
const advance = async () => act(async () => jest.advanceTimersByTime(FORMATTING_LOAD_TIMEOUT_MS + 1));
const editor = () => document.querySelector('[aria-label="Test editor"]');
const changeDraft = async value => act(async () => Simulate.change(editor(), { target: { value } }));
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent).join(" ");

test("a silent subscription stops loading after a bounded wait and exposes retry without claiming an empty library", async () => {
  await render(); expect(document.body.textContent).toContain("載入中");
  await advance(); expect(document.body.textContent).not.toContain("載入中");
  expect(alerts()).toContain("連線逾時"); expect(button("重試")).toBeTruthy();
  expect(document.body.textContent).not.toContain("尚無文件");
  expect(repository.create).not.toHaveBeenCalled(); expect(repository.remove).not.toHaveBeenCalled();
});

test("typing remains available during loading, but saving waits for the account's confirmed file list", async () => {
  await render(); expect(button("新增文字").disabled).toBe(false); await click(button("新增文字"));
  await changeDraft("<p>Keep my draft</p>"); expect(button("存入格式化").disabled).toBe(true);
  await advance(); expect(editor().value).toBe("<p>Keep my draft</p>"); expect(alerts()).toContain("連線逾時");
  await click(button("存入格式化")); expect(repository.create).not.toHaveBeenCalled();
  await emit([]); expect(button("存入格式化").disabled).toBe(false); expect(alerts()).toBe("");
  expect(editor().value).toBe("<p>Keep my draft</p>");
});

test("late server success recovers the original listener after timeout without needing a reload", async () => {
  await render(); await advance(); await emit([file()]);
  expect(alerts()).toBe(""); expect(button("編輯 notes.txt")).toBeTruthy();
  expect(subscriptions).toHaveLength(1); expect(subscriptions[0].stop).not.toHaveBeenCalled();
  await advance(); expect(alerts()).toBe("");
});

test("retry stops the old listener and ignores its late success or failure", async () => {
  await render(); await advance(); await click(button("重試"));
  expect(subscriptions).toHaveLength(2); expect(subscriptions[0].stop).toHaveBeenCalledTimes(1);
  await emit([file("stale")], undefined, 0); await fail("permission-denied", 0);
  expect(button("編輯 stale.txt")).toBeUndefined(); expect(alerts()).toBe("");
  await emit([file("current")]); expect(button("編輯 current.txt")).toBeTruthy();
});

test("an empty cache is not an empty server library; a metadata-only confirmation settles loading", async () => {
  await render(); await emit([], { fromCache: true, hasPendingWrites: false });
  expect(document.body.textContent).toContain("載入中"); expect(document.body.textContent).not.toContain("尚無文件");
  await advance(); expect(alerts()).toContain("連線逾時");
  await emit([], { fromCache: false, hasPendingWrites: false });
  expect(alerts()).toBe(""); expect(document.body.textContent).not.toContain("載入中");
  expect(document.querySelectorAll("[data-formatting-file]")).toHaveLength(0);
  expect(document.querySelector('[data-formatting-template="learning-answer-v1"]')).toBeTruthy();
  expect(document.body.textContent).not.toContain("尚無文件");
});

test("cached files can be opened and edited while confirmation is pending and retry preserves that draft", async () => {
  await render(); await emit([file()], { fromCache: true }); await click(button("編輯 notes.txt"));
  await changeDraft("<p>Offline editing</p>"); expect(button("存入格式化").disabled).toBe(true);
  await advance(); await click(button("重試"));
  expect(editor().value).toBe("<p>Offline editing</p>"); expect(button("編輯 notes.txt")).toBeTruthy();
  await emit([file()], { fromCache: false }); expect(button("存入格式化").disabled).toBe(false);
  expect(editor().value).toBe("<p>Offline editing</p>");
});

test("loss of connection preserves known files and empty cache does not remove them", async () => {
  await render(); await emit([file()], { fromCache: false });
  await emit([], { fromCache: true }); expect(button("編輯 notes.txt")).toBeTruthy();
  await advance(); expect(alerts()).toContain("連線逾時"); expect(button("編輯 notes.txt")).toBeTruthy();
  await emit([], { fromCache: false }); expect(button("編輯 notes.txt")).toBeUndefined();
  expect(alerts()).toBe(""); expect(document.body.textContent).not.toContain("載入中");
  expect(document.querySelectorAll("[data-formatting-file]")).toHaveLength(0);
  expect(document.querySelector('[data-formatting-template="learning-answer-v1"]')).toBeTruthy();
  expect(document.body.textContent).not.toContain("尚無文件");
});

test("async failures are actionable and confirmed server recovery clears only the connection error", async () => {
  await render(); await fail("unavailable"); expect(alerts()).toContain("無法載入");
  expect(document.body.textContent).not.toContain("載入中");
  await click(button("新增文字")); await changeDraft("<p>Recover</p>");
  await click(button("重試")); await emit([]);
  repository.create.mockRejectedValueOnce(new Error("write failure")); await click(button("存入格式化"));
  expect(alerts()).toContain("儲存失敗"); await emit([]);
  expect(alerts()).toContain("儲存失敗"); expect(editor().value).toBe("<p>Recover</p>");
});

test("a synchronous subscription failure is caught with its actual error category", async () => {
  repository.subscribe.mockImplementationOnce(() => { throw { code: "permission-denied" }; });
  await render(); expect(alerts()).toContain("權限不足");
  await advance(); expect(alerts()).toContain("權限不足"); expect(alerts()).not.toContain("逾時");
});

test("permission loss clears cached files without deleting or overwriting the unsaved editor draft", async () => {
  await render(); await emit([file()]); await click(button("編輯 notes.txt")); await changeDraft("<p>Unsaved</p>");
  await fail("permission-denied"); expect(button("編輯 notes.txt")).toBeUndefined();
  expect(editor().value).toBe("<p>Unsaved</p>"); expect(button("存入格式化").disabled).toBe(true);
  expect(alerts()).toContain("權限不足"); expect(repository.update).not.toHaveBeenCalled();
});

test("account and project switching never exposes cached rows or accepts stale listeners", async () => {
  await render(); await emit([file(), file("foreign", { uid: "other" })]);
  expect(button("編輯 foreign.txt")).toBeUndefined();
  await render({ user: { uid: "other" } }); expect(button("編輯 notes.txt")).toBeUndefined();
  await emit([file("late")], undefined, 0); expect(button("編輯 late.txt")).toBeUndefined();
  await emit([file("other", { uid: "other" })]); expect(button("編輯 other.txt")).toBeTruthy();
  await render({ user: { uid: "other" }, projectId: "different" });
  expect(button("編輯 other.txt")).toBeUndefined(); await emit([file("other", { uid: "other" })]);
  expect(button("編輯 other.txt")).toBeUndefined();
});

test("reconnecting or returning to a visible page restarts a failed subscription but not a healthy one", async () => {
  await render(); await advance(); await act(async () => window.dispatchEvent(new window.Event("online")));
  expect(subscriptions).toHaveLength(2); expect(subscriptions[0].stop).toHaveBeenCalledTimes(1);
  await advance(); Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  await act(async () => document.dispatchEvent(new window.Event("visibilitychange")));
  expect(subscriptions).toHaveLength(3); await emit([]);
  await act(async () => window.dispatchEvent(new window.Event("online"))); expect(subscriptions).toHaveLength(3);
});

test("unmount cancels timers/listeners and late callbacks do not affect the next mount", async () => {
  await render(); await act(async () => root.render(null));
  expect(subscriptions[0].stop).toHaveBeenCalledTimes(1); await advance();
  await render(); await emit([file("late")], undefined, 0); await fail("permission-denied", 0);
  expect(button("編輯 late.txt")).toBeUndefined(); expect(alerts()).toBe("");
  await emit([file("fresh")]); expect(button("編輯 fresh.txt")).toBeTruthy();
});

test("no account has no subscription, cached files, new document or endless loading", async () => {
  await render({ user: null }); expect(repository.subscribe).not.toHaveBeenCalled();
  expect(button("新增文字").disabled).toBe(true); expect(alerts()).toContain("請先登入");
  expect(document.body.textContent).not.toContain("載入中"); await advance(); expect(alerts()).toContain("請先登入");
});
