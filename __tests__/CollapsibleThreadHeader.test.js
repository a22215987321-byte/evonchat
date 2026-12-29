import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import CollapsibleThreadHeader from '../components/CollapsibleThreadHeader';

let dom, root, host;

beforeEach(() => {
  jest.useFakeTimers();
  dom = new JSDOM('<!doctype html><html><body><div id="root"></div><button id="outside">Outside</button></body></html>', {
    url: 'http://localhost/', pretendToBeVisual: true,
  });
  global.window = dom.window;
  global.document = dom.window.document;
  global.HTMLElement = dom.window.HTMLElement;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById('root');
  root = createRoot(host);
});

afterEach(async () => {
  if (root) await act(async () => root.unmount());
  dom.window.close();
  jest.clearAllTimers();
  jest.restoreAllMocks();
  jest.useRealTimers();
  delete global.window;
  delete global.document;
  delete global.HTMLElement;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function headerProps(overrides = {}) {
  return {
    conversationKey: 'hall',
    avatar: <span data-test-avatar>Avatar</span>,
    label: '公共大廳',
    children: <><span>Everyone can read this conversation.</span><a href="#profile">View profile</a><button type="button">Conversation settings</button></>,
    ...overrides,
  };
}
async function renderHeader(overrides) {
  await act(async () => root.render(<CollapsibleThreadHeader {...headerProps(overrides)} />));
}
const headers = () => [...host.querySelectorAll('[data-collapsible-header="true"]')];
const header = () => headers()[0];
const avatar = (element = header()) => element.querySelector('button[aria-label="顯示對話資訊"]');
const details = (element = header()) => element.querySelector('[data-header-details]');
const expanded = (element = header()) => element.dataset.expanded === 'true';
async function advance(milliseconds) { await act(async () => jest.advanceTimersByTime(milliseconds)); }
async function pointerEnter(element = avatar(), pointerType = 'mouse') {
  await act(async () => Simulate.pointerEnter(element, { pointerType }));
}

test('initial details remain visible for 9999 ms and collapse exactly at 10000 ms', async () => {
  await renderHeader();
  expect(headers()).toHaveLength(1);
  expect(expanded()).toBe(true);
  expect(avatar().getAttribute('aria-expanded')).toBe('true');
  expect(details().getAttribute('aria-hidden')).toBe('false');
  expect(details().hasAttribute('inert')).toBe(false);
  await advance(9999);
  expect(expanded()).toBe(true);
  await advance(1);
  expect(expanded()).toBe(false);
  expect(avatar().getAttribute('aria-expanded')).toBe('false');
  expect(avatar().disabled).toBe(false);
  expect(details().getAttribute('aria-hidden')).toBe('true');
  // JSDOM does not enforce inert's browser focus behavior; assert the actual
  // accessibility contract instead of claiming a simulated Tab tested it.
  expect(details().hasAttribute('inert')).toBe(true);
});

test('mouse entry reopens for another ten seconds and pointer movement does not prolong it', async () => {
  await renderHeader();
  await advance(10000);
  await pointerEnter();
  expect(expanded()).toBe(true);
  expect(details().hasAttribute('inert')).toBe(false);
  await advance(5000);
  await act(async () => Simulate.pointerMove(avatar(), { pointerType: 'mouse', clientX: 12, clientY: 10 }));
  await advance(4999);
  expect(expanded()).toBe(true);
  await advance(1);
  expect(expanded()).toBe(false);
});

test('touch pointer entry alone cannot act as a mouse hover', async () => {
  await renderHeader();
  await advance(10000);
  await pointerEnter(avatar(), 'touch');
  expect(expanded()).toBe(false);
});

test('a collapsed avatar click only reveals details and the next click retains its original action', async () => {
  const originalAction = jest.fn();
  await renderHeader({ onAvatarClick: originalAction });
  await advance(10000);
  await act(async () => Simulate.click(avatar()));
  expect(expanded()).toBe(true);
  expect(originalAction).not.toHaveBeenCalled();
  await act(async () => Simulate.click(avatar()));
  expect(originalAction).toHaveBeenCalledTimes(1);
});

test('touch pointerdown followed by focus and click still consumes the first collapsed tap', async () => {
  const originalAction = jest.fn();
  await renderHeader({ onAvatarClick: originalAction });
  await advance(10000);
  const button = avatar();
  await act(async () => Simulate.pointerDown(button, { pointerType: 'touch', button: 0 }));
  await act(async () => button.focus());
  await act(async () => Simulate.pointerUp(button, { pointerType: 'touch', button: 0 }));
  await act(async () => Simulate.click(button));
  expect(expanded()).toBe(true);
  expect(originalAction).not.toHaveBeenCalled();
});

test('an already expanded avatar preserves its original click action', async () => {
  const originalAction = jest.fn();
  await renderHeader({ onAvatarClick: originalAction });
  await act(async () => Simulate.click(avatar()));
  expect(originalAction).toHaveBeenCalledTimes(1);
});

test('keyboard focus reveals details, focused controls postpone collapse, and leaving restarts ten seconds', async () => {
  await renderHeader();
  await advance(10000);
  await act(async () => avatar().focus());
  expect(document.activeElement).toBe(avatar());
  expect(expanded()).toBe(true);
  const link = details().querySelector('a');
  const control = details().querySelector('button');
  // Real focus transitions model the target of Tab navigation without
  // pretending JSDOM implements the browser's default Tab key action.
  await act(async () => link.focus());
  expect(document.activeElement).toBe(link);
  await advance(20000);
  expect(expanded()).toBe(true);
  expect(details().hasAttribute('inert')).toBe(false);
  await act(async () => control.focus());
  await advance(20000);
  expect(expanded()).toBe(true);
  await act(async () => document.getElementById('outside').focus());
  await advance(9999);
  expect(expanded()).toBe(true);
  await advance(1);
  expect(expanded()).toBe(false);
});

test.each([9000, 10000])('changing conversation resets the complete ten-second window after %i ms', async elapsed => {
  await renderHeader({ conversationKey: 'private:alice' });
  await advance(elapsed);
  await renderHeader({ conversationKey: 'private:bob', label: 'Bob' });
  expect(expanded()).toBe(true);
  expect(avatar().getAttribute('aria-expanded')).toBe('true');
  await advance(9999);
  expect(expanded()).toBe(true);
  await advance(1);
  expect(expanded()).toBe(false);
});

test('an unrelated rerender does not restart the conversation timer', async () => {
  await renderHeader({ label: 'Original label' });
  await advance(5000);
  await renderHeader({ label: 'Updated label' });
  await advance(4999);
  expect(expanded()).toBe(true);
  await advance(1);
  expect(expanded()).toBe(false);
});

test('unmount clears its pending timer and later clock advances cause no updates', async () => {
  const schedule = jest.spyOn(global, 'setTimeout');
  const cancel = jest.spyOn(global, 'clearTimeout');
  await renderHeader();
  const ownTimers = schedule.mock.calls.flatMap((args, index) => args[1] === 10000 ? [schedule.mock.results[index].value] : []);
  expect(ownTimers).toHaveLength(1);
  await act(async () => root.unmount());
  root = null;
  // JSDOM/React can own unrelated queued work. Check this component's exact
  // handle rather than incorrectly requiring the entire environment be empty.
  expect(cancel).toHaveBeenCalledWith(ownTimers[0]);
  await advance(30000);
  expect(host.childElementCount).toBe(0);
});

test.each([2, 4])('%i simultaneous conversation headers keep their timers independent', async count => {
  await act(async () => root.render(<>{Array.from({ length: count }, (_, index) => (
    <CollapsibleThreadHeader key={index} {...headerProps({ conversationKey: `private:${index}`, label: `Person ${index}`, inline: index % 2 === 1 })} />
  ))}</>));
  expect(headers()).toHaveLength(count);
  expect(headers().every(expanded)).toBe(true);
  await advance(5000);
  await pointerEnter(avatar(headers()[0]));
  await advance(5000);
  expect(headers().map(expanded)).toEqual([true, ...Array(count - 1).fill(false)]);
  await advance(5000);
  expect(headers().every(element => !expanded(element))).toBe(true);
  await pointerEnter(avatar(headers()[count - 1]));
  expect(headers().map(expanded)).toEqual([...Array(count - 1).fill(false), true]);
  await advance(10000);
  expect(headers().every(element => !expanded(element))).toBe(true);
});
