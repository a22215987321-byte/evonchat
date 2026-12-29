import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import WorkerMode from "../components/worker/WorkerMode";
import ChatMoreMenu from "../components/ChatMoreMenu";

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

test("worker uses the same-origin isolated workspace and validates close messages", async () => {
  const close = jest.fn();
  await act(async () => root.render(<WorkerMode onClose={close} />));
  const frame = document.querySelector('iframe[title="EVONCHAT 工作者模式"]');
  expect(frame.getAttribute("src")).toBe("/worker");
  const emit = (origin, source) => window.dispatchEvent(new window.MessageEvent("message", { origin, source, data: { type: "evon-worker:close" } }));
  await act(async () => emit("https://example.invalid", frame.contentWindow));
  await act(async () => emit(window.location.origin, window));
  expect(close).not.toHaveBeenCalled();
  await act(async () => emit(window.location.origin, frame.contentWindow));
  expect(close).toHaveBeenCalledTimes(1);
});

test("mobile feature menu exposes the same worker mode", async () => {
  const setter = jest.fn(), open = jest.fn();
  await act(async () => root.render(<ChatMoreMenu state={{ showWorkerMode: false }} setters={{ setShowWorkerMode: setter }} onOpen={open} />));
  const button = [...host.querySelectorAll("button")].find(item => item.textContent.includes("工作者模式"));
  expect(button).toBeTruthy();
  await act(async () => button.click());
  expect(open).toHaveBeenCalledWith(setter);
});
