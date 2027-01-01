import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import ThemeToggle from "../components/ThemeToggle";

jest.mock("next/router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("../lib/firebase", () => ({ auth: { currentUser: null } }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn((_auth, callback) => { callback(null); return jest.fn(); }) }));
jest.mock("../lib/accountSwitcher", () => ({ getSavedAccounts: () => [] }));
jest.mock("../lib/accountSessions", () => ({ restoreAccountSession: jest.fn(), beginAccountLogin: jest.fn(), logoutCurrentAccount: jest.fn() }));
jest.mock("../lib/toast", () => ({ toast: jest.fn() }));
jest.mock("../lib/chatWorlds", () => ({
  CHAT_WORLDS: [{ id: "none", label: "🚫 無背景" }],
  getWorldById: () => ({ id: "none", label: "🚫 無背景" }),
  getSavedWorldId: () => "none", getSavedVariantId: () => null, applyWorld: jest.fn(),
}));

let dom, root, host;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost", pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.localStorage = dom.window.localStorage;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById("root");
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.localStorage;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

const render = async props => act(async () => root.render(<ThemeToggle mode="inline" {...props} />));
const click = async element => {
  expect(element).not.toBeNull();
  await act(async () => element.click());
};
const open = async props => {
  await render(props);
  await click(host.querySelector('[aria-label="設定選單"]'));
};
const menu = () => document.querySelector('[role="region"][aria-label="設定"]');

test("other pages do not gain workspace settings without callbacks", async () => {
  await open({ keepWorkspaceTabs: false, workspaceLayout: "quad" });
  expect(menu()).not.toBeNull();
  expect(menu().querySelector(".workspace-layout-settings")).toBeNull();
  expect(menu().textContent).toContain("淺色預設");
  expect(menu().textContent).toContain("聊天背景");
});

test("workspace preferences default to enabled tabs and a left/right split", async () => {
  await open({ onKeepWorkspaceTabsChange: jest.fn(), onWorkspaceLayoutChange: jest.fn() });
  expect(menu().querySelector('input[type="checkbox"]').checked).toBe(true);
  const radios = [...menu().querySelectorAll('input[type="radio"]')];
  expect(radios.map(input => input.value)).toEqual(["single", "split", "quad"]);
  expect(radios.filter(input => input.checked).map(input => input.value)).toEqual(["split"]);
  expect(menu().querySelector("legend").textContent).toBe("版面設定");
  expect(menu().style.maxWidth).toBe("calc(100vw - 24px)");
  expect(menu().querySelector("fieldset").style.minWidth).toBe("0");
});

test("the tab checkbox forwards a boolean and remains controlled by the parent", async () => {
  const change = jest.fn();
  const props = { keepWorkspaceTabs: true, onKeepWorkspaceTabsChange: change };
  await open(props);
  await click(menu().querySelector('input[type="checkbox"]'));
  expect(change).toHaveBeenCalledWith(false);
  expect(menu()).not.toBeNull();
  await render({ ...props, keepWorkspaceTabs: false });
  expect(menu().querySelector('input[type="checkbox"]').checked).toBe(false);
  expect(menu().querySelector('input[type="radio"]')).toBeNull();
  await click(menu().querySelector('input[type="checkbox"]'));
  expect(change).toHaveBeenLastCalledWith(true);
});

test.each(["single", "split", "quad"])("layout option %s forwards its value without closing settings", async value => {
  const change = jest.fn();
  const props = { workspaceLayout: value === "split" ? "single" : "split", onWorkspaceLayoutChange: change };
  await open(props);
  expect(menu().querySelector('input[type="checkbox"]')).toBeNull();
  await click(menu().querySelector(`input[value="${value}"]`));
  expect(change).toHaveBeenCalledWith(value);
  expect(menu()).not.toBeNull();
  await render({ ...props, workspaceLayout: value });
  expect(menu().querySelector(`input[value="${value}"]`).checked).toBe(true);
});

test("Escape closes the expanded preferences and restores settings-button focus", async () => {
  await open({ onKeepWorkspaceTabsChange: jest.fn(), onWorkspaceLayoutChange: jest.fn() });
  const trigger = host.querySelector('[aria-label="設定選單"]');
  expect(document.activeElement).toBe(menu().querySelector('input[type="checkbox"]'));
  await act(async () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test("theme colors and chat backgrounds default to collapsed and expand on click", async () => {
  await open({
    onKeepWorkspaceTabsChange: jest.fn(),
    onWorkspaceLayoutChange: jest.fn(),
    profile: { nickname: "大大的香腸", avatar: "😎", color: "#3b82f6", status: "online", signature: "所以愛是會消失的嗎" },
    friends: [{ uid: "f1", nickname: "懶人", avatar: "🧑", status: "away", signature: "休息中" }],
  });
  const m = menu();
  // 左上角頭像、名字、狀態
  const left = m.querySelector(".idcard-col-left");
  expect(left.textContent).toContain("大大的香腸");
  expect(left.textContent).toContain("線上");
  expect(left.textContent).toContain("所以愛是會消失的嗎");
  // 中間先空白
  const center = m.querySelector(".idcard-col-center");
  expect(center).not.toBeNull();
  expect(center.textContent.trim()).toBe("");
  // 右邊好友清單
  const right = m.querySelector(".idcard-col-right");
  expect(right.textContent).toContain("好友清單");
  expect(right.textContent).toContain("懶人");
  // 主題顏色與聊天背景預設收起
  const themeToggleBtn = [...left.querySelectorAll("button")].find(b => b.textContent.includes("主題顏色"));
  const worldToggleBtn = [...left.querySelectorAll("button")].find(b => b.textContent.includes("聊天背景"));
  expect(themeToggleBtn.getAttribute("aria-expanded")).toBe("false");
  expect(worldToggleBtn.getAttribute("aria-expanded")).toBe("false");
  expect(left.textContent).not.toContain("幽影深窗");
  expect(left.querySelector('[aria-label="選擇聊天背景"]')).toBeNull();
  // 點擊展開主題顏色並切換
  await click(themeToggleBtn);
  expect(themeToggleBtn.getAttribute("aria-expanded")).toBe("true");
  expect(left.textContent).toContain("幽影深窗");
  const shadowBtn = [...left.querySelectorAll("button")].find(b => b.textContent.includes("幽影深窗"));
  await click(shadowBtn);
  expect(localStorage.getItem("theme")).toBe("shadow-window");
  // 點擊展開聊天背景
  await click(worldToggleBtn);
  expect(worldToggleBtn.getAttribute("aria-expanded")).toBe("true");
  expect(left.querySelector('[aria-label="選擇聊天背景"]')).not.toBeNull();
});
