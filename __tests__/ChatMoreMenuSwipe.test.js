import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import ChatMoreMenu from "../components/ChatMoreMenu";

let dom, root, host;
beforeEach(() => {
  dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.localStorage = dom.window.localStorage;
  global.CustomEvent = dom.window.CustomEvent;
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
  delete global.CustomEvent;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function swipeLeft(row) {
  const fg = row.firstElementChild.firstElementChild;
  act(() => {
    Simulate.touchStart(fg, { touches: [{ clientX: 240, clientY: 100 }] });
    Simulate.touchMove(fg, { touches: [{ clientX: 110, clientY: 102 }] });
    Simulate.touchEnd(fg);
  });
}

test("swiping left reveals hide and delete actions; hide moves the tile to the bottom", async () => {
  await act(async () => root.render(<ChatMoreMenu state={{}} setters={{}} onOpen={jest.fn()} />));

  const row = host.querySelector('[data-more-item="leaderboard"]');
  expect(row).not.toBeNull();
  expect(row.getAttribute("data-disable-drawer-swipe")).toBe("true");
  expect(host.querySelector('[aria-label="隱藏排行榜"]')).toBeNull();
  expect(host.querySelector('[aria-label="刪除排行榜"]')).toBeNull();

  swipeLeft(row);

  const hideBtn = host.querySelector('[aria-label="隱藏排行榜"]');
  const deleteBtn = host.querySelector('[aria-label="刪除排行榜"]');
  expect(hideBtn).not.toBeNull();
  expect(deleteBtn).not.toBeNull();

  await act(async () => hideBtn.click());

  const hiddenSection = host.querySelector("[data-more-hidden-section]");
  expect(hiddenSection).not.toBeNull();
  expect(hiddenSection.querySelector('[data-more-item="leaderboard"]')).not.toBeNull();
  const allItems = [...host.querySelectorAll("[data-more-item]")];
  expect(allItems[allItems.length - 1].getAttribute("data-more-item")).toBe("leaderboard");
  expect(JSON.parse(localStorage.getItem("cr-mobile-more-hidden-v1"))).toEqual(["leaderboard"]);
});

test("clicking delete opens confirmation dialog before removing the feature tile", async () => {
  await act(async () => root.render(<ChatMoreMenu state={{}} setters={{}} onOpen={jest.fn()} />));

  const row = host.querySelector('[data-more-item="cinema"]');
  swipeLeft(row);

  await act(async () => host.querySelector('[aria-label="刪除電影院"]').click());

  const dialog = document.querySelector('[role="alertdialog"][aria-label="確認刪除功能方塊"]');
  expect(dialog).not.toBeNull();
  expect(dialog.textContent).toContain("電影院");
  expect(host.querySelector('[data-more-item="cinema"]')).not.toBeNull();

  const cancelBtn = [...dialog.querySelectorAll("button")].find(b => b.textContent === "取消");
  await act(async () => cancelBtn.click());
  expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  expect(host.querySelector('[data-more-item="cinema"]')).not.toBeNull();

  swipeLeft(host.querySelector('[data-more-item="cinema"]'));
  await act(async () => host.querySelector('[aria-label="刪除電影院"]').click());
  const confirmBtn = [...document.querySelector('[role="alertdialog"]').querySelectorAll("button")].find(b => b.textContent === "確認刪除");
  await act(async () => confirmBtn.click());

  expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  expect(host.querySelector('[data-more-item="cinema"]')).toBeNull();
  expect(JSON.parse(localStorage.getItem("cr-mobile-more-deleted-v1"))).toEqual(["cinema"]);
});
