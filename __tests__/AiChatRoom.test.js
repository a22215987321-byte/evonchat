import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import AiChatRoom from "../components/AiChatRoom";
import ChatMobileTabBar from "../components/ChatMobileTabBar";
import { useRouter } from "next/router";
import { onSnapshot, writeBatch, updateDoc } from "firebase/firestore";
import { saveAiAnswer } from "../lib/aiAnswerLibrary";

jest.mock("../lib/aiAnswerLibrary", () => ({ saveAiAnswer: jest.fn() }));

jest.mock("../components/MarkdownMessage", () => ({
  __esModule: true, default: ({ content }) => <div className="ai-md">{content}</div>, MarkdownMessageStyles: () => null,
}));
jest.mock("../lib/firebase", () => ({ auth: { currentUser: { uid: "test-owner" } } }));
jest.mock("next/router", () => {
  const router = { push: jest.fn() };
  return { useRouter: () => router };
});
jest.mock("next/link", () => function MockLink({ href, children, ...props }) { return <a href={href} {...props}>{children}</a>; });
jest.mock("firebase/firestore", () => ({
  doc: (_, ...parts) => ({ parts }), collection: (_, ...parts) => ({ parts }),
  query: ref => ref, orderBy: () => ({}), limit: () => ({}), serverTimestamp: () => ({}),
  onSnapshot: jest.fn(), writeBatch: jest.fn(),
  getDoc: async () => ({ exists: () => false }),
  addDoc: async () => ({ id: "new" }), updateDoc: jest.fn(async () => {}),
}));

const saved = { id: "saved", title: "原有對話", messages: [{ role: "user", content: "原有問題" }, { role: "assistant", content: "原有回覆" }] };
const second = { id: "second", title: "另一份對話", messages: [{ role: "user", content: "另一個問題" }] };
const third = { id: "third", title: "保留的對話", messages: [{ role: "user", content: "不能刪掉" }] };
const snapshot = records => ({ docs: records.map(record => ({ id: record.id, data: () => record })) });
let dom, root, container, originalFetch, batchDelete, batchCommit;
beforeEach(() => {
  onSnapshot.mockImplementation((_, callback) => { callback(snapshot([saved])); return () => {}; });
  batchDelete = jest.fn();
  batchCommit = jest.fn(async () => {});
  writeBatch.mockImplementation(() => ({ delete: batchDelete, commit: batchCommit }));
  dom = new JSDOM("<div id='root'></div>", { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 390;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  originalFetch = global.fetch;
  global.fetch = jest.fn(async (_, options) => ({ ok: true, json: async () => options.method === "GET" ? { freellmapiEnabled: false } : { reply: "測試回覆" } }));
  container = document.getElementById("root");
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  global.fetch = originalFetch;
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
  jest.clearAllMocks();
});
const render = async element => { await act(async () => root.render(element)); };
const click = async element => { expect(element).not.toBeNull(); await act(async () => Simulate.click(element)); };
const button = text => [...document.querySelectorAll("button")].find(el => el.textContent === text);
const selectConversation = async (title, checked = true) => {
  const input = container.querySelector(`input[aria-label="選取對話：${title}"]`);
  expect(input).not.toBeNull();
  await act(async () => Simulate.change(input, { target: { checked } }));
};
const openHistory = async (records = [saved, second, third]) => {
  onSnapshot.mockImplementation((_, callback) => { callback(snapshot(records)); return () => {}; });
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  await click(container.querySelector(`[aria-label="歷史對話（${records.length}）"]`));
};

test("selected answer quotes append to the real composer without sending or losing a draft", async () => {
  const oldFrame = global.requestAnimationFrame, oldCancel = global.cancelAnimationFrame;
  global.requestAnimationFrame = callback => setTimeout(callback, 0); global.cancelAnimationFrame = clearTimeout;
  window.HTMLElement.prototype.attachEvent = () => {}; window.HTMLElement.prototype.detachEvent = () => {};
  window.Range.prototype.getBoundingClientRect = () => ({ top: 140, bottom: 160, left: 40, right: 200, width: 160, height: 20 });
  try {
    await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
    const input = container.querySelector('[aria-label="輸入訊息"]');
    await act(async () => Simulate.change(input, { target: { value: "保留草稿" } }));
    const content = container.querySelector('[data-ai-selectable] .ai-md');
    document.caretRangeFromPoint = () => { const range = document.createRange(); range.setStart(content.firstChild, 1); range.collapse(true); return range; };
    await act(async () => content.dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true, button: 0, clientX: 50, clientY: 150 })));
    const quote = [...document.querySelectorAll('[role="toolbar"] button')].find(element => element.textContent === "引用");
    await click(quote);
    expect(input.value).toBe("保留草稿 「原有回覆」 ");
    expect(document.activeElement).toBe(input);
    expect(global.fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(0);
    await click(button("傳送"));
    const sent = global.fetch.mock.calls.find(([, options]) => options.method === "POST");
    expect(JSON.parse(sent[1].body).messages.at(-1).content).toBe("保留草稿 「原有回覆」");
    await act(async () => new Promise(resolve => setTimeout(resolve, 5)));
  } finally {
    if (oldFrame) global.requestAnimationFrame = oldFrame; else delete global.requestAnimationFrame;
    if (oldCancel) global.cancelAnimationFrame = oldCancel; else delete global.cancelAnimationFrame;
  }
});

test("AI tab replaces Video, highlights the selection and routes correctly from standalone pages", async () => {
  await render(<ChatMobileTabBar activeTab="ai" />);
  expect(button("影片")).toBeUndefined();
  expect(button("AI 助手").getAttribute("aria-current")).toBe("page");
  await click(button("AI 助手"));
  expect(useRouter().push).toHaveBeenCalledWith("/?view=ai");
  const selectAi = jest.fn();
  await render(<ChatMobileTabBar onSelectAi={selectAi} />);
  await click(button("AI 助手"));
  expect(selectAi).toHaveBeenCalledTimes(1);
  expect(useRouter().push).toHaveBeenCalledTimes(1);
});

test("responsive toolbar preserves saved messages, modes, thinking and model selection", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  expect(container.querySelectorAll('header[aria-label="AI 助手工具列"]')).toHaveLength(1);
  expect(container.textContent).toContain("原有回覆");
  await click(button("深度思考"));
  expect(button("深度思考").getAttribute("aria-pressed")).toBe("true");
  await click(button("圖片生成"));
  expect(container.querySelector('[aria-label="描述你想要的圖片"]')).not.toBeNull();
  await click(button("聊天模式"));
  expect(container.textContent).toContain("原有回覆");
  await click(container.querySelector('[aria-label="選擇 AI 模型"]'));
  await click(button("GPT-5"));
  expect(button("深度思考")).toBeUndefined();
  const input = container.querySelector('[aria-label="輸入訊息"]');
  await act(async () => Simulate.change(input, { target: { value: "新的問題" } }));
  await click(button("傳送"));
  expect(global.fetch).toHaveBeenCalledWith("/api/ai/chat", expect.objectContaining({
    method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "原有問題" }, { role: "assistant", content: "原有回覆" }, { role: "user", content: "新的問題" }], model: "gpt-5", thinking: false }),
  }));
  expect(container.textContent).toContain("測試回覆");
  expect(input.value).toBe("");
});

test("history can open and close using Escape, and a new conversation keeps empty sending disabled", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  const history = container.querySelector('[aria-label="歷史對話（1）"]');
  await click(history);
  expect(history.getAttribute("aria-expanded")).toBe("true");
  expect(document.body.textContent).toContain("原有對話");
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(history.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(history);
  await click(container.querySelector('[aria-label="新對話"]'));
  expect(container.textContent).not.toContain("原有回覆");
  expect(button("傳送").disabled).toBe(true);
  expect(container.querySelector('[aria-label="新對話"]').disabled).toBe(true);
});

test("compact floating assistant keeps its original header and close/minimize controls", async () => {
  const onClose = jest.fn();
  const onMinimize = jest.fn();
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} compact onClose={onClose} onMinimize={onMinimize} />);
  expect(container.querySelector('header[aria-label="AI 助手工具列"]')).toBeNull();
  expect(container.querySelector('[aria-label="選擇 AI 模型"]')).toBeNull();
  await click(container.querySelector('[aria-label="縮小視窗"]'));
  await click(container.querySelector('[aria-label="關閉"]'));
  expect(onMinimize).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("model picker sits between modes and thinking; collapse preserves model, thinking and draft", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  const picker = container.querySelector('[aria-label="選擇 AI 模型"]');
  expect(picker.closest("header")).not.toBeNull();
  expect(container.querySelector('.cr-input-bar [aria-label="選擇 AI 模型"]')).toBeNull();
  const row = container.querySelector('[aria-label="聊天模式與模型設定"]');
  expect([...row.children].map(element => element.textContent)).toEqual(["聊天模式圖片生成", "DeepSeek-V4-Flash", "深度思考"]);
  await click(button("深度思考"));
  const input = container.querySelector('[aria-label="輸入訊息"]');
  await act(async () => Simulate.change(input, { target: { value: "尚未送出的草稿" } }));
  await click(picker);
  expect(document.querySelector('[role="menu"]')).not.toBeNull();
  await click(container.querySelector('[aria-label="收合聊天工具列"]'));
  expect(row.hidden).toBe(true);
  expect(document.querySelector('[role="menu"]')).toBeNull();
  expect(container.querySelector('[aria-label="展開聊天工具列"]').getAttribute("aria-expanded")).toBe("false");
  expect(input.value).toBe("尚未送出的草稿");
  await click(container.querySelector('[aria-label="展開聊天工具列"]'));
  expect(row.hidden).toBe(false);
  expect(picker.textContent).toBe("DeepSeek-V4-Flash");
  expect(button("深度思考").getAttribute("aria-pressed")).toBe("true");
  expect(updateDoc).not.toHaveBeenCalled();
  expect(global.fetch.mock.calls.every(([, options]) => options.method === "GET")).toBe(true);
});

test("full AI room keeps messages and controls in a shared glass canvas; compact room stays unchanged", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  const room = container.querySelector('[aria-label="AI 對話工作區"]');
  const viewport = room.querySelector('[data-ai-messages="true"]');
  expect(room).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(room.querySelector('header[aria-label="AI 助手工具列"]')).not.toBeNull();
  expect(viewport.parentElement.querySelector(".cr-input-bar")).not.toBeNull();
  await click(container.querySelector('[aria-label="歷史對話（1）"]'));
  expect(room.querySelector('[role="dialog"]').parentElement.className).toContain("historyLayer");
  expect(viewport.parentElement.hasAttribute("inert")).toBe(true);
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} compact />);
  expect(container.querySelector('[aria-label="AI 對話工作區"]')).toBeNull();
  expect(container.querySelector('[data-ai-messages="true"]')).toBeNull();
  expect(container.querySelector(".cr-chat-header")).not.toBeNull();
});

test("history opens over the chat area; selecting does not open or delete a conversation", async () => {
  await openHistory();
  const dialog = container.querySelector('[role="dialog"]');
  expect(dialog).not.toBeNull();
  expect(container.querySelector('.cr-input-bar').parentElement.hasAttribute("inert")).toBe(true);
  expect(dialog.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
  expect(button("刪除選取的對話").disabled).toBe(true);
  await selectConversation("另一份對話");
  expect(button("刪除選取的對話（1）").disabled).toBe(false);
  expect(writeBatch).not.toHaveBeenCalled();
  expect(container.querySelector('[role="dialog"]')).toBe(dialog);
  await click(container.querySelector('[aria-label="開啟對話：另一份對話"]'));
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(container.querySelector('.cr-input-bar').parentElement.hasAttribute("inert")).toBe(false);
  expect(container.textContent).toContain("另一個問題");
});

test("bulk delete requires confirmation, then atomically deletes only selected IDs for the signed-in user", async () => {
  await openHistory();
  await selectConversation("原有對話");
  await selectConversation("另一份對話");
  await click(button("刪除選取的對話（2）"));
  expect(writeBatch).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(button("取消"));
  await click(button("取消"));
  expect(writeBatch).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(button("刪除選取的對話（2）"));
  await click(button("刪除選取的對話（2）"));
  await click(button("確認刪除"));
  expect(batchCommit).toHaveBeenCalledTimes(1);
  expect(batchDelete.mock.calls.map(([ref]) => ref.parts)).toEqual([
    ["aiChats", "test-owner", "conversations", "saved"],
    ["aiChats", "test-owner", "conversations", "second"],
  ]);
  expect(container.querySelector('[aria-label="開啟對話：保留的對話"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="開啟對話：原有對話"]')).toBeNull();
  await click(container.querySelector('[aria-label="關閉對話記錄"]'));
  expect(container.textContent).not.toContain("原有回覆");
  expect(button("傳送").disabled).toBe(true);
  expect(updateDoc).not.toHaveBeenCalled();
});

test("failed deletion keeps the current conversation and selected records available for retry", async () => {
  await openHistory();
  batchCommit.mockRejectedValueOnce(new Error("permission-denied"));
  await selectConversation("原有對話");
  await click(button("刪除選取的對話（1）"));
  await click(button("確認刪除"));
  expect(container.querySelector('[role="alert"]').textContent).toContain("刪除失敗");
  expect(container.querySelector('[aria-label="選取對話：原有對話"]').checked).toBe(true);
  expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
  await click(container.querySelector('[aria-label="關閉對話記錄"]'));
  expect(container.textContent).toContain("原有回覆");
});

test("deleting other records does not clear the current conversation", async () => {
  await openHistory();
  await selectConversation("另一份對話");
  await click(button("刪除選取的對話（1）"));
  await click(button("確認刪除"));
  await click(container.querySelector('[aria-label="關閉對話記錄"]'));
  expect(container.textContent).toContain("原有回覆");
  expect(batchDelete).toHaveBeenCalledTimes(1);
});

test("a pending delete cannot be submitted twice, and rollback keeps the selected checkbox", async () => {
  await openHistory();
  let rejectBatch;
  batchCommit.mockImplementation(() => new Promise((_, reject) => { rejectBatch = reject; }));
  await selectConversation("原有對話");
  await click(button("刪除選取的對話（1）"));
  const confirm = button("確認刪除");
  await click(confirm);
  await click(confirm);
  expect(batchCommit).toHaveBeenCalledTimes(1);
  expect(container.querySelector('[aria-label="關閉對話記錄"]').disabled).toBe(true);
  const receive = onSnapshot.mock.calls[0][1];
  await act(async () => receive(snapshot([second, third])));
  await act(async () => {
    receive(snapshot([saved, second, third]));
    rejectBatch(new Error("unavailable"));
  });
  expect(container.querySelector('[role="alert"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="選取對話：原有對話"]').checked).toBe(true);
  expect(container.querySelector('[aria-label="關閉對話記錄"]').disabled).toBe(false);
});

test("sending blocks history switching and deletion until the existing reply completes", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  let reply;
  global.fetch.mockImplementationOnce(() => new Promise(resolve => { reply = resolve; }));
  await act(async () => Simulate.change(container.querySelector('[aria-label="輸入訊息"]'), { target: { value: "等待回答" } }));
  await click(button("傳送"));
  await click(container.querySelector('[aria-label="歷史對話（1）"]'));
  expect(container.querySelector('[aria-label="選取對話：原有對話"]').disabled).toBe(true);
  expect(container.querySelector('[aria-label="開啟對話：原有對話"]').disabled).toBe(true);
  expect(writeBatch).not.toHaveBeenCalled();
  await act(async () => reply({ ok: true, json: async () => ({ reply: "原本的回答" }) }));
  expect(container.querySelector('[aria-label="選取對話：原有對話"]').disabled).toBe(false);
  await click(container.querySelector('[aria-label="關閉對話記錄"]'));
  expect(container.textContent).toContain("原本的回答");
});

test.each([0, 1, 10, 50])("history handles %i records with selection and empty state", async count => {
  const records = Array.from({ length: count }, (_, index) => ({ id: `test-${index}`, title: `對話 ${index}`, messages: [] }));
  await openHistory(records);
  expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(count);
  if (!count) {
    expect(container.textContent).toContain("還沒有過去的對話");
    expect(button("全選").disabled).toBe(true);
  } else {
    await click(button("全選"));
    expect(container.querySelectorAll('input:checked')).toHaveLength(count);
    await click(button("取消全選"));
    expect(container.querySelectorAll('input:checked')).toHaveLength(0);
  }
  expect(writeBatch).not.toHaveBeenCalled();
});

test("only the newest answer has the four ordered actions, including inactive audio", async () => {
  onSnapshot.mockImplementation((_, callback) => { callback(snapshot([{ ...saved, messages: [...saved.messages, { role: "user", content: "Next" }, { role: "assistant", content: "Newest" }] }])); return () => {}; });
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  const rows = container.querySelectorAll('[aria-label="最新回答功能"]');
  expect(rows).toHaveLength(1);
  expect(rows[0].closest("article").textContent).toContain("Newest");
  expect([...rows[0].children].map(el => el.getAttribute("aria-label"))).toEqual(["聲音（尚未開放）", "複製文字", "收藏", "重新回答"]);
  expect(rows[0].children[0].disabled).toBe(true);
});

test("AI header has no subtitle and history/new-conversation controls are icon only", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  const header = container.querySelector('[aria-label="AI 助手工具列"]');
  expect(header.textContent).not.toContain("有問題都可以問我");
  const history = header.querySelector('[aria-label="歷史對話（1）"]');
  const create = header.querySelector('[aria-label="新對話"]');
  expect(history.textContent).toBe("");
  expect(create.textContent).toBe("");
  expect(history.querySelector("svg")).not.toBeNull();
  expect(create.querySelector("svg")).not.toBeNull();
  await click(history);
  expect(container.querySelector('[aria-label="選取對話：原有對話"]')).not.toBeNull();
});

test("copy uses rendered answer text without the author or reasoning", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const writeText = jest.fn(async () => {});
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText } } });
  try {
    await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
    Object.defineProperty(container.querySelector(".ai-md"), "innerText", { value: "Rendered text\nwith lines" });
    await click(container.querySelector('[aria-label="複製文字"]'));
    expect(writeText).toHaveBeenCalledWith("Rendered text\nwith lines");
    expect(container.querySelector('[aria-label="已複製文字"]')).not.toBeNull();
  } finally {
    if (previous) Object.defineProperty(globalThis, "navigator", previous); else delete globalThis.navigator;
  }
});

test("favorite resists rapid repeat clicks, waits for acknowledgement, and passes the latest answer", async () => {
  let acknowledge;
  saveAiAnswer.mockImplementation(() => new Promise(resolve => { acknowledge = resolve; }));
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  const save = container.querySelector('[aria-label="收藏"]');
  await act(async () => { Simulate.click(save); Simulate.click(save); });
  expect(saveAiAnswer).toHaveBeenCalledTimes(1);
  expect(saveAiAnswer).toHaveBeenCalledWith(expect.objectContaining({ user: { uid: "test-owner" }, question: "原有問題", answer: "原有回覆", plainText: "原有回覆" }));
  expect(container.querySelector('[aria-label="已收藏"]')).toBeNull();
  expect(container.querySelector('[aria-label="收藏中"]').disabled).toBe(true);
  await act(async () => acknowledge({ alreadySaved: false }));
  expect(container.querySelector('[aria-label="已收藏"]').getAttribute("aria-pressed")).toBe("true");
});

test("favorite failure leaves the answer and an enabled retry button", async () => {
  saveAiAnswer.mockRejectedValueOnce(new Error("save failed")).mockResolvedValueOnce({ alreadySaved: false });
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  await click(container.querySelector('[aria-label="收藏"]'));
  expect(container.querySelector('[aria-label="收藏"]').disabled).toBe(false);
  expect(container.querySelector(".ai-md").textContent).toBe("原有回覆");
  await click(container.querySelector('[aria-label="收藏"]'));
  expect(container.querySelector('[aria-label="已收藏"]')).not.toBeNull();
});

test("regenerate excludes the old answer from context, keeps it while pending, and replaces only that answer", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  let respond;
  global.fetch.mockImplementationOnce(() => new Promise(resolve => { respond = resolve; }));
  const regenerate = container.querySelector('[aria-label="重新回答"]');
  await act(async () => { Simulate.click(regenerate); Simulate.click(regenerate); });
  expect(global.fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
  const request = global.fetch.mock.calls.at(-1)[1];
  expect(JSON.parse(request.body)).toEqual({ messages: [{ role: "user", content: "原有問題" }], model: "deepseek-v4-flash", thinking: false });
  expect(container.querySelector(".ai-md").textContent).toBe("原有回覆");
  expect(regenerate.disabled).toBe(true);
  await act(async () => respond({ ok: true, json: async () => ({ reply: "替換成功", reasoning: "New reasoning" }) }));
  expect(container.querySelectorAll(".ai-md")).toHaveLength(1);
  expect(container.querySelector(".ai-md").textContent).toBe("替換成功");
  expect(container.querySelectorAll('[aria-label="最新回答功能"]')).toHaveLength(1);
  expect(updateDoc).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ messages: [{ role: "user", content: "原有問題" }, { role: "assistant", content: "替換成功", reasoning: "New reasoning" }] }));
});

test.each(["network", "empty"])("regenerate %s failure preserves the saved answer and permits retry", async failure => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  if (failure === "network") global.fetch.mockRejectedValueOnce(new Error("offline"));
  else global.fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ reply: " " }) });
  await click(container.querySelector('[aria-label="重新回答"]'));
  expect(container.querySelector(".ai-md").textContent).toBe("原有回覆");
  expect(container.querySelector('[aria-label="重新回答"]').disabled).toBe(false);
  expect(updateDoc).not.toHaveBeenCalled();
});

test("regenerate cannot drop a later unanswered user message", async () => {
  onSnapshot.mockImplementation((_, callback) => { callback(snapshot([{ ...saved, messages: [...saved.messages, { role: "user", content: "Unanswered" }] }])); return () => {}; });
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  expect(container.querySelector('[aria-label="重新回答"]').disabled).toBe(true);
  expect(container.textContent).toContain("Unanswered");
});

test("compact assistant exposes the same latest-answer controls", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} compact />);
  expect(container.querySelectorAll('[aria-label="最新回答功能"] button')).toHaveLength(4);
});

const skillTrigger = () => container.querySelector('button[aria-label="Skills"]');
const englishSkill = () => document.querySelector('[role="menuitemcheckbox"][aria-label="English Learning Assistant"]');
const sentAnswers = () => global.fetch.mock.calls.filter(([, options]) => options.method === "POST").map(([, options]) => JSON.parse(options.body));
const typeAndSend = async text => {
  await act(async () => Simulate.change(container.querySelector('[aria-label="輸入訊息"]'), { target: { value: text } }));
  await click(button("傳送"));
};

test("English skill toggles immediately, affects the sent request, and second click removes it", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("false");
  await click(skillTrigger());
  expect(englishSkill().getAttribute("aria-checked")).toBe("false");
  await click(englishSkill());
  expect(englishSkill().getAttribute("aria-checked")).toBe("true");
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
  expect(sentAnswers()).toHaveLength(0);
  expect(updateDoc).not.toHaveBeenCalled();
  await click(skillTrigger());
  await typeAndSend("Explain observe.");
  expect(sentAnswers()).toHaveLength(1);
  expect(sentAnswers()[0].skillId).toBe("english-learning-assistant");
  expect(sentAnswers()[0].messages.at(-1)).toEqual({ role: "user", content: "Explain observe." });
  expect(sentAnswers()[0]).not.toHaveProperty("systemPrompt");
  await click(skillTrigger());
  expect(englishSkill().getAttribute("aria-checked")).toBe("true");
  await click(englishSkill());
  expect(englishSkill().getAttribute("aria-checked")).toBe("false");
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("false");
  await click(skillTrigger());
  await typeAndSend("A general question.");
  expect(sentAnswers()).toHaveLength(2);
  expect(sentAnswers()[1]).not.toHaveProperty("skillId");
  expect(container.textContent).toContain("原有回覆");
});

test("regenerate uses the current skill selection and cancellation removes it from the next request", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  await click(skillTrigger());
  await click(englishSkill());
  await click(skillTrigger());
  await click(container.querySelector('[aria-label="重新回答"]'));
  expect(sentAnswers()[0]).toEqual({ messages: [{ role: "user", content: "原有問題" }], model: "deepseek-v4-flash", thinking: false, skillId: "english-learning-assistant" });
  await click(skillTrigger());
  await click(englishSkill());
  await click(skillTrigger());
  await click(container.querySelector('[aria-label="重新回答"]'));
  expect(sentAnswers()[1]).toEqual({ messages: [{ role: "user", content: "原有問題" }], model: "deepseek-v4-flash", thinking: false });
  expect(container.querySelectorAll(".ai-md")).toHaveLength(1);
});

test("skill selection resets when the account changes and does not leak into that account's request", async () => {
  const db = {};
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={db} />);
  await click(skillTrigger());
  await click(englishSkill());
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
  await render(<AiChatRoom user={{ uid: "another-owner" }} db={db} />);
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("false");
  expect(englishSkill()).toBeNull();
  await typeAndSend("New account question.");
  expect(sentAnswers()[0]).not.toHaveProperty("skillId");
});

test("skill menu focuses its item, Escape restores the trigger, and outside dismissal preserves the selection", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  await click(skillTrigger());
  expect(document.activeElement).toBe(englishSkill());
  await click(englishSkill());
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(englishSkill()).toBeNull();
  expect(document.activeElement).toBe(skillTrigger());
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
  await click(skillTrigger());
  await act(async () => document.body.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true })));
  expect(englishSkill()).toBeNull();
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
});

test("opening history or image mode closes the skill menu without losing the selected skill", async () => {
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={{}} />);
  await click(skillTrigger());
  await click(englishSkill());
  await click(container.querySelector('[aria-label="歷史對話（1）"]'));
  expect(englishSkill()).toBeNull();
  await click(container.querySelector('[aria-label="關閉對話記錄"]'));
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
  await click(skillTrigger());
  await click(button("圖片生成"));
  expect(englishSkill()).toBeNull();
  await click(button("聊天模式"));
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
});

test("compact assistant has the same skill toggle and minimizing closes the popover", async () => {
  const db = {};
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={db} compact />);
  await click(skillTrigger());
  await click(englishSkill());
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
  await click(skillTrigger());
  await typeAndSend("Define nuance.");
  expect(sentAnswers()[0].skillId).toBe("english-learning-assistant");
  await click(skillTrigger());
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={db} compact minimized />);
  expect(englishSkill()).toBeNull();
  await render(<AiChatRoom user={{ uid: "test-owner" }} db={db} compact />);
  expect(skillTrigger().getAttribute("aria-pressed")).toBe("true");
});
