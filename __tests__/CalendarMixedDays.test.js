import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import CalendarMemo from '../components/CalendarMemo';
import styles from '../components/CalendarMemo.module.css';
import { createSchedule, newScheduleDraft } from '../lib/calendarSchedule';

jest.mock('../lib/calendarRepository', () => ({ calendarRepository: {} }));
jest.mock('../components/ScheduleNotificationSettings', () => function Settings() { return <button>提醒</button>; });

let dom, container, root;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  jest.useFakeTimers({ now: new Date(2026, 9, 20, 12) });
  container = document.getElementById('root');
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  jest.useRealTimers();
  jest.clearAllMocks();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function schedule(id, type, date = '2026-10-21') {
  return {
    ...createSchedule({ ...newScheduleDraft(date), date, type, title: `${id} ${type}`, allDay: type === 'leave', timeZone: 'Asia/Hong_Kong' },
      { uid: 'tester', now: Date.now() - 86400000 }),
    id,
  };
}
function repository(seed = []) {
  let notify;
  return {
    subscribeCalendar: jest.fn((uid, listener) => { notify = listener; listener([...seed]); return () => {}; }),
    saveCalendarSchedules: jest.fn(),
    saveCalendarSchedule: jest.fn(),
    deleteCalendarSchedule: jest.fn(),
    saveLegacyMemo: jest.fn(),
    push: records => notify([...records]),
  };
}
async function render(repo) { await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} />)); }
async function click(node) { expect(node).toBeTruthy(); await act(async () => node.click()); }
function button(label) { return [...container.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent === label); }
function day(date = '2026-10-21') { return container.querySelector(`[data-calendar-date="${date}"]`); }
function expectType(date, type) {
  const node = day(date);
  expect(node).not.toBeNull();
  expect(node.getAttribute('data-calendar-day-type')).toBe(type);
  for (const [candidate, className] of [['mixed', styles.mixedDay], ['leave', styles.leaveDay], ['event', styles.taskDay]]) {
    expect(node.classList.contains(className)).toBe(candidate === type);
  }
}
function expectNoWrites(repo) {
  for (const operation of ['saveCalendarSchedules', 'saveCalendarSchedule', 'deleteCalendarSchedule', 'saveLegacyMemo']) expect(repo[operation]).not.toHaveBeenCalled();
}

test.each([['leave', 'event'], ['event', 'leave']])('saved %s then %s on one day retain both colors independent of subscription order', async (first, second) => {
  const repo = repository([schedule('first', first), schedule('second', second)]);
  await render(repo);
  expectType('2026-10-21', 'mixed');
  expect(day().querySelector('[aria-label="有事項"]')).not.toBeNull();
  await click(day());
  expectType('2026-10-21', 'mixed');
  expect(day().getAttribute('aria-pressed')).toBe('true');
  expectNoWrites(repo);
});

test.each(['leave', 'event'])('multiple saved %s entries keep their original single-type color', async type => {
  const repo = repository([schedule('first', type), schedule('second', type)]);
  await render(repo);
  expectType('2026-10-21', type);
  expectNoWrites(repo);
});

test.each([
  ['leave', '任務', '休假'],
  ['event', '休假', '任務'],
])('an opposite-type draft on a saved %s day keeps unconfirmed leave separate and restores saved state on deselection and cancel', async (savedType, oppositeLabel, sameLabel) => {
  const repo = repository([schedule('saved', savedType)]);
  await render(repo);
  await click(button(oppositeLabel));
  expectType('2026-10-21', savedType);
  await click(day());
  const selectedType = oppositeLabel === '休假' ? savedType : 'mixed';
  expectType('2026-10-21', selectedType);
  expect(day().getAttribute('data-calendar-draft-type')).toBe(oppositeLabel === '休假' ? 'leave' : null);
  expect(day().getAttribute('aria-pressed')).toBe('true');
  await click(button(sameLabel));
  expectType('2026-10-21', savedType);
  await click(button(oppositeLabel));
  expectType('2026-10-21', selectedType);
  await click(day());
  expectType('2026-10-21', savedType);
  expect(day().getAttribute('aria-pressed')).toBe('false');
  await click(day());
  expectType('2026-10-21', selectedType);
  await click(button('取消'));
  expectType('2026-10-21', savedType);
  expect(container.querySelector('form')).toBeNull();
  expectNoWrites(repo);
});

test('incoming sync changes update mixed days without relying on record order or retaining removed types', async () => {
  const leave = schedule('leave', 'leave');
  const task = schedule('task', 'event');
  const repo = repository([leave]);
  await render(repo);
  expectType('2026-10-21', 'leave');
  await act(async () => repo.push([task, leave]));
  expectType('2026-10-21', 'mixed');
  await act(async () => repo.push([leave, task]));
  expectType('2026-10-21', 'mixed');
  await act(async () => repo.push([task]));
  expectType('2026-10-21', 'event');
  await act(async () => repo.push([leave]));
  expectType('2026-10-21', 'leave');
  expectNoWrites(repo);
});

test.each([false, true])('editing a saved task to leave excludes its previous type instead of showing false mixed colors (existing leave: %s)', async hasOtherLeave => {
  const task = schedule('saved-task', 'event');
  const repo = repository([task, ...(hasOtherLeave ? [schedule('saved-leave', 'leave')] : [])]);
  await render(repo);
  expectType('2026-10-21', hasOtherLeave ? 'mixed' : 'event');
  await click(button('排程'));
  await click(button(`編輯 ${task.title}`));
  expectType('2026-10-21', hasOtherLeave ? 'mixed' : 'event');
  await click(button('休假'));
  expect(day().getAttribute('data-calendar-day-type')).toBe(hasOtherLeave ? 'leave' : null);
  expect(day().getAttribute('data-calendar-draft-type')).toBe('leave');
  expect(day().classList.contains(styles.draftLeaveDay)).toBe(true);
  await click(button('取消'));
  expectType('2026-10-21', hasOtherLeave ? 'mixed' : 'event');
  expectNoWrites(repo);
});

test('a statutory holiday keeps its date marker and the mixed leave/task treatment', async () => {
  const repo = repository([schedule('holiday-leave', 'leave', '2026-10-01'), schedule('holiday-task', 'event', '2026-10-01')]);
  await render(repo);
  expectType('2026-10-01', 'mixed');
  expect(day('2026-10-01').hasAttribute('data-calendar-holiday')).toBe(true);
  await click(day('2026-10-01'));
  expectType('2026-10-01', 'mixed');
  expectNoWrites(repo);
});

test('local midnight moves the today outline without changing either date’s saved mixed colors', async () => {
  jest.setSystemTime(new Date(2026, 9, 20, 23, 59, 59, 900));
  const repo = repository(['2026-10-20', '2026-10-21'].flatMap(date => [schedule(`${date}-leave`, 'leave', date), schedule(`${date}-task`, 'event', date)]));
  await render(repo);
  expectType('2026-10-20', 'mixed');
  expectType('2026-10-21', 'mixed');
  expect(day('2026-10-20').getAttribute('aria-current')).toBe('date');
  await act(async () => jest.advanceTimersByTime(100));
  expectType('2026-10-20', 'mixed');
  expectType('2026-10-21', 'mixed');
  expect(day('2026-10-20').hasAttribute('aria-current')).toBe(false);
  expect(day('2026-10-21').getAttribute('aria-current')).toBe('date');
  expect(repo.subscribeCalendar).toHaveBeenCalledTimes(1);
  expectNoWrites(repo);
});
