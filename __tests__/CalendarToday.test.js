import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import CalendarMemo from '../components/CalendarMemo';
import styles from '../components/CalendarMemo.module.css';
import { dateKey } from '../lib/calendarSchedule';
import { millisecondsUntilLocalMidnight } from '../lib/useCalendarToday';

jest.mock('../lib/calendarRepository', () => ({ calendarRepository: {} }));
jest.mock('../components/ScheduleNotificationSettings', () => function Settings() { return <button>提醒</button>; });

let dom, root, container, repository;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  jest.useFakeTimers({ now: new Date(2026, 9, 17, 23, 59, 59, 900) });
  container = document.getElementById('root');
  root = createRoot(container);
  repository = {
    subscribeCalendar: jest.fn((uid, onItems) => { onItems([]); return () => {}; }),
    saveCalendarSchedules: jest.fn(),
    saveCalendarSchedule: jest.fn(),
    deleteCalendarSchedule: jest.fn(),
    saveLegacyMemo: jest.fn(),
  };
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  jest.restoreAllMocks();
  dom.window.close();
  jest.useRealTimers();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

async function render() { await act(async () => root.render(<CalendarMemo uid="tester" repository={repository} />)); }
async function tick(ms) { await act(async () => jest.advanceTimersByTime(ms)); }
async function click(node) { expect(node).toBeTruthy(); await act(async () => node.click()); }
function button(label) { return [...container.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent === label); }
function day(date) { return container.querySelector(`[data-calendar-date="${date}"]`); }
function weekday() { return container.querySelector('[data-calendar-today-weekday]'); }
function field(label) { return [...container.querySelectorAll('label')].find(node => node.firstElementChild?.textContent === label)?.querySelector('input,textarea,select'); }
async function change(node, value) { expect(node).toBeTruthy(); await act(async () => Simulate.change(node, { target: { value } })); }
function expectNoWrites() {
  for (const name of ['saveCalendarSchedules', 'saveCalendarSchedule', 'deleteCalendarSchedule', 'saveLegacyMemo']) expect(repository[name]).not.toHaveBeenCalled();
}
async function dispatch(target, name) { await act(async () => target.dispatchEvent(new window.Event(name))); }

test('today is bordered once in the weekday row and both weekday and date refresh at local midnight', async () => {
  await render();
  expect(container.querySelectorAll('[data-calendar-today-weekday]')).toHaveLength(1);
  expect(weekday().textContent).toBe('六');
  expect(weekday().getAttribute('aria-label')).toBe('今天星期六');
  expect(weekday().classList.contains(styles.todayWeekday)).toBe(true);
  expect(day('2026-10-17').getAttribute('aria-current')).toBe('date');
  await tick(99);
  expect(weekday().textContent).toBe('六');
  await tick(1);
  expect(weekday().textContent).toBe('日');
  expect(day('2026-10-17').hasAttribute('aria-current')).toBe(false);
  expect(day('2026-10-17').classList.contains(styles.today)).toBe(false);
  expect(day('2026-10-18').getAttribute('aria-current')).toBe('date');
  expect(day('2026-10-18').classList.contains(styles.today)).toBe(true);
  expect(day('2026-10-17').getAttribute('aria-pressed')).toBe('true');
  expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
  expectNoWrites();
});

test.each([
  [new Date(2026, 9, 31, 23, 59, 59, 900), '2026-11-01'],
  [new Date(2026, 11, 31, 23, 59, 59, 900), '2027-01-01'],
])('midnight across %s does not force the calendar into a different month', async (start, nextDate) => {
  jest.setSystemTime(start);
  await render();
  const monthLabel = button('選擇月份').textContent;
  await tick(100);
  expect(button('選擇月份').textContent).toBe(monthLabel);
  expect(day(dateKey(start)).hasAttribute('aria-current')).toBe(false);
  expect(day(nextDate)).toBeNull();
  expect(weekday().dataset.calendarWeekday).toBe(String(new Date().getDay()));
  await click(button('選擇月份'));
  await click(container.querySelector(`[data-calendar-month="${nextDate.slice(0, 7)}"]`));
  expect(day(nextDate).getAttribute('aria-current')).toBe('date');
  expectNoWrites();
});

test('midnight preserves another browsed month, unsaved task text, time, duration and selected dates', async () => {
  await render();
  await click(button('選擇月份'));
  await click(container.querySelector('[data-calendar-month="2026-09"]'));
  await click(button('任務'));
  await click(day('2026-09-20')); await click(day('2026-09-21'));
  await change(field('事項'), 'Keep this unsaved task');
  await change(field('開始'), '13:45');
  await change(field('時長'), '90');
  const monthLabel = button('選擇月份').textContent;
  await tick(100);
  expect(button('選擇月份').textContent).toBe(monthLabel);
  expect(field('事項').value).toBe('Keep this unsaved task');
  expect(field('開始').value).toBe('13:45');
  expect(field('時長').value).toBe('90');
  expect(day('2026-09-20').getAttribute('aria-pressed')).toBe('true');
  expect(day('2026-09-21').getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelectorAll('[data-calendar-selection] button[aria-label^="移除所選 "]')).toHaveLength(2);
  expect(container.querySelector('[data-calendar-selection]').textContent).not.toMatch(/已選\s*2\s*天|選[擇取]日期（可多選）/);
  expect(weekday().textContent).toBe('日');
  expectNoWrites();
});

test('midnight leaves an unsaved memo intact', async () => {
  await render(); await click(button('編輯備忘'));
  await change(field('備忘'), 'Keep this draft memo');
  await tick(100);
  expect(field('備忘').value).toBe('Keep this draft memo');
  expect(button('編輯備忘').textContent).toBe('10/17 備忘');
  expectNoWrites();
});

test.each(['focus', 'pageshow'])('%s after sleep immediately refreshes the local day and rearms just one midnight timer', async eventName => {
  await render();
  jest.setSystemTime(new Date(2026, 9, 20, 23, 59, 59, 900));
  expect(weekday().textContent).toBe('六');
  await dispatch(window, eventName);
  expect(weekday().textContent).toBe('二');
  expect(day('2026-10-20').getAttribute('aria-current')).toBe('date');
  await dispatch(window, eventName);
  expect(jest.getTimerCount()).toBe(1);
  await tick(100);
  expect(weekday().textContent).toBe('三');
  expect(day('2026-10-21').getAttribute('aria-current')).toBe('date');
  expectNoWrites();
});

test('becoming visible after a suspended tab refreshes immediately without resetting selected dates', async () => {
  await render(); await click(day('2026-10-12'));
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  jest.setSystemTime(new Date(2026, 9, 22, 8));
  await dispatch(document, 'visibilitychange');
  expect(weekday().textContent).toBe('六');
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  await dispatch(document, 'visibilitychange');
  expect(weekday().textContent).toBe('四');
  expect(day('2026-10-22').getAttribute('aria-current')).toBe('date');
  expect(day('2026-10-12').getAttribute('aria-pressed')).toBe('true');
  expect(jest.getTimerCount()).toBe(1);
  expectNoWrites();
});

test('unmount clears the pending timer and all resume listeners', async () => {
  const windowAdd = jest.spyOn(window, 'addEventListener');
  const windowRemove = jest.spyOn(window, 'removeEventListener');
  const documentAdd = jest.spyOn(document, 'addEventListener');
  const documentRemove = jest.spyOn(document, 'removeEventListener');
  await render();
  const focus = windowAdd.mock.calls.find(([name]) => name === 'focus')[1];
  const pageshow = windowAdd.mock.calls.find(([name]) => name === 'pageshow')[1];
  const visible = documentAdd.mock.calls.find(([name]) => name === 'visibilitychange')[1];
  expect(jest.getTimerCount()).toBe(1);
  await act(async () => root.unmount()); root = null;
  expect(jest.getTimerCount()).toBe(0);
  expect(windowRemove).toHaveBeenCalledWith('focus', focus);
  expect(windowRemove).toHaveBeenCalledWith('pageshow', pageshow);
  expect(documentRemove).toHaveBeenCalledWith('visibilitychange', visible);
  await dispatch(window, 'focus'); await dispatch(window, 'pageshow'); await dispatch(document, 'visibilitychange');
  expect(jest.getTimerCount()).toBe(0);
  expectNoWrites();
});

test('the next timer uses the next local date boundary, including month and year boundaries', () => {
  for (const now of [new Date(2026, 9, 17, 12, 30), new Date(2026, 9, 31, 23, 59, 59, 999), new Date(2026, 11, 31, 23, 59, 59, 999)]) {
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    expect(millisecondsUntilLocalMidnight(now)).toBe(next.getTime() - now.getTime());
  }
  expect(millisecondsUntilLocalMidnight(new Date(2026, 9, 17, 23, 59, 59, 999))).toBe(1);
});

test('the weekday border uses the existing date edge and does not add text or change the date-cell colors', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'components/CalendarMemo.module.css'), 'utf8');
  const weekdayStyle = css.match(/\.weekday\s*\{([^}]*)\}/)?.[1];
  const todayStyle = css.match(/\.todayWeekday\s*\{([^}]*)\}/)?.[1];
  expect(weekdayStyle).toContain('border: 1px solid transparent');
  expect(weekdayStyle).toContain('border-radius: var(--control-radius)');
  expect(todayStyle).toContain('var(--date-edge) border-box');
  expect(todayStyle).toContain('linear-gradient(#fff, #fff) padding-box');
});
