import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import CalendarMonthPicker from '../components/CalendarMonthPicker';

let dom, host, root;
const VALUE = new Date(2026, 9, 1);
beforeEach(() => {
  dom = new JSDOM('<button id="outside">Outside</button><div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
  global.window = dom.window; global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.getElementById('root'); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks(); dom.window.close();
  delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
});
const trigger = () => host.querySelector('button[aria-haspopup="dialog"]');
const menu = () => host.querySelector('[data-calendar-month-menu]');
const options = () => [...host.querySelectorAll('[data-calendar-month-option]')];
const button = text => [...host.querySelectorAll('button')].find(node => node.textContent === text);
async function click(node) { await act(async () => node.click()); }
async function render(props = {}) {
  const onChange = props.onChange || jest.fn();
  await act(async () => root.render(<CalendarMonthPicker value={VALUE} onChange={onChange} {...props} />));
  return onChange;
}

test('month button exposes the current month and opens a chronological, bounded-size dialog', async () => {
  await render();
  expect(trigger().textContent).toBe('2026 年 10 月');
  expect(trigger().getAttribute('aria-expanded')).toBe('false');
  expect(menu()).toBeNull();
  await click(trigger());
  expect(trigger().getAttribute('aria-expanded')).toBe('true');
  expect(menu().getAttribute('role')).toBe('dialog');
  expect(menu().getAttribute('aria-modal')).toBe('true');
  const months = options().map(node => node.dataset.calendarMonthOption);
  expect(months).toHaveLength(60);
  expect(months).toEqual([...months].sort());
  expect(months[0]).toBe('2024-01'); expect(months[59]).toBe('2028-12');
  expect(document.activeElement.textContent).toBe('2026 年 10 月');
  expect(document.activeElement.getAttribute('aria-pressed')).toBe('true');
});

test('selected month is centered inside its own list without scrolling the page', async () => {
  Object.defineProperties(window.HTMLElement.prototype, {
    offsetTop: { configurable: true, get() { return this.matches('[aria-pressed="true"]') ? 900 : 0; } },
    offsetHeight: { configurable: true, get() { return 42; } },
    clientHeight: { configurable: true, get() { return this.hasAttribute('data-calendar-month-list') ? 200 : 0; } },
  });
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  await render(); await click(trigger());
  expect(host.querySelector('[data-calendar-month-list]').scrollTop).toBe(821);
  expect(window.HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
});

test('choosing a month emits a first-of-month Date, closes, and restores trigger focus', async () => {
  const change = await render(); await click(trigger()); await click(button('2025 年 12 月'));
  expect(change).toHaveBeenCalledTimes(1);
  const result = change.mock.calls[0][0];
  expect([result.getFullYear(), result.getMonth(), result.getDate()]).toEqual([2025, 11, 1]);
  expect(menu()).toBeNull(); expect(document.activeElement).toBe(trigger());
});

test.each([['較早月份', '2019-01', '2023-12'], ['較新月份', '2029-01', '2033-12']])('%s pages five years without accumulating options', async (text, first, last) => {
  await render(); await click(trigger()); await click(button(text));
  expect(options()).toHaveLength(60);
  expect(options()[0].dataset.calendarMonthOption).toBe(first);
  expect(options()[59].dataset.calendarMonthOption).toBe(last);
  expect(document.activeElement).toBe(text === '較早月份' ? options()[59] : options()[0]);
});

test.each([[2000, '較早月份', '2000-01', '2004-12'], [2100, '較新月份', '2096-01', '2100-12']])('year %i never renders options outside the allowed range', async (year, disabledButton, first, last) => {
  await render({ value: new Date(year, 0, 1) }); await click(trigger());
  expect(button(disabledButton).disabled).toBe(true);
  expect(options()[0].dataset.calendarMonthOption).toBe(first);
  expect(options()[59].dataset.calendarMonthOption).toBe(last);
  await click(button(disabledButton));
  expect(options()).toHaveLength(60);
});

test('range navigation clamps at 2000 and 2100', async () => {
  await render(); await click(trigger());
  for (let i = 0; i < 25; i++) await click(button('較早月份'));
  expect(button('較早月份').disabled).toBe(true);
  expect(options()[0].dataset.calendarMonthOption).toBe('2000-01');
  for (let i = 0; i < 25; i++) await click(button('較新月份'));
  expect(button('較新月份').disabled).toBe(true);
  expect(options()[59].dataset.calendarMonthOption).toBe('2100-12');
  expect(options()).toHaveLength(60);
});

test('Escape closes only the picker and is not allowed to dismiss its parent dialog', async () => {
  const parentEscape = jest.fn(); document.addEventListener('keydown', parentEscape);
  await render(); await click(trigger());
  const event = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  await act(async () => document.activeElement.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true); expect(parentEscape).not.toHaveBeenCalled();
  expect(menu()).toBeNull(); expect(document.activeElement).toBe(trigger());
  document.removeEventListener('keydown', parentEscape);
});

test('outside pointer closes the menu while inside pointer leaves it open', async () => {
  await render(); await click(trigger());
  await act(async () => menu().dispatchEvent(new window.Event('pointerdown', { bubbles: true })));
  expect(menu()).not.toBeNull();
  await act(async () => document.getElementById('outside').dispatchEvent(new window.Event('pointerdown', { bubbles: true })));
  expect(menu()).toBeNull(); expect(document.activeElement).toBe(trigger());
});

test('Tab loops within the month picker dialog', async () => {
  await render(); await click(trigger());
  const first = button('較早月份'), last = button('較新月份');
  last.focus();
  const forward = new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
  await act(async () => last.dispatchEvent(forward));
  expect(forward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(first);
  const backward = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
  await act(async () => first.dispatchEvent(backward));
  expect(backward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(last);
});

test('disabled prevents opening and closes an existing menu', async () => {
  await render({ disabled: true }); await click(trigger()); expect(menu()).toBeNull();
  await render(); await click(trigger()); expect(menu()).not.toBeNull();
  await render({ disabled: true }); expect(menu()).toBeNull(); expect(trigger().disabled).toBe(true);
});

test('reopening resets the scroll range to the selected month', async () => {
  await render(); await click(trigger()); await click(button('較新月份'));
  await click(trigger()); expect(menu()).toBeNull(); await click(trigger());
  expect(document.activeElement.textContent).toBe('2026 年 10 月');
  expect(options()[0].dataset.calendarMonthOption).toBe('2024-01');
});

test.each(['hidden', 'aria-hidden'])('closing the mounted mobile host via %s removes the popup and its keyboard interception', async attribute => {
  host.setAttribute('data-calendar-mobile-overlay', '');
  await render(); await click(trigger());
  const outside = document.getElementById('outside');
  outside.focus();
  await act(async () => host.setAttribute(attribute, attribute === 'hidden' ? '' : 'true'));
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(outside);
  const parentEscape = jest.fn(); document.addEventListener('keydown', parentEscape);
  const event = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  await act(async () => outside.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(false); expect(parentEscape).toHaveBeenCalledTimes(1);
  document.removeEventListener('keydown', parentEscape);
  await act(async () => host.removeAttribute(attribute));
  expect(menu()).toBeNull();
  await click(trigger()); expect(menu()).not.toBeNull();
});

test('a 240px desktop calendar constrains and positions the menu inside its own panel', async () => {
  host.setAttribute('data-calendar', '');
  host.getBoundingClientRect = () => ({ left: 400, right: 640, width: 240 });
  await render();
  host.querySelector('[data-calendar-month-picker]').getBoundingClientRect = () => ({ left: 486, right: 628, width: 142 });
  await click(trigger());
  expect(menu().style.width).toBe('216px');
  expect(menu().style.left).toBe('-74px');
  expect(menu().style.transform).toBe('none');
  const menuLeft = 486 + Number.parseFloat(menu().style.left);
  expect(menuLeft).toBe(412);
  expect(menuLeft + Number.parseFloat(menu().style.width)).toBe(628);
});

test('resize observer repositions a menu when a desktop split pane narrows', async () => {
  let resize;
  const disconnect = jest.fn();
  window.ResizeObserver = jest.fn(callback => { resize = callback; return { observe: jest.fn(), disconnect }; });
  host.setAttribute('data-calendar', '');
  let panelWidth = 480;
  host.getBoundingClientRect = () => ({ left: 100, right: 100 + panelWidth, width: panelWidth });
  await render();
  host.querySelector('[data-calendar-month-picker]').getBoundingClientRect = () => ({ left: 170, right: 100 + panelWidth - 12, width: panelWidth - 82 });
  await click(trigger()); expect(menu().style.width).toBe('280px');
  panelWidth = 240;
  await act(async () => resize()); expect(menu().style.width).toBe('216px');
  await click(trigger()); expect(disconnect).toHaveBeenCalledTimes(1);
});
