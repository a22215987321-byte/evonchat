import React, { act, useContext, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import CalendarMobileOverlay, { CalendarCloseContext } from '../components/CalendarMobileOverlay';

let dom, root, container, close;
beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body><main id="root"></main></body></html>', { url: 'https://example.test', pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  window.innerHeight = 1000;
  container = document.getElementById('root');
  root = createRoot(container);
  close = jest.fn();
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});
const overlay = () => document.querySelector('[data-calendar-mobile-overlay]');
function GuardRegistration({ guard, onRef }) {
  const beforeClose = useContext(CalendarCloseContext);
  useEffect(() => {
    onRef?.(beforeClose);
    beforeClose.current = guard;
    return () => { if (beforeClose.current === guard) beforeClose.current = null; };
  }, [beforeClose, guard, onRef]);
  return null;
}
async function render(open = true, onClose = close, unifiedHeader = false, guard = null) {
  await act(async () => root.render(<CalendarMobileOverlay open={open} onClose={onClose} unifiedHeader={unifiedHeader}><GuardRegistration guard={guard} /><input aria-label="draft" defaultValue="Keep my draft" /><div data-calendar-test-content style={{ height: 2000 }}>Calendar content</div></CalendarMobileOverlay>));
}
async function escape(event) {
  await act(async () => document.dispatchEvent(event || new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
}
async function finishExit() {
  // A drag dismissal may animate before notifying its owner.
  await act(async () => new Promise(resolve => setTimeout(resolve, 270)));
}

test('closed calendar preserves existing document styles and keeps its draft off screen', async () => {
  document.body.style.overflow = 'clip';
  await render(false);
  expect(overlay().hidden).toBe(true);
  expect(overlay().hasAttribute('inert')).toBe(true);
  expect(overlay().getAttribute('aria-hidden')).toBe('true');
  expect(document.body.style.overflow).toBe('clip');
  expect(document.body.style.position).toBe('');
  await escape();
  expect(close).not.toHaveBeenCalled();
});

test('open calendar portals outside the shell and keeps header outside its scroll container', async () => {
  await render();
  expect(overlay().parentElement).toBe(document.body);
  expect(container.contains(overlay())).toBe(false);
  expect(overlay().hidden).toBe(false);
  expect(overlay().hasAttribute('inert')).toBe(false);
  expect(overlay().getAttribute('aria-modal')).toBe('true');
  expect(overlay().dataset.disableDrawerSwipe).toBe('true');
  expect(overlay().querySelector('[data-calendar-scroll]').style.overflowY).toBe('auto');
  expect(overlay().querySelector('[data-calendar-scroll]').contains(overlay().querySelector('header'))).toBe(false);
  expect(document.body.style.position).toBe('fixed');
  expect(document.documentElement.style.overflow).toBe('hidden');
});

test('close restores original inline properties, priority and scroll position without discarding the draft', async () => {
  document.body.style.setProperty('position', 'relative', 'important');
  document.body.style.top = '8px';
  document.body.style.overflow = 'clip';
  document.documentElement.style.overflow = 'auto';
  window.scrollX = 4;
  window.scrollY = 180;
  window.scrollTo = jest.fn();
  await render();
  expect(document.body.style.top).toBe('-180px');
  expect(document.body.style.left).toBe('-4px');
  overlay().querySelector('input').value = 'Edited draft';
  window.scrollX = 0;
  window.scrollY = 0;
  await render(false);
  expect(document.body.style.position).toBe('relative');
  expect(document.body.style.getPropertyPriority('position')).toBe('important');
  expect(document.body.style.top).toBe('8px');
  expect(document.body.style.overflow).toBe('clip');
  expect(document.documentElement.style.overflow).toBe('auto');
  expect(window.scrollTo).toHaveBeenCalledWith(4, 180);
  await render();
  expect(overlay().querySelector('input').value).toBe('Edited draft');
});

test('rerender does not cycle the body lock and Escape uses the latest close callback', async () => {
  window.scrollY = 90;
  await render();
  window.scrollY = 0;
  const latestClose = jest.fn();
  await render(true, latestClose);
  expect(document.body.style.top).toBe('-90px');
  await escape();
  expect(close).not.toHaveBeenCalled();
  expect(latestClose).toHaveBeenCalledTimes(1);
  window.scrollY = 90;
});

test('date sheet and already-handled Escape never dismiss the underlying calendar', async () => {
  await render();
  const sheet = document.createElement('div');
  sheet.setAttribute('data-calendar-day-sheet', '');
  document.body.append(sheet);
  await escape();
  expect(close).not.toHaveBeenCalled();
  sheet.remove();
  const handled = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  handled.preventDefault();
  await escape(handled);
  expect(close).not.toHaveBeenCalled();
  await escape();
  expect(close).toHaveBeenCalledTimes(1);
});

test('visual viewport resize and pan retain a bounded fixed frame for the keyboard', async () => {
  const viewport = new window.EventTarget();
  viewport.height = 720;
  viewport.offsetTop = 0;
  window.visualViewport = viewport;
  await render();
  expect(overlay().style.getPropertyValue('--calendar-viewport-height')).toBe('720px');
  viewport.height = 390;
  viewport.offsetTop = 35;
  await act(async () => viewport.dispatchEvent(new window.Event('resize')));
  expect(overlay().style.getPropertyValue('--calendar-viewport-height')).toBe('390px');
  expect(overlay().style.getPropertyValue('--calendar-viewport-top')).toBe('35px');
  viewport.offsetTop = 60;
  await act(async () => viewport.dispatchEvent(new window.Event('scroll')));
  expect(overlay().style.getPropertyValue('--calendar-viewport-top')).toBe('60px');
  await render(false);
  viewport.height = 250;
  await act(async () => viewport.dispatchEvent(new window.Event('resize')));
  expect(overlay().style.getPropertyValue('--calendar-viewport-height')).toBe('390px');
});

test('explicit close button calls the owner and unmount releases document locks', async () => {
  await render();
  await act(async () => Simulate.click(overlay().querySelector('[aria-label="關閉排程"]')));
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => root.render(null));
  expect(overlay()).toBeNull();
  expect(document.body.style.position).toBe('');
  expect(document.body.style.overflow).toBe('');
  expect(document.documentElement.style.overflow).toBe('');
  await escape();
  expect(close).toHaveBeenCalledTimes(1);
});

test('dialog focuses close, traps both tab directions and restores the opening control', async () => {
  const trigger = document.createElement('button');
  trigger.textContent = 'Open calendar';
  document.body.prepend(trigger);
  trigger.focus();
  await render();
  const first = overlay().querySelector('button');
  const last = overlay().querySelector('input');
  expect(document.activeElement).toBe(first);
  await act(async () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })));
  expect(document.activeElement).toBe(last);
  await act(async () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })));
  expect(document.activeElement).toBe(first);
  await render(false);
  expect(document.activeElement).toBe(trigger);
});

test('host focus trap yields to an open date sheet', async () => {
  await render();
  const sheet = document.createElement('section');
  sheet.setAttribute('data-calendar-day-sheet', '');
  const sheetButton = document.createElement('button');
  sheetButton.textContent = 'Close day';
  sheet.append(sheetButton);
  document.body.append(sheet);
  sheetButton.focus();
  const event = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
  await act(async () => document.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(false);
  expect(document.activeElement).toBe(sheetButton);
  sheet.remove();
});

const sheet = () => document.querySelector('[data-calendar-mobile-sheet]');
const handle = () => document.querySelector('[data-calendar-mobile-drag-handle]');
const scrollContent = () => document.querySelector('[data-calendar-scroll]');
async function touch(target, type, x, y, count = 1) {
  const point = { clientX: x, clientY: y, identifier: 7 };
  const event = new window.Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: type === 'touchend' || type === 'touchcancel' ? [] : Array.from({ length: count }, (_, index) => ({ ...point, identifier: index + 7 })) });
  Object.defineProperty(event, 'changedTouches', { value: [point] });
  await act(async () => target.dispatchEvent(event));
  return event;
}
async function swipe(target, distance, xDistance = 0) {
  await touch(target, 'touchstart', 100, 300);
  const move = await touch(target, 'touchmove', 100 + xDistance, 300 + distance);
  await touch(target, 'touchend', 100 + xDistance, 300 + distance);
  return move;
}

test('mobile sheet starts compact and unified header only adds a keyboard-operable grip', async () => {
  await render(true, close, true);
  expect(sheet().dataset.sheetState).toBe('compact');
  expect(overlay().querySelector('[data-calendar-mobile-header]')).toBeNull();
  expect(overlay().querySelector('[aria-label="關閉排程"]')).toBeNull();
  expect(handle().getAttribute('aria-label')).toBe('展開排程');
  expect(handle().getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(handle());
  await act(async () => Simulate.click(handle()));
  expect(sheet().dataset.sheetState).toBe('full');
  expect(handle().getAttribute('aria-expanded')).toBe('true');
  expect(handle().getAttribute('aria-label')).toBe('縮小排程');
  await act(async () => Simulate.click(handle()));
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('backdrop closes but taps inside the sheet do not', async () => {
  await render(true, close, true);
  await act(async () => Simulate.click(sheet()));
  expect(close).not.toHaveBeenCalled();
  await act(async () => Simulate.click(document.querySelector('[data-calendar-mobile-backdrop]')));
  expect(close).toHaveBeenCalledTimes(1);
});

test('upward handle swipe expands, downward deliberate swipe closes and reopening resets to compact', async () => {
  await render(true, close, true);
  const upward = await swipe(handle(), -101);
  expect(upward.defaultPrevented).toBe(true);
  expect(sheet().dataset.sheetState).toBe('full');
  expect(close).not.toHaveBeenCalled();
  await swipe(handle(), 501);
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
  await render(false, close, true);
  await render(true, close, true);
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('ordinary list scrolling below the top never dismisses or expands the calendar', async () => {
  await render(true, close, true);
  scrollContent().scrollTop = 150;
  const content = document.querySelector('[data-calendar-test-content]');
  const downward = await swipe(content, 600);
  const upward = await swipe(content, -160);
  expect(downward.defaultPrevented).toBe(false);
  expect(upward.defaultPrevented).toBe(false);
  expect(close).not.toHaveBeenCalled();
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('blank content at the top can expand or deliberately dismiss, but short and sideways movements are ignored', async () => {
  await render(true, close, true);
  const content = document.querySelector('[data-calendar-test-content]');
  await swipe(content, 25);
  await swipe(content, 120, 140);
  expect(close).not.toHaveBeenCalled();
  expect(sheet().dataset.sheetState).toBe('compact');
  await swipe(content, -101);
  expect(sheet().dataset.sheetState).toBe('full');
  const ordinaryUp = await swipe(content, -100);
  expect(ordinaryUp.defaultPrevented).toBe(false);
  await swipe(content, 501);
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
});

test('forms, date buttons and nested scrolling regions do not start sheet gestures', async () => {
  await render(true, close, true);
  const input = overlay().querySelector('input');
  const button = document.createElement('button');
  button.textContent = '17';
  const nested = document.createElement('div');
  nested.style.overflowY = 'auto';
  const nestedText = document.createElement('span');
  nested.append(nestedText);
  scrollContent().append(button, nested);
  for (const target of [input, button, nestedText]) {
    const event = await swipe(target, 600);
    expect(event.defaultPrevented).toBe(false);
  }
  expect(close).not.toHaveBeenCalled();
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('nested month menu owns Escape, tab and scrolling without closing the host', async () => {
  await render(true, close, true);
  const menu = document.createElement('div');
  menu.setAttribute('data-calendar-month-menu', '');
  scrollContent().append(menu);
  await escape();
  const tab = new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
  await act(async () => document.dispatchEvent(tab));
  expect(tab.defaultPrevented).toBe(false);
  const move = await swipe(menu, 600);
  expect(move.defaultPrevented).toBe(false);
  await act(async () => Simulate.click(document.querySelector('[data-calendar-mobile-backdrop]')));
  expect(close).not.toHaveBeenCalled();
  menu.remove();
  await escape();
  expect(close).toHaveBeenCalledTimes(1);
});

test('cancelled or multitouch gestures never commit and real scrolling remains available', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 180);
  await touch(handle(), 'touchcancel', 100, 180);
  await touch(handle(), 'touchend', 100, 180);
  expect(sheet().dataset.sheetState).toBe('compact');
  await touch(handle(), 'touchstart', 100, 300, 2);
  await touch(handle(), 'touchmove', 100, 560);
  await touch(handle(), 'touchend', 100, 560);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test('gesture listeners are removed while closed and the header remains usable after reopening', async () => {
  await render(true, close, true);
  await render(false, close, true);
  const move = await swipe(handle(), 260);
  expect(move.defaultPrevented).toBe(false);
  expect(close).not.toHaveBeenCalled();
  await render(true, close, true);
  await swipe(handle(), 260);
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
});

test('viewport horizontal offsets and width are bounded along with the visible height', async () => {
  const viewport = new window.EventTarget();
  Object.assign(viewport, { height: 620, width: 360, offsetLeft: 12, offsetTop: 20 });
  window.visualViewport = viewport;
  await render(true, close, true);
  expect(overlay().style.getPropertyValue('--calendar-viewport-width')).toBe('360px');
  expect(overlay().style.getPropertyValue('--calendar-viewport-left')).toBe('12px');
  expect(overlay().style.getPropertyValue('--calendar-viewport-height')).toBe('620px');
});

test('the single CalendarMemo header can drag without making its buttons draggable', async () => {
  await render(true, close, true);
  const header = document.createElement('header');
  header.setAttribute('data-calendar-sheet-handle', '');
  const monthButton = document.createElement('button');
  monthButton.textContent = '2026 年 10 月';
  header.append(monthButton);
  scrollContent().prepend(header);
  await swipe(monthButton, 600);
  expect(close).not.toHaveBeenCalled();
  await swipe(header, -101);
  expect(sheet().dataset.sheetState).toBe('full');
});

test('a synthetic post-swipe click is suppressed while a new real tap still works', async () => {
  await render(true, close, true);
  await swipe(handle(), -101);
  expect(sheet().dataset.sheetState).toBe('full');
  const ghost = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => handle().dispatchEvent(ghost));
  expect(ghost.defaultPrevented).toBe(true);
  expect(sheet().dataset.sheetState).toBe('full');
  await touch(handle(), 'touchstart', 100, 200);
  await touch(handle(), 'touchend', 100, 200);
  const real = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => handle().dispatchEvent(real));
  expect(real.defaultPrevented).toBe(false);
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('mouse header drag expands but touch pointer events do not duplicate native touch handling', async () => {
  await render(true, close, true);
  const pointer = async (type, y, pointerType = 'mouse') => {
    const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 100, clientY: y });
    Object.defineProperty(event, 'pointerId', { value: 3 });
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    await act(async () => handle().dispatchEvent(event));
  };
  await pointer('pointerdown', 300, 'touch');
  await pointer('pointermove', 190, 'touch');
  await pointer('pointerup', 190, 'touch');
  expect(sheet().dataset.sheetState).toBe('compact');
  await pointer('pointerdown', 300);
  await pointer('pointermove', 190);
  await pointer('pointerup', 190);
  expect(sheet().dataset.sheetState).toBe('full');
  expect(close).not.toHaveBeenCalled();
});

function expectNoDrag() {
  expect(sheet().getAttribute('data-sheet-dragging')).not.toBe('true');
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('');
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('');
  expect(overlay().style.getPropertyValue('--calendar-backdrop-opacity')).toBe('');
}

async function pointer(type, y, target = handle(), pointerType = 'mouse') {
  const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 100, clientY: y });
  Object.defineProperty(event, 'pointerId', { value: 3 });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  await act(async () => target.dispatchEvent(event));
  return event;
}

test('compact sheet follows the finger before release and fades its backdrop while moving down', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 420);
  expect(sheet().getAttribute('data-sheet-dragging')).toBe('true');
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('120px');
  const firstOpacity = Number(overlay().style.getPropertyValue('--calendar-backdrop-opacity'));
  expect(overlay().style.getPropertyValue('--calendar-backdrop-opacity')).not.toBe('');
  await touch(handle(), 'touchmove', 100, 480);
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('180px');
  expect(Number(overlay().style.getPropertyValue('--calendar-backdrop-opacity'))).toBeLessThan(firstOpacity);
  expect(close).not.toHaveBeenCalled();
  await touch(handle(), 'touchend', 100, 480);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('compact');
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test('compact upward drag grows its height continuously and clamps at the viewport', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 400);
  await touch(handle(), 'touchmove', 100, 320);
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('880px');
  expect(sheet().dataset.sheetState).toBe('compact');
  await touch(handle(), 'touchmove', 100, 140);
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('1000px');
  await touch(handle(), 'touchend', 100, 140);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('full');
  expect(close).not.toHaveBeenCalled();
});

test('compact dismissal uses 30 percent of the sheet height, not velocity or a fixed pixel distance', async () => {
  await render(true, close, true);
  await swipe(handle(), 240);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  expectNoDrag();
  await swipe(handle(), 241);
  expect(sheet().getAttribute('data-sheet-closing')).toBe('true');
  expect(close).not.toHaveBeenCalled();
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
});

test('full-screen dismissal requires more than 50 percent of the full height', async () => {
  await render(true, close, true);
  await act(async () => Simulate.click(handle()));
  await swipe(handle(), 500);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  expect(sheet().dataset.sheetState).toBe('full');
  expectNoDrag();
  await swipe(handle(), 501);
  expect(close).not.toHaveBeenCalled();
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
});

test('upward drag below the expansion midpoint returns to 80 percent on release', async () => {
  await render(true, close, true);
  await swipe(handle(), -99);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('compact');
  await swipe(handle(), -101);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('full');
});

test('crossing a close threshold then dragging back uses the final distance only', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('320px');
  expect(close).not.toHaveBeenCalled();
  await touch(handle(), 'touchmove', 100, 360);
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('60px');
  await touch(handle(), 'touchend', 100, 360);
  expectNoDrag();
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('a direction reversal can grow the compact sheet instead of retaining downward translation', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 450);
  await touch(handle(), 'touchmove', 100, 160);
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('0px');
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('940px');
  await touch(handle(), 'touchend', 100, 160);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('full');
  expect(close).not.toHaveBeenCalled();
});

test('touch cancellation clears translation, height and backdrop without committing', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  await touch(handle(), 'touchcancel', 100, 620);
  expectNoDrag();
  await touch(handle(), 'touchend', 100, 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('adding another touch during an active gesture safely abandons it', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  await touch(handle(), 'touchmove', 100, 620, 2);
  expectNoDrag();
  await touch(handle(), 'touchend', 100, 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test.each(['pointercancel', 'lostpointercapture'])('%s abandons mouse drag and does not dismiss the calendar', async eventName => {
  await render(true, close, true);
  await pointer('pointerdown', 300);
  await pointer('pointermove', 620);
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('320px');
  await pointer(eventName, 620);
  expectNoDrag();
  await pointer('pointerup', 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test.each(['resize', 'blur'])('%s cancels an in-flight drag and clears its temporary styles', async eventName => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  await act(async () => window.dispatchEvent(new window.Event(eventName)));
  expectNoDrag();
  await touch(handle(), 'touchend', 100, 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test('a hidden document cancels an in-flight drag without committing it on return', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  await act(async () => document.dispatchEvent(new window.Event('visibilitychange')));
  expectNoDrag();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  await act(async () => document.dispatchEvent(new window.Event('visibilitychange')));
  await touch(handle(), 'touchend', 100, 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test('visual viewport resizing cancels drag and recomputes later close thresholds', async () => {
  const viewport = new window.EventTarget();
  Object.assign(viewport, { height: 1000, width: 375, offsetTop: 0, offsetLeft: 0 });
  window.visualViewport = viewport;
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  viewport.height = 600;
  await act(async () => viewport.dispatchEvent(new window.Event('resize')));
  expectNoDrag();
  await touch(handle(), 'touchend', 100, 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  await swipe(handle(), 144);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  await swipe(handle(), 145);
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
});

test('closing and reopening during an active drag leaves no stale transform or callback', async () => {
  await render(true, close, true);
  await touch(handle(), 'touchstart', 100, 300);
  await touch(handle(), 'touchmove', 100, 620);
  await render(false, close, true);
  expectNoDrag();
  await render(true, close, true);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('compact');
  await touch(handle(), 'touchend', 100, 620);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
});

test('closing and reopening before a drag exit timer finishes cancels its old callback', async () => {
  await render(true, close, true);
  await swipe(handle(), 300);
  await render(false, close, true);
  await render(true, close, true);
  await finishExit();
  expect(close).not.toHaveBeenCalled();
  expectNoDrag();
  expect(sheet().getAttribute('data-sheet-closing')).not.toBe('true');
  expect(sheet().dataset.sheetState).toBe('compact');
});

test('drag exit transition completes once even if its fallback timer also expires', async () => {
  await render(true, close, true);
  await swipe(handle(), 300);
  const event = new window.Event('transitionend', { bubbles: true });
  Object.defineProperty(event, 'propertyName', { value: 'transform' });
  await act(async () => sheet().dispatchEvent(event));
  expect(close).toHaveBeenCalledTimes(1);
  await finishExit();
  expect(close).toHaveBeenCalledTimes(1);
});

test('a real date cell keeps taps but can move the sheet vertically without selecting on release', async () => {
  await render(true, close, true);
  const date = document.createElement('button');
  date.setAttribute('data-calendar-date', '2026-10-17');
  date.textContent = '17';
  scrollContent().append(date);
  await touch(date, 'touchstart', 100, 300);
  await touch(date, 'touchend', 100, 300);
  const tap = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => date.dispatchEvent(tap));
  expect(tap.defaultPrevented).toBe(false);
  expectNoDrag();
  await touch(date, 'touchstart', 100, 300);
  const move = await touch(date, 'touchmove', 100, 180);
  expect(move.defaultPrevented).toBe(true);
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('920px');
  await touch(date, 'touchend', 100, 180);
  expect(sheet().dataset.sheetState).toBe('full');
  const ghost = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => date.dispatchEvent(ghost));
  expect(ghost.defaultPrevented).toBe(true);
  expect(close).not.toHaveBeenCalled();
});

test('touching an unfinished snap-back immediately freezes its current visible geometry', async () => {
  await render(true, close, true);
  await swipe(handle(), -80);
  expect(sheet().dataset.sheetState).toBe('compact');
  expectNoDrag();
  sheet().getBoundingClientRect = jest.fn(() => ({ top: 120, bottom: 1000, height: 880, left: 0, right: 375, width: 375 }));
  await touch(handle(), 'touchstart', 100, 300);
  // The previous snap is still showing 880px. A new touch must not jump to
  // the settled 800px height while waiting for a deliberate drag to begin.
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('880px');
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('0px');
  expect(sheet().getAttribute('data-sheet-dragging')).toBe('true');
  await touch(handle(), 'touchmove', 100, 301);
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('880px');
  expect(sheet().style.getPropertyValue('--calendar-drag-y')).toBe('0px');
  await touch(handle(), 'touchcancel', 100, 301);
  expectNoDrag();
  expect(sheet().dataset.sheetState).toBe('compact');
  expect(close).not.toHaveBeenCalled();
});

test('pointer capture starts only after a deliberate drag, leaving ordinary header clicks intact', async () => {
  await render(true, close, true);
  let captured = false;
  overlay().setPointerCapture = jest.fn(() => { captured = true; });
  overlay().hasPointerCapture = jest.fn(() => captured);
  overlay().releasePointerCapture = jest.fn(() => { captured = false; });
  await pointer('pointerdown', 300);
  expect(overlay().setPointerCapture).not.toHaveBeenCalled();
  await pointer('pointerup', 300);
  expect(overlay().setPointerCapture).not.toHaveBeenCalled();
  const click = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => handle().dispatchEvent(click));
  expect(click.defaultPrevented).toBe(false);
  expect(sheet().dataset.sheetState).toBe('full');
  await pointer('pointerdown', 300);
  await pointer('pointermove', 304);
  expect(overlay().setPointerCapture).not.toHaveBeenCalled();
  await pointer('pointermove', 340);
  expect(overlay().setPointerCapture).toHaveBeenCalledTimes(1);
  expect(overlay().setPointerCapture).toHaveBeenCalledWith(3);
  await pointer('pointermove', 350);
  expect(overlay().setPointerCapture).toHaveBeenCalledTimes(1);
  await pointer('pointerup', 350);
  expect(overlay().releasePointerCapture).toHaveBeenCalledWith(3);
  expectNoDrag();
  expect(close).not.toHaveBeenCalled();
});

test('the agenda card grip expands its parent while the inner list keeps native scrolling', async () => {
  await act(async () => root.render(<CalendarMobileOverlay open onClose={close} unifiedHeader>
    <section data-calendar-panel-open>
      <section><div data-calendar-sheet-handle data-agenda-grip /><div style={{ overflowY: 'auto' }} data-agenda-list><p>Saved task</p></div></section>
    </section>
  </CalendarMobileOverlay>));
  const grip = overlay().querySelector('[data-agenda-grip]');
  await touch(grip, 'touchstart', 100, 300);
  const move = await touch(grip, 'touchmove', 100, 180);
  expect(move.defaultPrevented).toBe(true);
  expect(sheet().style.getPropertyValue('--calendar-drag-height')).toBe('920px');
  await touch(grip, 'touchend', 100, 180);
  expect(sheet().dataset.sheetState).toBe('full');
  const list = overlay().querySelector('[data-agenda-list]');
  await touch(list, 'touchstart', 100, 300);
  const listMove = await touch(list, 'touchmove', 100, 420);
  await touch(list, 'touchend', 100, 420);
  expect(listMove.defaultPrevented).toBe(false);
  expect(sheet().dataset.sheetState).toBe('full');
  expect(close).not.toHaveBeenCalled();
});

async function dismissVia(method) {
  if (method === 'Escape') await escape();
  else if (method === 'backdrop') await act(async () => Simulate.click(document.querySelector('[data-calendar-mobile-backdrop]')));
  else if (method === 'close button') await act(async () => Simulate.click(overlay().querySelector('[aria-label="關閉排程"]')));
  else {
    await swipe(handle(), sheet().dataset.sheetState === 'full' ? 550 : 260);
    await finishExit();
  }
}

test.each(['Escape', 'backdrop', 'close button', 'swipe'])('%s waits for the child save guard and ignores other close attempts while pending', async method => {
  let accept;
  const gate = new Promise(resolve => { accept = resolve; });
  const guard = jest.fn(() => gate);
  await render(true, close, method === 'swipe', guard);
  await dismissVia(method);
  expect(guard).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  await escape();
  await act(async () => Simulate.click(document.querySelector('[data-calendar-mobile-backdrop]')));
  expect(guard).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  await act(async () => accept(true));
  expect(close).toHaveBeenCalledTimes(1);
});

test.each(['Escape', 'backdrop', 'close button', 'swipe'])('%s keeps the draft open after a false save result and permits a successful retry', async method => {
  const guard = jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await render(true, close, method === 'swipe', guard);
  const draft = overlay().querySelector('input');
  draft.value = 'A leave change that must survive';
  await dismissVia(method);
  expect(close).not.toHaveBeenCalled();
  expect(overlay().hidden).toBe(false);
  expect(draft.value).toBe('A leave change that must survive');
  expect(sheet().hasAttribute('data-sheet-closing')).toBe(false);
  expectNoDrag();
  await dismissVia(method);
  expect(guard).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledTimes(1);
});

test.each(['rejected promise', 'synchronous throw'])('a swiped sheet recovers its position and gestures after a guard %s', async outcome => {
  const failure = new Error('Synthetic save failure');
  const guard = jest.fn().mockImplementationOnce(() => {
    if (outcome === 'synchronous throw') throw failure;
    return Promise.reject(failure);
  }).mockResolvedValueOnce(true);
  await render(true, close, true, guard);
  await dismissVia('swipe');
  expect(close).not.toHaveBeenCalled();
  expect(sheet().hasAttribute('data-sheet-closing')).toBe(false);
  expectNoDrag();
  await swipe(handle(), -101);
  expect(sheet().dataset.sheetState).toBe('full');
  await dismissVia('swipe');
  expect(guard).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledTimes(1);
});

test('a pending close from a previous opening cannot close a newly reopened calendar', async () => {
  let accept;
  const gate = new Promise(resolve => { accept = resolve; });
  const guard = jest.fn(() => gate);
  await render(true, close, false, guard);
  await escape();
  expect(guard).toHaveBeenCalledTimes(1);
  await render(false, close, false, guard);
  const latestClose = jest.fn();
  await render(true, latestClose, false, guard);
  await act(async () => accept(true));
  expect(close).not.toHaveBeenCalled();
  expect(latestClose).not.toHaveBeenCalled();
  await escape();
  expect(guard).toHaveBeenCalledTimes(2);
  expect(latestClose).toHaveBeenCalledTimes(1);
});

test('unmount invalidates a pending save guard without invoking an old close callback', async () => {
  let accept;
  const guard = jest.fn(() => new Promise(resolve => { accept = resolve; }));
  await render(true, close, true, guard);
  await dismissVia('swipe');
  await act(async () => root.render(null));
  await act(async () => accept(true));
  expect(close).not.toHaveBeenCalled();
  expect(overlay()).toBeNull();
  expect(document.body.style.position).toBe('');
});

test('the guard context ref remains stable while its current save callback changes', async () => {
  const seen = [];
  const capture = ref => seen.push(ref);
  const first = jest.fn(() => true);
  const second = jest.fn(() => false);
  const view = guard => <CalendarMobileOverlay open onClose={close}><GuardRegistration guard={guard} onRef={capture} /><input aria-label="draft" /></CalendarMobileOverlay>;
  await act(async () => root.render(view(first)));
  await act(async () => root.render(view(second)));
  expect(seen).toHaveLength(2);
  expect(seen[0]).toBe(seen[1]);
  expect(seen[1].current).toBe(second);
  await escape();
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
});
