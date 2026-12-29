import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import CalendarDayPopover from '../components/CalendarDayPopover';
import { createSchedule, newScheduleDraft } from '../lib/calendarSchedule';

let dom, root, host, anchor, calendar;
const DATE = '2026-10-16';
const records = [
  { id: 'task', ...createSchedule({ ...newScheduleDraft(DATE), title: 'Read together', time: '10:15', durationMinutes: 45, timeZone: 'UTC' }, { uid: 'tester' }) },
  { id: 'leave', ...createSchedule({ ...newScheduleDraft(DATE), title: 'Annual leave', type: 'leave', allDay: true, timeZone: 'UTC' }, { uid: 'tester' }) },
];

beforeEach(() => {
  dom = new JSDOM('<div id="calendar"><button id="date">16</button></div><button id="outside">Outside</button><div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 375; window.innerHeight = 800;
  host = document.getElementById('root'); root = createRoot(host);
  anchor = document.getElementById('date'); calendar = document.getElementById('calendar');
  anchor.getBoundingClientRect = () => ({ left: 100, right: 140, top: 150, bottom: 196, width: 40, height: 46 });
  calendar.getBoundingClientRect = () => ({ left: 20, right: 355, top: 0, bottom: 800, width: 335, height: 800 });
  anchor.scrollIntoView = jest.fn(); anchor.focus();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks(); dom.window.close();
  delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
});

async function render({ onDismiss = jest.fn(), keyboard = false } = {}) {
  function Harness() {
    const [open, setOpen] = useState(true);
    return open ? <CalendarDayPopover id="day-sheet" date={DATE} anchor={anchor} calendar={calendar} items={records} keyboard={keyboard}
      onDismiss={() => { onDismiss(); setOpen(false); }} /> : null;
  }
  await act(async () => root.render(<Harness />));
  return onDismiss;
}
const sheet = () => document.querySelector('[data-calendar-day-sheet]');
const backdrop = () => document.querySelector('[data-calendar-sheet-backdrop]');
const list = () => document.querySelector('[data-calendar-day-items]');
const closeButton = () => document.querySelector('button[aria-label="關閉日期排程"]');
async function dispatch(target, event) { await act(async () => target.dispatchEvent(event)); return event; }
function touch(type, y) {
  const event = new window.Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: [{ clientY: y }] }); return event;
}
function mockListGeometry({ top = 0, height = 250, content = 900 } = {}) {
  const node = list();
  Object.defineProperties(node, { clientHeight: { configurable: true, value: height }, scrollHeight: { configurable: true, value: content } });
  node.scrollTop = top; return node;
}

test.each([320, 375, 767, 1024, 1440])('at %ipx the day opens a centered content-sized dialog with both item types', async width => {
  window.innerWidth = width;
  await render();
  expect(sheet().getAttribute('role')).toBe('dialog');
  expect(sheet().getAttribute('aria-modal')).toBe('true');
  expect(sheet().getAttribute('aria-label')).toBe(`${DATE} 排程`);
  expect(sheet().style.height).toBe('');
  expect(sheet().style.maxHeight).toBe('560px');
  expect(sheet().style.width).toBe(`${Math.min(480, width - 32)}px`);
  expect(sheet().hasAttribute('data-calendar-day-dialog')).toBe(true);
  expect(backdrop().style.width).toBe(`${width}px`);
  expect(backdrop().style.height).toBe('800px');
  expect(document.body.contains(sheet())).toBe(true);
  expect(host.contains(sheet())).toBe(false);
  expect(sheet().textContent).toContain('Read together');
  expect(sheet().textContent).toContain('10:15–11:00');
  expect(sheet().textContent).toContain('45 分鐘');
  expect(sheet().textContent).toContain('Annual leave');
  expect(sheet().textContent).toContain('全天');
  expect(sheet().querySelectorAll('[data-day-schedule-id]')).toHaveLength(2);
  expect(sheet().querySelector('form,input,select,textarea')).toBeNull();
  expect(anchor.scrollIntoView).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(closeButton());
});

test.each(['close button', 'backdrop', 'Escape'])('%s closes the dialog and restores date focus once', async reason => {
  const dismissed = await render();
  if (reason === 'close button') await act(async () => closeButton().click());
  if (reason === 'backdrop') await act(async () => backdrop().click());
  if (reason === 'Escape') {
    const event = await dispatch(closeButton(), new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(event.defaultPrevented).toBe(true);
  }
  expect(sheet()).toBeNull(); expect(backdrop()).toBeNull();
  expect(dismissed).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(anchor);
});

test('item clicks and list scroll do not close or write from the read-only sheet', async () => {
  const dismissed = await render();
  const item = sheet().querySelector('[data-day-schedule-id]');
  await dispatch(item, new window.Event('pointerdown', { bubbles: true }));
  await act(async () => item.click());
  await dispatch(list(), new window.Event('scroll', { bubbles: false }));
  expect(sheet()).not.toBeNull(); expect(dismissed).not.toHaveBeenCalled();
});

test('Tab wraps at the modal edges and external focus returns to the close button', async () => {
  await render();
  const first = closeButton(), last = list();
  const backward = await dispatch(first, new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
  expect(backward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(last);
  const forward = await dispatch(last, new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
  expect(forward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(first);
  await act(async () => document.getElementById('outside').focus());
  expect(document.activeElement).toBe(first);
});

test('visualViewport keyboard/address-bar changes resize and reposition the sheet without stealing list focus', async () => {
  const viewport = new window.EventTarget();
  Object.assign(viewport, { width: 375, height: 720, offsetTop: 0, offsetLeft: 0 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  const dismissed = await render();
  expect(sheet().style.height).toBe('');
  expect(parseFloat(sheet().style.maxHeight)).toBeCloseTo(504);
  await act(async () => list().focus());
  Object.assign(viewport, { height: 400, offsetTop: 25 });
  await dispatch(viewport, new window.Event('resize'));
  expect(sheet().style.maxHeight).toBe('280px'); expect(backdrop().style.top).toBe('25px');
  expect(backdrop().style.height).toBe('400px'); expect(document.activeElement).toBe(list());
  Object.assign(viewport, { offsetTop: 30, offsetLeft: 3, width: 369 });
  await dispatch(viewport, new window.Event('scroll'));
  expect(backdrop().style.top).toBe('30px'); expect(backdrop().style.left).toBe('3px');
  expect(backdrop().style.width).toBe('369px'); expect(dismissed).not.toHaveBeenCalled();
});

test('resize across phone and desktop widths keeps the same open dialog centered in its viewport', async () => {
  const dismissed = await render();
  window.innerHeight = 600;
  await dispatch(window, new window.Event('resize'));
  expect(sheet().style.maxHeight).toBe('420px'); expect(dismissed).not.toHaveBeenCalled();
  window.innerWidth = 768;
  await dispatch(window, new window.Event('resize'));
  expect(sheet().style.width).toBe('480px'); expect(dismissed).not.toHaveBeenCalled();
  expect(backdrop().style.width).toBe('768px');
});

test('wheel scrolling stays in the sheet list and cannot chain to the background', async () => {
  await render();
  let event = await dispatch(backdrop(), new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true);
  const node = mockListGeometry({ top: 100 });
  event = await dispatch(node, new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(false);
  node.scrollTop = 650;
  event = await dispatch(node, new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true);
  node.scrollTop = 0;
  event = await dispatch(node, new window.WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true);
});

test('touch scrolling permits list movement but prevents dragging background and pulling past list ends', async () => {
  await render();
  await dispatch(backdrop(), touch('touchstart', 200));
  let event = await dispatch(backdrop(), touch('touchmove', 150));
  expect(event.defaultPrevented).toBe(true);
  const node = mockListGeometry({ top: 100 });
  await dispatch(node, touch('touchstart', 200));
  event = await dispatch(node, touch('touchmove', 150));
  expect(event.defaultPrevented).toBe(false);
  node.scrollTop = 650;
  event = await dispatch(node, touch('touchmove', 100));
  expect(event.defaultPrevented).toBe(true);
  node.scrollTop = 0;
  await dispatch(node, touch('touchstart', 100));
  event = await dispatch(node, touch('touchmove', 150));
  expect(event.defaultPrevented).toBe(true);
});

test('closing cleans document/viewport handlers and leaves the host body lock untouched', async () => {
  const viewport = new window.EventTarget();
  Object.assign(viewport, { width: 375, height: 720, offsetTop: 0, offsetLeft: 0 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  const remove = jest.spyOn(viewport, 'removeEventListener');
  document.body.style.overflow = 'hidden'; document.body.style.position = 'fixed'; document.body.style.top = '-120px';
  const dismissed = await render();
  await act(async () => closeButton().click());
  expect(document.body.style.overflow).toBe('hidden'); expect(document.body.style.position).toBe('fixed');
  expect(document.body.style.top).toBe('-120px');
  expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
  const event = await dispatch(document.body, new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(false);
  await act(async () => document.getElementById('outside').focus());
  expect(document.activeElement).toBe(document.getElementById('outside'));
  await dispatch(window, new window.Event('resize'));
  await dispatch(document, new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(dismissed).toHaveBeenCalledTimes(1);
});

test('desktop uses the centered modal without moving a low calendar date or scrolling the background', async () => {
  window.innerWidth = 1024;
  anchor.getBoundingClientRect = () => ({ left: 900, right: 940, top: 760, bottom: 800, width: 40, height: 40 });
  await render({ keyboard: true });
  const card = document.querySelector('[data-calendar-day-popover]');
  expect(card.getAttribute('role')).toBe('dialog'); expect(card.getAttribute('aria-modal')).toBe('true');
  expect(sheet()).toBe(card); expect(backdrop()).not.toBeNull();
  expect(card.style.top).toBe(''); expect(card.style.width).toBe('480px');
  expect(document.activeElement).toBe(closeButton());
  expect(anchor.scrollIntoView).not.toHaveBeenCalled();
  const event = await dispatch(document.body, new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true);
});

test('keyboard scrolling moves only the content list and never the calendar behind it', async () => {
  window.innerWidth = 1440;
  await render();
  const node = mockListGeometry({ top: 100 });
  let event = await dispatch(closeButton(), new window.KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true); expect(node.scrollTop).toBe(100);
  await act(async () => node.focus());
  event = await dispatch(node, new window.KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true); expect(node.scrollTop).toBe(350);
  event = await dispatch(node, new window.KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(true); expect(node.scrollTop).toBe(0);
});

test('a disconnected anchor dismisses instead of leaving an orphaned modal', async () => {
  anchor.remove();
  const dismissed = await render();
  expect(sheet()).toBeNull(); expect(dismissed).toHaveBeenCalledTimes(1);
});

test('hiding the persistent mobile host also removes its body-portal sheet and event handlers', async () => {
  calendar.setAttribute('data-calendar-mobile-overlay', '');
  const dismissed = await render();
  await act(async () => { calendar.hidden = true; });
  expect(sheet()).toBeNull(); expect(dismissed).toHaveBeenCalledTimes(1);
  const event = await dispatch(document.body, new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  expect(event.defaultPrevented).toBe(false);
});
