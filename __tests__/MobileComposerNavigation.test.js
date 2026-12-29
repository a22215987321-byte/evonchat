import React, { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import ChatMobileTabBar from '../components/ChatMobileTabBar';

jest.mock('../lib/firebase', () => ({ auth: { currentUser: null } }));
jest.mock('next/router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('next/link', () => function Link({ href, children, ...props }) { return <a href={href} {...props}>{children}</a>; });

function Fixture({ activeTab = 'ai', showComposer = true }) {
  const shellRef = useRef(null);
  return <div className="cr-shell" ref={shellRef}>
    <input aria-label="搜尋好友" />
    <div data-ai-messages="true">合成訊息</div>
    {showComposer && <div className="cr-input-bar">
      <input aria-label="輸入訊息" />
      <textarea aria-label="筆記內容" />
      <input aria-label="附件" type="file" />
      <input aria-label="唯讀" readOnly />
      <input aria-label="停用" disabled />
      <div contentEditable="plaintext-only" tabIndex={0} aria-label="多行編輯" />
      <button type="button">傳送</button>
    </div>}
    <ChatMobileTabBar activeTab={activeTab} glass overlayRootRef={shellRef} />
  </div>;
}

let dom, root, container, viewport;
const bar = () => container.querySelector('.cr-tabbar');
const shell = () => container.querySelector('.cr-shell');
const field = name => container.querySelector(`[aria-label="${name}"]`);
const render = async props => { await act(async () => root.render(<Fixture {...props} />)); };
const focus = async name => { await act(async () => field(name).focus()); };
const resize = async height => { viewport.height = height; await act(async () => viewport.dispatchEvent(new window.Event('resize'))); };
const tick = async () => { await act(async () => jest.advanceTimersByTime(260)); };

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 375; window.innerHeight = 812;
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, get: () => window.innerHeight });
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  viewport = new window.EventTarget();
  Object.assign(viewport, { width: 375, height: 812, offsetTop: 0, scale: 1 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  container = document.getElementById('root'); root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.clearAllTimers(); jest.useRealTimers(); dom.window.close();
  delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
});

test.each(['輸入訊息', '筆記內容', '多行編輯'])('%s hides app navigation immediately before a keyboard resize', async name => {
  await render(); expect(bar().hidden).toBe(false);
  await focus(name);
  expect(bar().hidden).toBe(true);
  expect(bar().dataset.composerActive).toBe('true');
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
  await resize(420);
  expect(bar().hidden).toBe(true);
  expect(shell().style.getPropertyValue('--chat-viewport-height')).toBe('420px');
});

test.each(['搜尋好友', '附件', '唯讀', '停用'])('%s does not hide conversation navigation', async name => {
  await render(); await focus(name); await resize(420);
  expect(bar().hidden).toBe(false);
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
});

test('send-button blur has a short grace then restores navigation and viewport', async () => {
  await render(); await focus('輸入訊息'); await resize(420);
  await act(async () => container.querySelector('.cr-input-bar button').focus());
  expect(bar().hidden).toBe(true);
  await tick();
  expect(bar().hidden).toBe(false);
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
  expect(shell().style.getPropertyValue('--chat-viewport-height')).toBe('');
});

test('switching between chat fields keeps navigation hidden and preserves input', async () => {
  await render(); await focus('輸入訊息'); field('輸入訊息').value = '未送出的文字';
  await focus('筆記內容'); await tick();
  expect(bar().hidden).toBe(true);
  expect(field('輸入訊息').value).toBe('未送出的文字');
});

test('keyboard dismissal restores navigation even if focus remains, and a new tap hides it again', async () => {
  await render(); await focus('輸入訊息'); await resize(420); await resize(812);
  expect(document.activeElement).toBe(field('輸入訊息'));
  expect(bar().hidden).toBe(false);
  await act(async () => field('輸入訊息').dispatchEvent(new window.Event('pointerdown', { bubbles: true })));
  expect(bar().hidden).toBe(true);
});

test('native window resizing also restores navigation without applying double keyboard geometry', async () => {
  await render(); await focus('輸入訊息');
  window.innerHeight = 420; await resize(420);
  expect(bar().hidden).toBe(true);
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
  window.innerHeight = 812; await resize(812);
  expect(bar().hidden).toBe(false);
});

test('desktop inputs keep navigation state and viewport untouched', async () => {
  window.innerWidth = 1440; await render(); await focus('輸入訊息'); await resize(420);
  expect(bar().hidden).toBe(false);
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
});

test('focus and blur work without VisualViewport support', async () => {
  Object.defineProperty(window, 'visualViewport', { value: undefined });
  await render(); await focus('筆記內容'); expect(bar().hidden).toBe(true);
  await act(async () => field('筆記內容').blur()); await tick();
  expect(bar().hidden).toBe(false);
});

test('leaving the conversation restores navigation and clears stale geometry', async () => {
  await render(); await focus('輸入訊息'); await resize(420);
  await render({ activeTab: 'home', showComposer: false });
  expect(bar().hidden).toBe(false);
  expect(shell().hasAttribute('data-chat-keyboard')).toBe(false);
  await resize(812); expect(bar().hidden).toBe(false);
});

test('unmount removes listeners, keyboard attributes and any pending blur timer', async () => {
  await render(); await focus('筆記內容'); await resize(420);
  const schedule = jest.spyOn(window, 'setTimeout');
  const cancel = jest.spyOn(window, 'clearTimeout');
  const oldShell = shell(); await act(async () => field('筆記內容').blur());
  const blurTimers = schedule.mock.calls.flatMap((args, index) => args[1] === 250 ? [schedule.mock.results[index].value] : []);
  expect(blurTimers.length).toBeGreaterThanOrEqual(2);
  await act(async () => root.render(null));
  expect(oldShell.hasAttribute('data-chat-keyboard')).toBe(false);
  for (const timer of blurTimers) expect(cancel).toHaveBeenCalledWith(timer);
  await resize(812);
  schedule.mockRestore(); cancel.mockRestore();
});
