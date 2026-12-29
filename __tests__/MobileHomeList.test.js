import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import MobileHomeList from "../components/MobileHomeList";

jest.mock("../components/ChatRoom", () => ({
  getStatus: () => ({ color: "green" }),
  AvatarImg: ({ avatar }) => <span>{avatar}</span>,
  UnreadBadge: ({ count }) => count > 0 ? <span data-unread>{count}</span> : null,
  isGroupAvatarImage: avatar => typeof avatar === "string" && avatar.startsWith("https://"),
}));

let dom, root, container, props;

beforeEach(() => {
  dom = new JSDOM("<div id='root'></div>", { pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  container = document.getElementById("root");
  root = createRoot(container);
  props = {
    pendingInCount: 2,
    searchQuery: "",
    setSearchQuery: jest.fn(),
    myGroups: [{ id: "group-one", name: "測試群組", avatar: "👥", members: ["owner", "friend-one"], unreadCount: { owner: 3 } }],
    myFriends: [{ uid: "friend-one", nickname: "測試好友", avatar: "😊", status: "online", statusText: "今天想聽音樂" }],
    activeGroupId: "",
    activeFriendId: "",
    uid: "owner",
    privateUnread: { "friend-one": 4 },
    setShowFriendReqs: jest.fn(),
    setShowFriendSearch: jest.fn(),
    setShowCreateGroup: jest.fn(),
    setActiveGroupId: jest.fn(),
    setActiveFriendId: jest.fn(),
    setContextMenu: jest.fn(),
    setMobileHomeSubview: jest.fn(),
    resetAllViews: jest.fn(),
    longPressFiredRef: { current: false },
    longPressTimerRef: { current: null },
    onOpenSidebar: jest.fn(),
  };
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

const render = async overrides => {
  await act(async () => root.render(<MobileHomeList {...props} {...overrides} />));
};
const click = async element => {
  expect(element).not.toBeNull();
  await act(async () => Simulate.click(element));
};
const buttonWithText = text => [...container.querySelectorAll("button")].find(element => element.textContent.includes(text));

test("search and one sidebar entry stay above the scrolling list and invitations", async () => {
  await render();
  const home = container.querySelector("[data-mobile-home-list]");
  const toolbar = container.querySelector("[data-mobile-home-toolbar]");
  const list = container.querySelector("[data-mobile-home-scroll]");
  expect(home.firstElementChild).toBe(toolbar);
  expect(toolbar.nextElementSibling).toBe(list);
  expect(toolbar.querySelectorAll("button")).toHaveLength(1);
  expect(toolbar.querySelector('input[aria-label="搜尋好友"]')).not.toBeNull();
  expect(list.firstElementChild.classList.contains("cr-friend-invite-banner")).toBe(true);
  await click(toolbar.querySelector('[aria-label="顯示左側功能頁"]'));
  expect(props.onOpenSidebar).toHaveBeenCalledTimes(1);
  await click(list.firstElementChild);
  expect(props.setShowFriendReqs).toHaveBeenCalledWith(true);
});

test("the labelled search input keeps focus and forwards changes", async () => {
  await render();
  const input = container.querySelector('input[aria-label="搜尋好友"]');
  await act(async () => input.focus());
  expect(document.activeElement).toBe(input);
  await act(async () => Simulate.change(input, { target: { value: "小明" } }));
  expect(props.setSearchQuery).toHaveBeenCalledWith("小明");
  await render({ searchQuery: "小明" });
  expect(input.value).toBe("小明");
  expect(document.activeElement).toBe(input);
});

test("an omitted sidebar callback remains safe and invitation-free lists start with the hall", async () => {
  await render({ pendingInCount: 0, onOpenSidebar: undefined });
  await click(container.querySelector('[aria-label="顯示左側功能頁"]'));
  expect(props.onOpenSidebar).not.toHaveBeenCalled();
  expect(container.querySelector(".cr-friend-invite")).toBeNull();
  expect(container.querySelector("[data-mobile-home-scroll]").firstElementChild.textContent).toContain("# 公共大廳");
});

test("hall, group, friend and add actions keep their callbacks, unread counts and status text", async () => {
  await render();
  expect([...container.querySelectorAll("[data-unread]")].map(element => element.textContent)).toEqual(["3", "4"]);
  expect(buttonWithText("測試好友").textContent).toContain("今天想聽音樂");
  expect(buttonWithText("測試群組").textContent).toContain("2 人");
  await click(buttonWithText("# 公共大廳"));
  expect(props.setMobileHomeSubview).toHaveBeenCalledWith("hall");
  await click(buttonWithText("測試群組"));
  expect(props.setActiveGroupId).toHaveBeenCalledWith("group-one");
  await click(buttonWithText("測試好友"));
  expect(props.setActiveFriendId).toHaveBeenCalledWith("friend-one");
  expect(props.resetAllViews).toHaveBeenCalledTimes(3);
  await click(container.querySelector('[title="建立群組"]'));
  expect(props.setShowCreateGroup).toHaveBeenCalledWith(true);
  await click(container.querySelector('[title="加好友"]'));
  expect(props.setShowFriendSearch).toHaveBeenCalledWith(true);
});

test("long presses preserve the context menu and suppress the following chat click", async () => {
  jest.useFakeTimers();
  await render();
  const friend = buttonWithText("測試好友");
  await act(async () => Simulate.touchStart(friend, { touches: [{ clientX: 30, clientY: 90 }] }));
  await act(async () => jest.advanceTimersByTime(500));
  expect(props.setContextMenu).toHaveBeenCalledWith({ x: 30, y: 90, friend: props.myFriends[0] });
  await act(async () => Simulate.touchEnd(friend));
  await click(friend);
  expect(props.setActiveFriendId).not.toHaveBeenCalled();
  await click(friend);
  expect(props.setActiveFriendId).toHaveBeenCalledWith("friend-one");
  props.setContextMenu.mockClear();
  await act(async () => Simulate.touchStart(friend, { touches: [{ clientX: 30, clientY: 90 }] }));
  await act(async () => Simulate.touchMove(friend));
  await act(async () => jest.advanceTimersByTime(500));
  expect(props.setContextMenu).not.toHaveBeenCalled();
});
