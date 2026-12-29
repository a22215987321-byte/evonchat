import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import { JSDOM } from "jsdom";
import SelfNotesComposer from "../components/SelfNotesComposer";

let dom, root, container, change, send, props, contentHeight, resize, disconnect, viewport;
const input = () => container.querySelector('textarea[aria-label="筆記內容"]');
const sendButton = () => container.querySelector('button[aria-label="傳送筆記"]');
async function render(next = {}) {
  props = { ...props, ...next };
  await act(async () => root.render(<SelfNotesComposer {...props} />));
}
async function clickSend() { await act(async () => Simulate.click(sendButton())); }

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerHeight = 800;
  contentHeight = 42;
  Object.defineProperty(window.HTMLTextAreaElement.prototype, "scrollHeight", { configurable: true, get: () => contentHeight });
  viewport = new window.EventTarget();
  viewport.height = 800;
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  disconnect = jest.fn();
  window.ResizeObserver = jest.fn(callback => { resize = callback; return { observe: jest.fn(), disconnect }; });
  change = jest.fn(); send = jest.fn();
  props = { value: "", onChange: change, onSend: send };
  container = document.getElementById("root");
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test("renders a one-row multiline field, an independent send button and untouched actions", async () => {
  const action = jest.fn();
  await render({ actions: <button type="button" aria-label="新增附件" onClick={action}>＋</button> });
  expect(container.querySelector('[data-self-notes-composer]')).not.toBeNull();
  expect(input().rows).toBe(1);
  expect(input().getAttribute('enterkeyhint')).toBe('enter');
  expect(sendButton().type).toBe('button');
  expect(sendButton().querySelector('svg')).not.toBeNull();
  await act(async () => Simulate.click(container.querySelector('[aria-label="新增附件"]')));
  expect(action).toHaveBeenCalledTimes(1);
  expect(send).not.toHaveBeenCalled();
});

test("Enter, Shift+Enter and IME composition never submit or prevent native text editing", async () => {
  await render({ value: 'First line' });
  for (const event of [
    { key: 'Enter' },
    { key: 'Enter', shiftKey: true },
    { key: 'Enter', isComposing: true, keyCode: 229 },
  ]) {
    const keyboard = new window.KeyboardEvent('keydown', { ...event, bubbles: true, cancelable: true });
    await act(async () => input().dispatchEvent(keyboard));
    expect(keyboard.defaultPrevented).toBe(false);
  }
  await act(async () => Simulate.compositionStart(input()));
  await act(async () => Simulate.change(input(), { target: { value: 'First line\n中文筆記' } }));
  await act(async () => Simulate.compositionEnd(input()));
  expect(change).toHaveBeenLastCalledWith('First line\n中文筆記');
  expect(send).not.toHaveBeenCalled();
});

test("value changes grow to content height, cap at 240px and shrink back to the minimum", async () => {
  await render();
  expect(input().style.height).toBe('44px');
  expect(input().style.overflowY).toBe('hidden');
  contentHeight = 116;
  await render({ value: 'One\nTwo\nThree' });
  expect(input().style.height).toBe('118px');
  contentHeight = 500;
  await render({ value: 'A much longer note' });
  expect(input().style.height).toBe('240px');
  expect(input().style.maxHeight).toBe('240px');
  expect(input().style.overflowY).toBe('auto');
  contentHeight = 20;
  await render({ value: '' });
  expect(input().style.height).toBe('44px');
  expect(input().style.overflowY).toBe('hidden');
});

test("viewport changes apply the 40 percent cap and keep a usable minimum", async () => {
  contentHeight = 500;
  await render({ value: 'Long note' });
  viewport.height = 400;
  await act(async () => viewport.dispatchEvent(new window.Event('resize')));
  expect(input().style.height).toBe('160px');
  expect(input().style.maxHeight).toBe('160px');
  viewport.height = 80;
  await act(async () => window.dispatchEvent(new window.Event('resize')));
  expect(input().style.height).toBe('44px');
});

test("width changes remeasure wrapping and all resize listeners disconnect on unmount", async () => {
  const removeWindow = jest.spyOn(window, 'removeEventListener');
  const removeViewport = jest.spyOn(viewport, 'removeEventListener');
  await render({ value: 'A note that wraps as the composer becomes narrower' });
  const composer = container.querySelector('[data-self-notes-composer]');
  contentHeight = 130;
  await act(async () => resize([{ target: composer, contentRect: { width: 220 } }]));
  expect(input().style.height).toBe('132px');
  contentHeight = 42;
  await act(async () => resize([{ target: composer, contentRect: { width: 420 } }]));
  expect(input().style.height).toBe('44px');
  await act(async () => root.render(null));
  expect(disconnect).toHaveBeenCalledTimes(1);
  expect(removeWindow).toHaveBeenCalledWith('resize', expect.any(Function));
  expect(removeViewport).toHaveBeenCalledWith('resize', expect.any(Function));
});

test.each([{ value: ' \n ' }, { value: 'A note', disabled: true }, { value: 'A note', sending: true }])('blank, disabled or sending state blocks sending: %j', async state => {
  await render(state);
  expect(sendButton().disabled).toBe(true);
  expect(input().disabled).toBe(Boolean(state.disabled));
  await clickSend();
  expect(send).not.toHaveBeenCalled();
});

test("send invokes the parent once and prevents repeated presses while its promise is pending", async () => {
  let resolve;
  send.mockImplementation(() => new Promise(done => { resolve = done; }));
  await render({ value: 'First\nSecond' });
  await act(async () => { Simulate.click(sendButton()); Simulate.click(sendButton()); });
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith();
  expect(sendButton().disabled).toBe(true);
  expect(sendButton().getAttribute('aria-busy')).toBe('true');
  expect(input().value).toBe('First\nSecond');
  await act(async () => resolve());
  expect(sendButton().disabled).toBe(false);
  await render({ value: '' });
  expect(sendButton().disabled).toBe(true);
  expect(change).not.toHaveBeenCalled();
});

test.each(['throw', 'reject'])('a failed parent send releases the press lock without clearing the draft: %s', async failure => {
  send.mockImplementation(() => {
    if (failure === 'throw') throw new Error('Synthetic failure');
    return Promise.reject(new Error('Synthetic failure'));
  });
  await render({ value: 'Keep the draft' });
  await clickSend();
  expect(input().value).toBe('Keep the draft');
  expect(sendButton().disabled).toBe(false);
  await clickSend();
  expect(send).toHaveBeenCalledTimes(2);
});

test("settling an in-flight send after unmount does not retain listeners or recreate the composer", async () => {
  let resolve;
  send.mockImplementation(() => new Promise(done => { resolve = done; }));
  await render({ value: 'A note' });
  await clickSend();
  await act(async () => root.render(null));
  await act(async () => resolve());
  expect(container.children).toHaveLength(0);
  expect(disconnect).toHaveBeenCalledTimes(1);
});
