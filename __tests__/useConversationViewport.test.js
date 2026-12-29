import React, { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import useConversationViewport from "../lib/useConversationViewport";
import ChatThreadSurface from "../components/ChatThreadSurface";

function Fixture({ enabled = true, conversationKey = "hall" }) {
  const threadRef = useRef(null);
  useConversationViewport(threadRef, enabled, conversationKey);
  return <div className="cr-shell"><section key={conversationKey} ref={threadRef} data-thread>
    <textarea aria-label="筆記" />
    <input aria-label="訊息" />
    <input aria-label="唯讀" readOnly />
    <input aria-label="附件" type="file" />
    <div contentEditable suppressContentEditableWarning tabIndex={0} aria-label="編輯內容">可編輯</div>
    <button type="button">傳送</button>
    <div data-conversation={conversationKey}>合成對話</div>
  </section><input aria-label="其他功能" /></div>;
}

let dom, root, container, viewport, props;
const shell = () => container.querySelector('.cr-shell');
const field = (label = '筆記') => container.querySelector(`[aria-label="${label}"]`);
const expectClear = () => {
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
  expect(shell().style.getPropertyValue('--chat-viewport-height')).toBe('');
  expect(shell().style.getPropertyValue('--chat-viewport-top')).toBe('');
};
async function render(next = {}) {
  props = { ...props, ...next };
  await act(async () => root.render(<Fixture {...props} />));
}
async function focus(label) { await act(async () => field(label).focus()); }
async function changeViewport(next, event = 'resize') {
  Object.assign(viewport, next);
  await act(async () => viewport.dispatchEvent(new window.Event(event)));
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
  dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 390;
  window.innerHeight = 800;
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, get: () => window.innerHeight });
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  window.scrollTo = jest.fn();
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  viewport = new window.EventTarget();
  Object.assign(viewport, { height: 800, width: 390, offsetTop: 0, scale: 1 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  container = document.getElementById('root');
  root = createRoot(container);
  props = {};
});

afterEach(async () => {
  await act(async () => root.unmount());
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(window.HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test('focused conversation follows the visible keyboard height and viewport scroll offset without changing the body', async () => {
  document.body.style.background = 'red';
  const originalBodyStyle = document.body.getAttribute('style');
  await render(); await focus('筆記');
  await changeViewport({ height: 486.5, offsetTop: 36.25 });
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
  expect(shell().style.getPropertyValue('--chat-viewport-height')).toBe('486.5px');
  expect(shell().style.getPropertyValue('--chat-viewport-top')).toBe('36.25px');
  await changeViewport({ height: 450, offsetTop: 64 }, 'scroll');
  expect(shell().style.getPropertyValue('--chat-viewport-height')).toBe('450px');
  expect(shell().style.getPropertyValue('--chat-viewport-top')).toBe('64px');
  expect(document.body.getAttribute('style')).toBe(originalBodyStyle);
});

test('restoring visible height clears the keyboard mode even while the input retains focus', async () => {
  await render(); await focus('訊息');
  await changeViewport({ height: 500, offsetTop: 30 });
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
  await changeViewport({ height: 800, offsetTop: 0 });
  expect(document.activeElement).toBe(field('訊息'));
  expectClear();
});

test('keyboard geometry keeps an already pinned reader at the last message without moving a history reader', async () => {
  await render(); await focus('筆記');
  const scroller = container.querySelector('[data-conversation]');
  let scrollTop = 960;
  const assignments = [];
  const contentHeight = () => shell().hasAttribute('data-chat-keyboard')
    ? Number.parseFloat(shell().style.getPropertyValue('--chat-viewport-height')) - 160 : 640;
  Object.defineProperties(scroller, {
    clientHeight: { configurable: true, get: contentHeight },
    scrollHeight: { configurable: true, get: () => 1600 },
    scrollTop: { configurable: true, get: () => scrollTop, set: value => {
      assignments.push(value);
      scrollTop = Math.max(0, Math.min(value, 1600 - contentHeight()));
    } },
  });
  await changeViewport({ height: 500 });
  expect(assignments).toEqual([1600]);
  expect(scrollTop).toBe(1260);
  await changeViewport({ height: 800 });
  expect(assignments).toEqual([1600, 1600]);
  expect(scrollTop).toBe(960);
  scrollTop = 400;
  assignments.length = 0;
  await changeViewport({ height: 500 });
  await changeViewport({ height: 450 });
  await changeViewport({ height: 800 });
  expect(assignments).toEqual([]);
  expect(scrollTop).toBe(400);
});

test('browser toolbars, an unfocused keyboard-sized viewport and native layout resizing do not activate the fix', async () => {
  await render();
  await changeViewport({ height: 500 });
  expectClear();
  await changeViewport({ height: 710 }); await focus('筆記');
  expectClear();
  window.innerHeight = 500;
  await changeViewport({ height: 500 });
  expectClear();
});

test('blur waits briefly for the closing keyboard but clears even if its last shrunken height never updates', async () => {
  await render(); await focus('筆記'); await changeViewport({ height: 500 });
  await act(async () => field('筆記').blur());
  await act(async () => jest.advanceTimersByTime(249));
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
  await changeViewport({ height: 540, offsetTop: 15 });
  expect(shell().style.getPropertyValue('--chat-viewport-height')).toBe('540px');
  await act(async () => jest.advanceTimersByTime(1));
  expectClear();
  await changeViewport({ height: 500, offsetTop: 30 });
  expectClear();
});

test('keyboard recovery during blur clears immediately and refocusing another editor cancels delayed cleanup', async () => {
  await render(); await focus('筆記'); await changeViewport({ height: 500 });
  await act(async () => field('筆記').blur());
  await changeViewport({ height: 800 });
  expectClear();
  await focus('筆記'); await changeViewport({ height: 500 });
  await focus('訊息');
  await act(async () => jest.advanceTimersByTime(500));
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
  await focus('其他功能');
  expectClear();
});

test('switching conversation or disabling mobile geometry clears state and prevents stale listeners from restoring it', async () => {
  await render(); await focus('筆記'); await changeViewport({ height: 500 });
  await render({ conversationKey: 'private:friend' });
  expectClear();
  await focus('筆記');
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
  await render({ enabled: false });
  expectClear();
  await changeViewport({ height: 470, offsetTop: 25 });
  await act(async () => window.dispatchEvent(new window.Event('resize')));
  expectClear();
});

test('desktop widths and pinch zoom never keep a mobile keyboard override', async () => {
  await render(); await focus('筆記'); await changeViewport({ height: 500, scale: 1.5 });
  expectClear();
  await changeViewport({ scale: 1 });
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
  await changeViewport({ scale: 1.1 });
  expectClear();
  await changeViewport({ scale: 1 });
  window.innerWidth = 1440;
  await act(async () => window.dispatchEvent(new window.Event('resize')));
  expectClear();
});

test('only editable text controls and contenteditable hosts count as keyboard focus', async () => {
  await render(); await changeViewport({ height: 500 });
  await focus('唯讀'); expectClear();
  await focus('附件'); expectClear();
  await focus('編輯內容');
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
});

test('unmount removes geometry, focus listeners, viewport listeners and pending blur cleanup', async () => {
  const removeDocument = jest.spyOn(document, 'removeEventListener');
  const removeWindow = jest.spyOn(window, 'removeEventListener');
  const removeViewport = jest.spyOn(viewport, 'removeEventListener');
  await render(); await focus('筆記'); await changeViewport({ height: 500 });
  const oldShell = shell();
  const oldThread = container.querySelector('[data-thread]');
  const removeThread = jest.spyOn(oldThread, 'removeEventListener');
  await act(async () => field('筆記').blur());
  await act(async () => root.render(null));
  expect(oldShell.hasAttribute('data-chat-keyboard')).toBe(false);
  expect(oldShell.style.getPropertyValue('--chat-viewport-height')).toBe('');
  expect(oldShell.style.getPropertyValue('--chat-viewport-top')).toBe('');
  expect(removeDocument).toHaveBeenCalledWith('focusin', expect.any(Function));
  expect(removeThread).toHaveBeenCalledWith('focusout', expect.any(Function));
  expect(removeWindow).toHaveBeenCalledWith('resize', expect.any(Function));
  expect(removeWindow).toHaveBeenCalledWith('focus', expect.any(Function));
  expect(removeViewport).toHaveBeenCalledWith('resize', expect.any(Function));
  expect(removeViewport).toHaveBeenCalledWith('scroll', expect.any(Function));
  await act(async () => jest.advanceTimersByTime(500));
  expect(oldShell.hasAttribute('data-chat-keyboard')).toBe(false);
});

test.each([
  { mobile: false, appearance: 'coastal-teal', details: false },
  { mobile: true, appearance: 'lesson', details: false },
  { mobile: true, appearance: 'coastal-teal', details: true },
])('ChatThreadSurface keeps non-conversation modes unchanged: %j', async options => {
  await act(async () => root.render(<div className="cr-shell"><ChatThreadSurface {...options} conversationKey="one"><textarea aria-label="筆記" /></ChatThreadSurface></div>));
  await focus('筆記'); await changeViewport({ height: 500 });
  expectClear();
});

test('ChatThreadSurface enables geometry for a visible coastal mobile conversation only', async () => {
  await act(async () => root.render(<div className="cr-shell"><ChatThreadSurface mobile conversationKey="one"><textarea aria-label="筆記" /></ChatThreadSurface></div>));
  await focus('筆記'); await changeViewport({ height: 500 });
  expect(shell().getAttribute('data-chat-keyboard')).toBe('true');
});

test('a browser without visualViewport leaves its native conversation layout unchanged', async () => {
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
  await render(); await focus('筆記');
  await act(async () => window.dispatchEvent(new window.Event('resize')));
  expectClear();
});
