import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import CalendarMemo from '../components/CalendarMemo';
import { createSchedule, dateKey, newScheduleDraft } from '../lib/calendarSchedule';
import {
  CALENDAR_SKINS,
  DEFAULT_CALENDAR_SKIN,
  CALENDAR_APPEARANCE_CHANGED,
  calendarAppearanceKey,
  readCalendarAppearance,
  saveCalendarAppearance,
} from '../lib/calendarAppearance';

jest.mock('../lib/calendarRepository', () => ({ calendarRepository: {} }));
jest.mock('../components/ScheduleNotificationSettings', () => function NotificationSettings() {
  return <button data-notifications>提醒</button>;
});

const EXPECTED_SKINS = [
  { id: 'paper', name: '松影手帳', label: '松影' },
  { id: 'blueprint', name: '霧藍序列', label: '霧藍' },
  { id: 'rose', name: '玫瑰月刊', label: '玫瑰' },
];

let dom, root, container;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLElement.prototype.attachEvent = () => {};
  dom.window.HTMLElement.prototype.detachEvent = () => {};
  container = document.getElementById('root');
  root = createRoot(container);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function memoryRepository(seed = []) {
  const records = [...seed];
  const unsubscribe = jest.fn();
  return {
    subscribeCalendar: jest.fn((uid, onItems) => {
      onItems(records.filter(item => item.userId === uid));
      return unsubscribe;
    }),
    unsubscribe,
    saveCalendarSchedule: jest.fn(),
    saveCalendarSchedules: jest.fn(),
    deleteCalendarSchedule: jest.fn(),
    saveLegacyMemo: jest.fn(),
  };
}

function expectNoWrites(repository) {
  for (const method of ['saveCalendarSchedule', 'saveCalendarSchedules', 'deleteCalendarSchedule', 'saveLegacyMemo']) {
    expect(repository[method]).not.toHaveBeenCalled();
  }
}
async function render(repository, uid = 'tester') {
  await act(async () => root.render(<CalendarMemo uid={uid} repository={repository} />));
}
function button(label, within = container) {
  return [...within.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent === label);
}
function field(label, within = container) {
  const node = [...within.querySelectorAll('label')].find(item => item.firstElementChild?.textContent === label || item.textContent === label);
  return node?.querySelector('input,select,textarea');
}
async function click(node) {
  expect(node).toBeTruthy();
  await act(async () => node.click());
}
async function change(node, value) {
  expect(node).toBeTruthy();
  await act(async () => Simulate.change(node, { target: { value } }));
}
function calendar(within = container) { return within.querySelector('[data-calendar]'); }
function selectedDates(within = container) {
  return [...within.querySelectorAll('[data-calendar-date][aria-pressed="true"]')].map(node => node.getAttribute('data-calendar-date'));
}
function expectWhiteCalendar(within = container) {
  expect(calendar(within)?.getAttribute('data-calendar-skin')).toBe('white');
  expect(within.querySelector('[aria-label="排程外觀"]')).toBeNull();
  for (const skin of EXPECTED_SKINS) {
    expect(button(`使用${skin.name}`, within)).toBeUndefined();
  }
}

// The legacy helper remains compatible with preferences already on a device;
// the current calendar deliberately does not use those values or delete them.
describe('legacy calendar appearance local preference contract', () => {
  test('exposes exactly three named styles and a stable default and event', () => {
    expect(CALENDAR_SKINS.map(({ id, name, label }) => ({ id, name, label }))).toEqual(EXPECTED_SKINS);
    expect(DEFAULT_CALENDAR_SKIN).toBe('paper');
    expect(CALENDAR_APPEARANCE_CHANGED).toBe('evonchat:calendar-appearance-changed');
    expect(calendarAppearanceKey('tester')).toBe('evonchat:calendar-appearance:tester');
  });

  test.each([undefined, null, '', '   ', 0, false, {}])('rejects invalid account %p without writing a preference', uid => {
    const write = jest.spyOn(window.Storage.prototype, 'setItem');
    expect(calendarAppearanceKey(uid)).toBeNull();
    expect(readCalendarAppearance(uid)).toBe('paper');
    expect(saveCalendarAppearance(uid, 'rose')).toBe(false);
    expect(write).not.toHaveBeenCalled();
  });

  test.each(EXPECTED_SKINS)('saves and restores $id without changing another accounts preference', skin => {
    expect(saveCalendarAppearance('other', 'blueprint')).toBe(true);
    expect(saveCalendarAppearance('tester', skin.id)).toBe(true);
    expect(readCalendarAppearance('tester')).toBe(skin.id);
    expect(readCalendarAppearance('other')).toBe('blueprint');
    expect(readCalendarAppearance('new-account')).toBe('paper');
  });

  test.each(['', 'midnight', 'PAPER', '<script>alert(1)</script>', '{broken', 'null', '[]'])('invalid stored value %p safely falls back without rewriting it', raw => {
    const key = calendarAppearanceKey('tester');
    window.localStorage.setItem(key, raw);
    const write = jest.spyOn(window.Storage.prototype, 'setItem');
    expect(readCalendarAppearance('tester')).toBe('paper');
    expect(window.localStorage.getItem(key)).toBe(raw);
    expect(write).not.toHaveBeenCalled();
  });

  test.each([undefined, null, '', 'unknown', 'PAPER', {}, 1])('invalid style %p is rejected without replacing a valid preference', skin => {
    expect(saveCalendarAppearance('tester', 'rose')).toBe(true);
    const write = jest.spyOn(window.Storage.prototype, 'setItem');
    expect(saveCalendarAppearance('tester', skin)).toBe(false);
    expect(readCalendarAppearance('tester')).toBe('rose');
    expect(write).not.toHaveBeenCalled();
  });

  test('missing window is safe during server rendering', () => {
    const activeWindow = global.window;
    delete global.window;
    try {
      expect(readCalendarAppearance('tester')).toBe('paper');
      expect(saveCalendarAppearance('tester', 'rose')).toBe(false);
    } finally { global.window = activeWindow; }
  });

  test('blocked localStorage getter and failed reads degrade safely', () => {
    const getter = jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Denied'); });
    expect(readCalendarAppearance('tester')).toBe('paper');
    expect(saveCalendarAppearance('tester', 'blueprint')).toBe(false);
    getter.mockRestore();
    jest.spyOn(window.Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Denied'); });
    expect(readCalendarAppearance('tester')).toBe('paper');
  });

  test('a failed write returns false and does not pretend the saved choice changed', () => {
    expect(saveCalendarAppearance('tester', 'paper')).toBe(true);
    jest.spyOn(window.Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Full'); });
    expect(saveCalendarAppearance('tester', 'rose')).toBe(false);
    expect(readCalendarAppearance('tester')).toBe('paper');
  });
});

describe('one white calendar without the retired appearance switcher', () => {
  test.each(EXPECTED_SKINS)('ignores saved $id appearance without deleting that legacy preference', async skin => {
    expect(saveCalendarAppearance('tester', skin.id)).toBe(true);
    const savedValue = window.localStorage.getItem(calendarAppearanceKey('tester'));
    const repository = memoryRepository();
    await render(repository);
    expectWhiteCalendar();
    expect(window.localStorage.getItem(calendarAppearanceKey('tester'))).toBe(savedValue);
    expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
    expectNoWrites(repository);
  });

  test('legacy appearance events cannot reset the draft, date selection, start time or custom duration', async () => {
    const repository = memoryRepository();
    await render(repository);
    const mountedCalendar = calendar();
    expectWhiteCalendar();
    await click(button('任務'));
    await change(field('事項'), 'Synthetic planning session');
    await change(field('開始'), '13:45');
    await change(field('時長'), 'custom');
    await change(field('自訂分鐘'), '45');
    const dates = [...container.querySelectorAll('[data-calendar-date]')].slice(0, 2);
    for (const date of dates) await click(date);
    const expectedDates = dates.map(date => date.getAttribute('data-calendar-date'));
    const titleInput = field('事項');
    for (const skin of EXPECTED_SKINS) {
      await act(async () => {
        saveCalendarAppearance('tester', skin.id);
        window.dispatchEvent(new window.CustomEvent(CALENDAR_APPEARANCE_CHANGED, { detail: { uid: 'tester', skin: skin.id } }));
        window.dispatchEvent(new window.StorageEvent('storage', { key: calendarAppearanceKey('tester'), newValue: skin.id, storageArea: window.localStorage }));
      });
      expectWhiteCalendar();
      expect(calendar()).toBe(mountedCalendar);
      expect(field('事項')).toBe(titleInput);
      expect(field('事項').value).toBe('Synthetic planning session');
      expect(field('開始').value).toBe('13:45');
      expect(field('時長').value).toBe('custom');
      expect(field('自訂分鐘').value).toBe('45');
      expect(selectedDates()).toEqual(expectedDates);
      expect(container.querySelector('form[aria-label="新增行程"]')).not.toBeNull();
      expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
      expect(repository.unsubscribe).not.toHaveBeenCalled();
      expectNoWrites(repository);
    }
  });

  test('white appearance remains after remount without storing or changing a schedule', async () => {
    const repository = memoryRepository();
    saveCalendarAppearance('tester', 'rose');
    await render(repository);
    expectWhiteCalendar();
    await act(async () => root.render(null));
    await render(repository);
    expectWhiteCalendar();
    expect(readCalendarAppearance('tester')).toBe('rose');
    expectNoWrites(repository);
  });

  test('account switching never restores the retired color variants or deletes either users preference', async () => {
    saveCalendarAppearance('first', 'blueprint');
    saveCalendarAppearance('second', 'rose');
    const repository = memoryRepository();
    await render(repository, 'first'); expectWhiteCalendar();
    await render(repository, 'second'); expectWhiteCalendar();
    expect(readCalendarAppearance('second')).toBe('rose');
    expect(readCalendarAppearance('first')).toBe('blueprint');
    await render(repository, 'first'); expectWhiteCalendar();
    await render(repository, 'new-account'); expectWhiteCalendar();
    expectNoWrites(repository);
  });

  test('multiple calendar panes stay white even with different legacy account preferences', async () => {
    saveCalendarAppearance('tester', 'blueprint');
    saveCalendarAppearance('other', 'rose');
    const firstRepo = memoryRepository(), secondRepo = memoryRepository(), otherRepo = memoryRepository();
    await act(async () => root.render(<>
      <div data-preview="first"><CalendarMemo uid="tester" repository={firstRepo} /></div>
      <div data-preview="second"><CalendarMemo uid="tester" repository={secondRepo} /></div>
      <div data-preview="other"><CalendarMemo uid="other" repository={otherRepo} /></div>
    </>));
    const first = container.querySelector('[data-preview="first"]');
    const second = container.querySelector('[data-preview="second"]');
    const other = container.querySelector('[data-preview="other"]');
    expectWhiteCalendar(first); expectWhiteCalendar(second); expectWhiteCalendar(other);
    for (const repository of [firstRepo, secondRepo, otherRepo]) {
      expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
      expectNoWrites(repository);
    }
  });

  test('clearing legacy appearance storage does not affect the white calendar or restart its subscription', async () => {
    saveCalendarAppearance('tester', 'blueprint');
    const repository = memoryRepository();
    await render(repository);
    const key = calendarAppearanceKey('tester');
    expectWhiteCalendar();
    await act(async () => {
      window.localStorage.removeItem(key);
      window.dispatchEvent(new window.StorageEvent('storage', { key, newValue: null, storageArea: window.localStorage }));
    });
    expectWhiteCalendar();
    expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
    expectNoWrites(repository);
  });

  test('denied storage still renders the white calendar and usable task editor', async () => {
    jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Denied'); });
    const repository = memoryRepository();
    await render(repository);
    expectWhiteCalendar();
    await click(button('任務'));
    await change(field('事項'), 'Storage-independent draft');
    expect(field('事項').value).toBe('Storage-independent draft');
    expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
    expectNoWrites(repository);
  });

  test('invalid saved appearance cannot change the white calendar', async () => {
    window.localStorage.setItem(calendarAppearanceKey('tester'), 'untrusted-style');
    const repository = memoryRepository();
    await render(repository);
    expectWhiteCalendar();
    expectNoWrites(repository);
  });

  test.each(EXPECTED_SKINS)('the body-portal day preview stays white despite a legacy $id choice', async skin => {
    saveCalendarAppearance('tester', skin.id);
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
    const record = {
      ...createSchedule({ ...newScheduleDraft(dateKey()), title: 'Synthetic appointment', time: '10:00', durationMinutes: 45 }, { uid: 'tester' }),
      id: 'synthetic-task',
    };
    const repository = memoryRepository([record]);
    await render(repository);
    expectWhiteCalendar();
    const anchor = container.querySelector(`[data-calendar-date="${dateKey()}"]`);
    anchor.getBoundingClientRect = () => ({ x: 100, y: 150, left: 100, top: 150, right: 140, bottom: 196, width: 40, height: 46 });
    await click(anchor);
    const popover = document.querySelector('[data-calendar-day-popover]');
    expect(popover).not.toBeNull();
    expect(container.contains(popover)).toBe(false);
    expect(popover.getAttribute('data-calendar-skin')).toBe('white');
    expect(popover.textContent).toContain('Synthetic appointment');
    expect(popover.querySelector('[data-day-schedule-id="synthetic-task"]')).not.toBeNull();
    expectNoWrites(repository);
  });
});
