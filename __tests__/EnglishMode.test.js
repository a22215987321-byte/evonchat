import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import EnglishMode from "../components/english/EnglishMode";
import { captureLessonMedia, mediaErrorMessage } from "../lib/englishMedia";

const friends = [{ uid: "teacher", nickname: "真實好友老師", avatar: "E" }];
let dom, root, host, navigatorDescriptor;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document; global.localStorage = dom.window.localStorage;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.attachEvent = () => {};
  dom.window.HTMLElement.prototype.detachEvent = () => {};
  navigatorDescriptor = Object.getOwnPropertyDescriptor(global, "navigator");
  Object.defineProperty(global, "navigator", { value: dom.window.navigator, configurable: true });
  host = document.getElementById("root"); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  if (navigatorDescriptor) Object.defineProperty(global, "navigator", navigatorDescriptor); else delete global.navigator;
  delete global.window; delete global.document; delete global.localStorage; delete global.IS_REACT_ACT_ENVIRONMENT;
  jest.clearAllMocks();
});
const button = name => [...host.querySelectorAll("button")].find(item => item.textContent.includes(name) || item.getAttribute("aria-label") === name);
const click = async element => { expect(element).toBeTruthy(); await act(async () => Simulate.click(element)); };
async function render(extra = {}) {
  const props = { user: { uid: "student" }, friends, db: {}, onClose: jest.fn(), onSelectPeer: jest.fn(), onFindFriend: jest.fn(), onPractice: jest.fn(), onCreateLive: jest.fn(), onJoinLive: jest.fn(), ...extra };
  await act(async () => root.render(<EnglishMode {...props} />)); return props;
}

test("empty state has no fake teachers; selection persists per user without modifying friend data", async () => {
  await render();
  expect(host.textContent).toContain("從熟悉的人開始");
  await click(button("加入老師")); await click(button("真實好友老師")); await click(button("關閉視窗"));
  expect(host.textContent).toContain("真實好友老師");
  expect(JSON.parse(localStorage.getItem("evon-english-teachers:student"))).toEqual(["teacher"]);
  expect(friends).toEqual([{ uid: "teacher", nickname: "真實好友老師", avatar: "E" }]);
});

test("no-friend picker offers the existing Email friend workflow", async () => {
  const props = await render({ friends: [] });
  await click(button("加入老師")); expect(host.textContent).toContain("還沒有好友");
  await click(button("用 Email 加入好友")); expect(props.onFindFriend).toHaveBeenCalledTimes(1);
});

test("lesson renders supplied existing chat, and video is disabled until rules are enabled", async () => {
  const props = await render({ selectedPeerId: "teacher", conversation: <div data-testid="existing-chat">既有私訊</div> });
  expect(host.querySelector('[data-testid="existing-chat"]')).not.toBeNull();
  expect(button("開始視訊").disabled).toBe(true);
  expect(host.textContent).toContain("通話權限規則");
  await click(button("返回老師列表")); expect(props.onSelectPeer).toHaveBeenCalledWith(null);
});

test("incoming call can be answered from inside a text lesson", async () => {
  const calls = { enabled: true, incoming: { callerId: "teacher" }, accept: jest.fn(), decline: jest.fn(), start: jest.fn() };
  const props = await render({ selectedPeerId: "teacher", callService: calls });
  await click(button("接聽")); expect(calls.accept).toHaveBeenCalledWith(calls.incoming); expect(props.onSelectPeer).toHaveBeenCalledWith("teacher");
});

test("leaving a call confirms and ends it before returning", async () => {
  const calls = { enabled: true, call: { peerId: "teacher", status: "ringing" }, end: jest.fn(async () => {}) };
  const props = await render({ selectedPeerId: "teacher", callService: calls });
  await click(button("返回 EVONCHAT")); expect(props.onClose).not.toHaveBeenCalled();
  await click(button("結束並返回")); expect(calls.end).toHaveBeenCalledTimes(1); expect(props.onClose).toHaveBeenCalledTimes(1);
});

test("English live list filters ordinary cinema rooms and creates a named public class", async () => {
  const props = await render({ rooms: [{ id: "cinema", title: "一般電影", isLive: true }, { id: "english", title: "日常英文直播", category: "english", isLive: true }] });
  await click(button("直播課堂")); expect(host.textContent).toContain("日常英文直播"); expect(host.textContent).not.toContain("一般電影");
  await click(button("加入課堂")); expect(props.onJoinLive).toHaveBeenCalledWith(expect.objectContaining({ id: "english" }));
  await click(button("開直播課"));
  await act(async () => Simulate.change(host.querySelector("#english-live-title"), { target: { value: "English conversation" } }));
  await act(async () => Simulate.submit(host.querySelector("form")));
  expect(props.onCreateLive).toHaveBeenCalledWith("English conversation");
});

test("public class camera capture is user-triggered and failed comments are retained", async () => {
  const live = { room: { title: "英文課", hostNickname: "老师" }, hosting: true, onStart: jest.fn(), onLeave: jest.fn(), onComment: jest.fn(async () => false), comments: [] };
  await render({ live }); expect(live.onStart).not.toHaveBeenCalled();
  await click(button("攝影機開課")); expect(live.onStart).toHaveBeenCalledWith("camera");
  const input = host.querySelector('[aria-label="課堂留言內容"]');
  await act(async () => Simulate.change(input, { target: { value: "Hello" } }));
  await act(async () => Simulate.submit(host.querySelector("form")));
  expect(input.value).toBe("Hello");
  await act(async () => Simulate.keyDown(input, { key: "Enter", nativeEvent: { isComposing: true } }));
  expect(live.onComment).toHaveBeenCalledTimes(1);
});

test("camera and screen capture select the correct native API without fallback permission prompts", async () => {
  const camera = jest.fn(async () => "camera"), screen = jest.fn(async () => "screen");
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: camera, getDisplayMedia: screen }, configurable: true });
  expect(await captureLessonMedia()).toBe("camera"); expect(await captureLessonMedia("screen")).toBe("screen");
  expect(camera).toHaveBeenCalledWith(expect.objectContaining({ audio: true, video: expect.objectContaining({ facingMode: "user" }) }));
  expect(screen).toHaveBeenCalledTimes(1);
  expect(mediaErrorMessage({ name: "NotAllowedError" })).toContain("權限");
});
