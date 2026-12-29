import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import WorkspaceBlock from "../components/nav/WorkspaceBlock";

let dom, root, host;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost", pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById("root"); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
});

const renderPane = async props => {
  await act(async () => root.render(
    <WorkspaceBlock block="A" active="conversations" tabBar={<span>對話分頁</span>} {...props}>
      <div data-message-list>訊息內容</div>
    </WorkspaceBlock>
  ));
};
const wheel = async deltaY => {
  await act(async () => host.querySelector("[data-message-list]").dispatchEvent(
    new window.WheelEvent("wheel", { deltaY, bubbles: true })
  ));
};

test("tabs remain present by default and block can shrink inside a grid", async () => {
  await renderPane({});
  const section = host.querySelector("section");
  expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(false);
  expect(section.style.minWidth).toBe("0");
  expect(section.style.minHeight).toBe("0");
  expect(section.style.height).toBe("100%");
});

test("disabling retained tabs removes strip and reveal control even after scrolling", async () => {
  await renderPane({ maximized: true, showTabs: false });
  expect(host.querySelector("[data-workspace-tabs]")).toBeNull();
  expect(host.querySelector('[aria-label="顯示分頁列"]')).toBeNull();
  await wheel(-60);
  const content = host.querySelector("[data-message-list]");
  await act(async () => content.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Home", bubbles: true })));
  expect(host.querySelector("[data-workspace-tabs]")).toBeNull();
  expect(host.textContent).toContain("訊息內容");
});

test("maximized retained tabs reveal on deliberate upward scroll and hide downward", async () => {
  await renderPane({ maximized: true });
  expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(true);
  await wheel(-30);
  expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(false);
  await wheel(30);
  expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(true);
});

test("turning tabs off and back on does not remember stale revealed chrome", async () => {
  await renderPane({ maximized: true });
  await wheel(-30);
  expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(false);
  await renderPane({ maximized: true, showTabs: false });
  await renderPane({ maximized: true, showTabs: true });
  expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(true);
});

test("scrolling inputs or dialogs never changes the tab strip", async () => {
  await act(async () => root.render(
    <WorkspaceBlock block="A" maximized tabBar={<span>對話分頁</span>}>
      <textarea aria-label="輸入訊息" />
      <div role="dialog"><div data-dialog-content>編輯資料</div></div>
    </WorkspaceBlock>
  ));
  for (const element of [host.querySelector("textarea"), host.querySelector("[data-dialog-content]")]) {
    await act(async () => element.dispatchEvent(new window.WheelEvent("wheel", { deltaY: -30, bubbles: true })));
    expect(host.querySelector("[data-workspace-tabs]").hidden).toBe(true);
  }
});

test("pointer and keyboard focus select the containing workspace pane", async () => {
  const onFocusBlock = jest.fn();
  await act(async () => root.render(
    <WorkspaceBlock block="C" tabBar={<span>分頁</span>} onFocusBlock={onFocusBlock}>
      <button>新增任務</button>
    </WorkspaceBlock>
  ));
  await act(async () => host.querySelector("section").dispatchEvent(new window.Event("pointerdown", { bubbles: true })));
  expect(onFocusBlock).toHaveBeenCalledTimes(1);
  await act(async () => host.querySelector("button").focus());
  expect(onFocusBlock).toHaveBeenCalledTimes(2);
});
