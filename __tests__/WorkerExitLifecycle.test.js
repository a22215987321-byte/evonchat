import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import WorkerMode from "../components/worker/WorkerMode";

let dom, root, host;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: "http://localhost", pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById("root");
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

// Match ChatRoom's inline onClose: an unrelated host update changes the
// callback identity without opening a different worker workspace.
function Host({ revision = 0, onClosed }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" data-entry onClick={() => setOpen(true)}>工作者模式入口</button>
    <output>{revision}</output>
    {open && <WorkerMode onClose={() => { onClosed(); setOpen(false); }} />}
  </>;
}

async function openWorker() {
  const entry = host.querySelector("[data-entry]");
  entry.focus();
  await act(async () => entry.click());
  const frame = document.querySelector('iframe[title="EVONCHAT 工作者模式"]');
  expect(frame).not.toBeNull();
  frame.focus();
  expect(document.activeElement).toBe(frame);
  return { entry, frame, source: frame.contentWindow };
}

async function sendClose(source) {
  await act(async () => {
    window.dispatchEvent(new window.MessageEvent("message", {
      origin: window.location.origin,
      source,
      data: { type: "evon-worker:close" },
    }));
  });
}

test("an unrelated host rerender does not steal focus from the worker iframe", async () => {
  const onClosed = jest.fn();
  await act(async () => root.render(<Host onClosed={onClosed} />));
  const { entry, frame } = await openWorker();
  const restoreFocus = jest.spyOn(entry, "focus");

  await act(async () => root.render(<Host revision={1} onClosed={onClosed} />));
  expect(document.querySelector("iframe")).toBe(frame);
  expect(restoreFocus).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(frame);
  expect(onClosed).not.toHaveBeenCalled();
});

test("closing removes the portal and restores the original entry exactly once", async () => {
  const onClosed = jest.fn();
  await act(async () => root.render(<Host onClosed={onClosed} />));
  const { entry, source } = await openWorker();
  const restoreFocus = jest.spyOn(entry, "focus");

  await sendClose(source);
  expect(onClosed).toHaveBeenCalledTimes(1);
  expect(document.querySelector('[role="dialog"][aria-label="工作者模式"]')).toBeNull();
  expect(document.querySelector("iframe")).toBeNull();
  expect(restoreFocus).toHaveBeenCalledTimes(1);
  expect(restoreFocus).toHaveBeenLastCalledWith({ preventScroll: true });
  expect(document.activeElement).toBe(entry);

  await sendClose(source);
  expect(onClosed).toHaveBeenCalledTimes(1);
  expect(restoreFocus).toHaveBeenCalledTimes(1);
});

test("a close message uses the latest callback without replacing lifecycle listeners", async () => {
  const originalClosed = jest.fn();
  const latestClosed = jest.fn();
  const add = jest.spyOn(window, "addEventListener");
  const remove = jest.spyOn(window, "removeEventListener");
  await act(async () => root.render(<Host onClosed={originalClosed} />));
  const { entry, frame, source } = await openWorker();
  const restoreFocus = jest.spyOn(entry, "focus");

  await act(async () => root.render(<Host revision={1} onClosed={latestClosed} />));
  expect(document.activeElement).toBe(frame);
  expect(restoreFocus).not.toHaveBeenCalled();
  for (const eventName of ["message", "keydown"]) {
    expect(add.mock.calls.filter(([name]) => name === eventName)).toHaveLength(1);
    expect(remove.mock.calls.filter(([name]) => name === eventName)).toHaveLength(0);
  }

  await sendClose(source);
  expect(originalClosed).not.toHaveBeenCalled();
  expect(latestClosed).toHaveBeenCalledTimes(1);
  expect(document.querySelector("iframe")).toBeNull();
  expect(restoreFocus).toHaveBeenCalledTimes(1);
  expect(restoreFocus).toHaveBeenLastCalledWith({ preventScroll: true });
  expect(document.activeElement).toBe(entry);
});

test("repeated open and close cycles leave no portal or message listeners behind", async () => {
  const onClosed = jest.fn();
  const add = jest.spyOn(window, "addEventListener");
  const remove = jest.spyOn(window, "removeEventListener");
  await act(async () => root.render(<Host onClosed={onClosed} />));
  let previousSource = null;

  for (let cycle = 1; cycle <= 3; cycle += 1) {
    const { entry, frame, source } = await openWorker();
    expect(document.querySelectorAll('[role="dialog"][aria-label="工作者模式"]')).toHaveLength(1);
    if (previousSource) {
      await sendClose(previousSource);
      expect(document.querySelector("iframe")).toBe(frame);
      expect(onClosed).toHaveBeenCalledTimes(cycle - 1);
    }
    await sendClose(source);
    expect(onClosed).toHaveBeenCalledTimes(cycle);
    expect(document.querySelector("iframe")).toBeNull();
    expect(document.querySelector('[role="dialog"][aria-label="工作者模式"]')).toBeNull();
    expect(document.activeElement).toBe(entry);
    previousSource = source;
  }

  for (const eventName of ["message", "keydown"]) {
    const additions = add.mock.calls.filter(([name]) => name === eventName);
    const removals = remove.mock.calls.filter(([name]) => name === eventName);
    expect(additions).toHaveLength(3);
    expect(removals).toHaveLength(additions.length);
    for (const [, listener] of additions) {
      expect(removals.some(([, removed]) => removed === listener)).toBe(true);
    }
  }
});
