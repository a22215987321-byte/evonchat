import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import GuestChatRoom from "../components/GuestChatRoom";
import { auth } from "../lib/firebase";
import { guestChatRepository, memberGuestChatRepository } from "../lib/guestChatRepository";
import { prepareGuestSkillMessage } from "../lib/guestSkills";

jest.mock("../lib/firebase", () => ({ auth: { signOut: jest.fn() } }));
jest.mock("../lib/guestChatRepository", () => {
  const repository = () => ({ subscribeProfile: jest.fn((uid, callback) => { callback(null); return jest.fn(); }), subscribeChats: jest.fn((uid, callback) => { callback([]); return jest.fn(); }), subscribeMessages: jest.fn(() => jest.fn()) });
  return { guestChatRepository: repository(), memberGuestChatRepository: repository() };
});
jest.mock("next/dynamic", () => () => function Game({ user, active, onClose }) {
  return <section data-test-game data-user={user.uid} data-active={active}><button onClick={onClose}>返回聊天</button></section>;
});

let dom, root, container, repository, rows, messageCallbacks, chatCallbacks, unsubscribes, width, observers, viewport, originalFetch;
beforeEach(() => {
  dom = new JSDOM('<div id="root" style="height:600px"></div><button id="other-block">其他分頁</button>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  global.requestAnimationFrame = callback => { callback(); return 1; }; global.cancelAnimationFrame = () => {};
  window.innerWidth = 1440; width = 500; observers = [];
  window.HTMLElement.prototype.attachEvent = () => {}; window.HTMLElement.prototype.detachEvent = () => {};
  window.HTMLElement.prototype.scrollTo = jest.fn();
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 50, left: 400, width, height: 600, bottom: 650, right: 400 + width });
  Object.defineProperty(window.HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 600 });
  Object.defineProperty(window.HTMLElement.prototype, "offsetParent", { configurable: true, get() { return this.parentElement; } });
  window.HTMLDialogElement.prototype.showModal = jest.fn(function () { this.setAttribute("open", ""); });
  window.HTMLDialogElement.prototype.close = jest.fn(function () { this.removeAttribute("open"); });
  global.ResizeObserver = class { constructor(callback) { this.callback = callback; observers.push(this); } observe() {} disconnect() { this.closed = true; } };
  viewport = new window.EventTarget(); Object.assign(viewport, { height: 900, offsetTop: 0 });
  Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
  document.body.dataset.theme = "existing-site-theme"; document.body.style.overflow = "auto";
  originalFetch = global.fetch; global.fetch = jest.fn();
  rows = [{ id: "chat-1", title: "日常英文", lastMessage: "Hello" }, { id: "chat-2", title: "工作計劃", lastMessage: "Work" }];
  messageCallbacks = []; chatCallbacks = []; unsubscribes = [];
  const subscription = () => { const fn = jest.fn(); unsubscribes.push(fn); return fn; };
  const publish = () => chatCallbacks.forEach(({ callback }) => callback([...rows]));
  repository = {
    subscribeProfile: jest.fn((uid, callback) => { callback({ nickname: uid }); return subscription(); }),
    subscribeChats: jest.fn((uid, callback) => { chatCallbacks.push({ uid, callback }); callback([...rows]); return subscription(); }),
    subscribeMessages: jest.fn((uid, chatId, callback) => { messageCallbacks.push({ uid, chatId, callback }); callback([{ id: "message-" + uid, text: uid + " 的訊息" }]); return subscription(); }),
    createChat: jest.fn(async (uid, title) => { const id = "created-" + rows.length; rows.push({ id, title }); publish(); return { id }; }),
    renameChat: jest.fn(async (uid, id, title) => { rows = rows.map(row => row.id === id ? { ...row, title } : row); publish(); }),
    removeChat: jest.fn(async (uid, id) => { rows = rows.filter(row => row.id !== id); publish(); }),
    sendMessage: jest.fn(async () => ({ id: "sent" })),
  };
  container = document.getElementById("root"); root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close(); global.fetch = originalFetch;
  for (const key of ["window", "document", "IS_REACT_ACT_ENVIRONMENT", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver"]) delete global[key];
  jest.clearAllMocks();
});
const render = async (props = {}) => act(async () => root.render(<GuestChatRoom user={{ uid: "member-a", displayName: "會員", isAnonymous: false }} embedded repository={repository} {...props} />));
const button = (name, scope = container) => [...scope.querySelectorAll("button")].find(el => (el.getAttribute("aria-label") || el.textContent.trim()) === name);
const click = async element => { expect(element).toBeTruthy(); await act(async () => Simulate.click(element)); };
const change = async (element, value) => act(async () => { element.value = value; Simulate.change(element); });
const field = () => container.querySelector('[aria-label="訊息"]');
const localForm = () => container.querySelector('form[role="dialog"]');
const submit = async () => act(async () => Simulate.submit(localForm(), { preventDefault: () => {} }));
const openSidebar = () => click(button("開啟側邊欄"));
const openMenu = async title => { await openSidebar(); await click(button(title + " 操作")); };

test("embedded defaults to member repository, supplied profile avoids extra read, close never signs Google out", async () => {
  const close = jest.fn();
  await render({ repository: undefined, memberProfile: { nickname: "已登入會員" }, onClose: close });
  expect(memberGuestChatRepository.subscribeChats).toHaveBeenCalledWith("member-a", expect.any(Function), expect.any(Function));
  expect(guestChatRepository.subscribeChats).not.toHaveBeenCalled(); expect(memberGuestChatRepository.subscribeProfile).not.toHaveBeenCalled();
  await click(button("關閉訪客分頁")); await openSidebar(); await click(button("關閉訪客模式"));
  expect(close).toHaveBeenCalledTimes(2); expect(auth.signOut).not.toHaveBeenCalled();
  expect(document.body.dataset.theme).toBe("existing-site-theme"); expect(document.body.style.overflow).toBe("auto");
});

test("full-page anonymous entry retains guest repository and sign-out", async () => {
  await render({ user: { uid: "anon", isAnonymous: true }, embedded: false, repository: undefined });
  expect(guestChatRepository.subscribeChats).toHaveBeenCalledWith("anon", expect.any(Function), expect.any(Function));
  expect(memberGuestChatRepository.subscribeChats).not.toHaveBeenCalled();
  expect(container.querySelector("[data-guest-embedded]")).toBeNull(); await click(button("登出訪客模式")); expect(auth.signOut).toHaveBeenCalledTimes(1);
});

test("sidebar follows block width, keeps outside workspace interactive and adapts to keyboard height", async () => {
  await render(); const host = container.querySelector(".guest-root"), sidebar = container.querySelector(".guest-sidebar");
  expect(host.dataset.guestCompact).toBe("true"); expect(sidebar.hasAttribute("inert")).toBe(true);
  await openSidebar(); expect(container.querySelector(".guest-main").hasAttribute("inert")).toBe(true);
  expect(sidebar.hasAttribute("aria-modal")).toBe(false); expect(document.getElementById("other-block").closest("[inert]")).toBeNull();
  width = 1100; await act(async () => observers.forEach(observer => observer.callback([])));
  expect(host.dataset.guestCompact).toBe("false"); expect(sidebar.hasAttribute("inert")).toBe(false);
  expect(container.querySelector(".guest-main").hasAttribute("inert")).toBe(false);
  viewport.height = 300; await act(async () => viewport.dispatchEvent(new window.Event("resize")));
  expect(host.style.getPropertyValue("--guest-available-height")).toBe("250px");
  Object.defineProperty(field(), "scrollHeight", { value: 500 }); await change(field(), "A long draft"); expect(field().style.height).toBe("70px");
});

test("Skills stays inside block, never opens native modal, preserves draft and does not write or call AI", async () => {
  await render(); await change(field(), "保留草稿"); await click(button("開啟 Skills 任務範本"));
  const sheet = container.querySelector('[role="dialog"][aria-labelledby^="guest-skills-title"]');
  expect(sheet).not.toBeNull(); expect(document.querySelector("dialog")).toBeNull(); expect(window.HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  expect(container.querySelector(".guest-main").hasAttribute("inert")).toBe(true);
  const template = [...sheet.querySelectorAll("button")].find(el => el.querySelector("strong")?.textContent === "整理重點");
  expect(template).toBeTruthy(); await click(template);
  expect(field().value).toBe(prepareGuestSkillMessage("summarize", "保留草稿")); expect(document.activeElement).toBe(field());
  expect(repository.sendMessage).not.toHaveBeenCalled(); expect(repository.createChat).not.toHaveBeenCalled(); expect(global.fetch).not.toHaveBeenCalled();
  expect(container.querySelector(".guest-main").hasAttribute("inert")).toBe(false);
});

test("search, HIGH/EXTRA and appearance are retained without changing the site theme", async () => {
  await render(); await openSidebar(); await change(container.querySelector('[aria-label="搜尋對話"]'), "日常");
  expect(container.querySelectorAll(".guest-chat-row")).toHaveLength(1);
  await change(container.querySelector('[aria-label="搜尋對話"]'), "不存在"); expect(container.textContent).toContain("找不到符合");
  await change(container.querySelector('[aria-label="搜尋對話"]'), ""); await click(button("外觀")); await click(button("柔和珠光"));
  expect(container.querySelector(".guest-root").dataset.guestTheme).toBe("pastel-pearl"); expect(document.body.dataset.theme).toBe("existing-site-theme");
  await change(container.querySelector('[aria-label="回覆模式"]'), "EXTRA"); expect(window.localStorage.getItem("evon-guest-reply-level")).toBe("EXTRA");
});

test("rename and delete use local forms; removing the last chat never recreates it", async () => {
  rows = rows.slice(0, 1); await render(); await openMenu("日常英文"); await click(button("重新命名"));
  expect(localForm()).not.toBeNull(); expect(document.querySelector("dialog")).toBeNull();
  const name = container.querySelector('[aria-label="聊天名稱"]'); expect(document.activeElement).toBe(name);
  await change(name, "改名完成"); await submit(); expect(repository.renameChat).toHaveBeenCalledWith("member-a", "chat-1", "改名完成");
  await openMenu("改名完成"); await click(button("刪除聊天")); await submit();
  expect(repository.removeChat).toHaveBeenCalledWith("member-a", "chat-1"); expect(container.querySelectorAll(".guest-chat-row")).toHaveLength(0); expect(repository.createChat).not.toHaveBeenCalled();
  await change(field(), "第一個新訊息"); await click(button("傳送訊息"));
  expect(repository.createChat).toHaveBeenCalledTimes(1); expect(repository.sendMessage).toHaveBeenCalledWith("member-a", "created-0", "第一個新訊息");
});

test("local dialog restores focus after cancel and locks repeated submit synchronously", async () => {
  await render(); await openMenu("日常英文"); const trigger = button("日常英文 操作"); await click(button("重新命名"));
  await click(button("取消", localForm())); expect(document.activeElement).toBe(trigger);
  await click(trigger); await click(button("重新命名")); let finish;
  repository.renameChat.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { Simulate.submit(localForm(), { preventDefault: () => {} }); Simulate.submit(localForm(), { preventDefault: () => {} }); });
  expect(repository.renameChat).toHaveBeenCalledTimes(1); await act(async () => finish());
});

test("last-row action menu reveals its first item by scrolling only the embedded chat list", async () => {
  await render(); await openSidebar();
  const list = container.querySelector(".guest-list");
  const unrelatedScrollCalls = window.HTMLElement.prototype.scrollTo.mock.calls.length;
  const originalBounds = window.HTMLElement.prototype.getBoundingClientRect;
  window.HTMLElement.prototype.getBoundingClientRect = function () {
    if (this === list) return { top: 188, bottom: 248, height: 60, left: 0, right: 250, width: 250 };
    if (this.matches(".guest-row-menu button")) return { top: 239, bottom: 279, height: 40, left: 0, right: 250, width: 250 };
    return originalBounds.call(this);
  };
  await click(button("工作計劃 操作"));
  expect(list.scrollTop).toBe(35);
  expect(button("工作計劃 操作").closest(".guest-chat-row").classList.contains("actions-open")).toBe(true);
  expect(window.HTMLElement.prototype.scrollTo).toHaveBeenCalledTimes(unrelatedScrollCalls);
});

test("inactive tab closes local overlays, preserves draft and never steals another block's focus", async () => {
  await render(); await change(field(), "分頁草稿"); await click(button("開啟 Skills 任務範本"));
  const outside = document.getElementById("other-block"); outside.focus(); await render({ active: false });
  expect(container.querySelector('[role="dialog"][aria-labelledby^="guest-skills-title"]')).toBeNull(); expect(document.activeElement).toBe(outside);
  await render({ active: true }); expect(field().value).toBe("分頁草稿");
  await openMenu("日常英文"); await click(button("刪除聊天")); outside.focus(); await render({ active: false });
  expect(localForm()).toBeNull(); expect(document.activeElement).toBe(outside); expect(container.querySelector(".guest-sidebar.open")).toBeNull();
});

test("pending send is synchronously locked and failure preserves newly typed draft", async () => {
  let reject; repository.sendMessage.mockImplementation(() => new Promise((_, fail) => { reject = fail; })); await render();
  await change(field(), "原文"); await click(button("傳送訊息")); await click(button("傳送訊息")); expect(repository.sendMessage).toHaveBeenCalledTimes(1);
  await change(field(), "新的草稿"); await act(async () => reject(new Error("offline")));
  expect(field().value).toBe("原文\n新的草稿"); expect(container.querySelector('[role="alert"]').textContent).toContain("傳送失敗");
});

test("account switch ignores old callbacks and pending failures; listeners clean up on close", async () => {
  let reject; repository.sendMessage.mockImplementation(() => new Promise((_, fail) => { reject = fail; })); await render();
  await change(field(), "A的私有草稿"); await click(button("傳送訊息")); const oldMessage = messageCallbacks[0].callback;
  await render({ user: { uid: "member-b", isAnonymous: false } }); expect(field().value).toBe("");
  await change(field(), "B的草稿"); await act(async () => { oldMessage([{ id: "old", text: "不能洩漏的舊訊息" }]); reject(new Error("old request")); });
  expect(field().value).toBe("B的草稿"); expect(container.textContent).not.toContain("不能洩漏"); expect(container.textContent).toContain("member-b 的訊息");
  await act(async () => root.render(null)); expect(unsubscribes.every(unsubscribe => unsubscribe.mock.calls.length === 1)).toBe(true); expect(observers.every(observer => observer.closed)).toBe(true);
});

test("closing during first-chat creation never sends afterwards or changes another block", async () => {
  rows = []; let resolveCreate;
  repository.createChat.mockImplementation(() => new Promise(resolve => { resolveCreate = resolve; }));
  await render(); await change(field(), "尚未送出"); await click(button("傳送訊息"));
  expect(repository.createChat).toHaveBeenCalledTimes(1);
  await act(async () => root.render(null));
  await act(async () => resolveCreate({ id: "created-after-close" }));
  expect(repository.sendMessage).not.toHaveBeenCalled(); expect(container.textContent).toBe("");
  expect(document.body.style.overflow).toBe("auto");
});

test("game retains member UID, active state and unsent draft without chat writes", async () => {
  await render({ active: false }); await change(field(), "保留遊戲前草稿"); await openSidebar(); await click(button("🎮 遊戲"));
  const game = container.querySelector("[data-test-game]"); expect(game.dataset.user).toBe("member-a"); expect(game.dataset.active).toBe("false");
  await click(button("返回聊天")); expect(field().value).toBe("保留遊戲前草稿"); expect(repository.createChat).not.toHaveBeenCalled(); expect(repository.sendMessage).not.toHaveBeenCalled();
});
