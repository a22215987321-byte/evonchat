import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { webcrypto } from "node:crypto";
import { TextEncoder } from "node:util";
import ScrewGame from "../components/board-game/ScrewGame";

let dom, root, host;
beforeEach(() => {
  dom = new JSDOM('<main></main>', { url: "https://evonchat.example" });
  global.window = dom.window; global.document = dom.window.document; global.TextEncoder = TextEncoder;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "crypto", { value: webcrypto, configurable: true });
  host = document.querySelector("main"); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); dom.window.close(); delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT; });
async function render(user, active = true, onClose = jest.fn()) {
  await act(async () => { root.render(<ScrewGame user={user} active={active} onClose={onClose} />); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 15)); });
  return onClose;
}
test("same account keeps its isolated key, changed account gets a fresh frame without exposing UID", async () => {
  await render({ uid: "student-a" });const first = host.querySelector("iframe");const src = first.getAttribute("src");
  expect(src).toMatch(/^\/games\/screw-match\.html\?save=[a-f0-9]{64}$/);expect(src).not.toContain("student-a");
  await render({ uid: "student-a" });expect(host.querySelector("iframe")).toBe(first);
  await render({ uid: "student-b" });expect(host.querySelector("iframe")).not.toBe(first);expect(host.querySelector("iframe").getAttribute("src")).not.toBe(src);
});
test("inactive workspace pauses the child using origin-restricted messaging", async () => {
  const close = await render({ uid: "guest-screw" });const frame = host.querySelector("iframe");const send = jest.spyOn(frame.contentWindow, "postMessage");
  await render({ uid: "guest-screw" }, false, close);
  expect(send).toHaveBeenCalledWith({ type: "EVON_SCREW_ACTIVE", active: false }, "https://evonchat.example");
  await act(async () => host.querySelector('[aria-label="返回遊戲列表"]').click());expect(close).toHaveBeenCalledTimes(1);
});
test("unsupported browser offers a real return action rather than a blank iframe", async () => {
  Object.defineProperty(window, "crypto", { value: {}, configurable: true });await render({ uid: "old-browser" });
  expect(host.querySelector("iframe")).toBeNull();expect(host.querySelector('[role="alert"]').textContent).toContain("無法建立遊戲存檔");
});
