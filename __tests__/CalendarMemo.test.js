import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import CalendarMemo from '../components/CalendarMemo';
import CalendarMobileOverlay, { CalendarCloseContext } from '../components/CalendarMobileOverlay';
import calendarStyles from '../components/CalendarMemo.module.css';
import { createSchedule, dateKey, newScheduleDraft } from '../lib/calendarSchedule';

jest.mock('../lib/calendarRepository', () => ({ calendarRepository: {} }));
jest.mock('../lib/calendarSchedule', () => {
  const actual = jest.requireActual('../lib/calendarSchedule');
  return { ...actual, newScheduleDraft: jest.fn(actual.newScheduleDraft) };
});
jest.mock('../components/ScheduleNotificationSettings', () => function NotificationSettings({ uid, preview }) {
  return <button data-notifications data-uid={uid} data-preview={preview}>提醒</button>;
});

let dom, root, container;
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 9, 1, 0, 30), doNotFake: ['nextTick', 'queueMicrotask'] });
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  // React was imported before JSDOM; its legacy input-event fallback can run.
  dom.window.HTMLElement.prototype.attachEvent = () => {};
  dom.window.HTMLElement.prototype.detachEvent = () => {};
  container = document.getElementById('root');
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.clearAllMocks();
  newScheduleDraft.mockImplementation(jest.requireActual('../lib/calendarSchedule').newScheduleDraft);
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function memoryRepository(seed = []) {
  let items = [...seed], notify = () => {}, fail = () => {};
  let sequence = seed.length;
  const repository = {
    subscribeCalendar: jest.fn((uid, onItems, onError) => {
      notify = onItems; fail = onError; notify([...items]);
      return repository.unsubscribe;
    }),
    unsubscribe: jest.fn(),
    saveCalendarSchedule: jest.fn(async (uid, draft, id) => {
      const previous = items.find(item => item.id === id);
      const value = { ...createSchedule(draft, { uid, existing: previous }), id: id || `schedule-${++sequence}` };
      items = [...items.filter(item => item.id !== value.id), value]; notify([...items]); return value.id;
    }),
    saveCalendarSchedules: jest.fn(async (uid, drafts) => {
      // Validate the complete batch before changing the in-memory snapshot.
      const validated = drafts.map(draft => createSchedule(draft, { uid }));
      const values = validated.map(value => ({ ...value, id: `schedule-${++sequence}` }));
      items = [...items, ...values]; notify([...items]); return values.map(value => value.id);
    }),
    deleteCalendarSchedule: jest.fn(async (uid, id) => { items = items.filter(item => item.id !== id); notify([...items]); }),
    applyCalendarLeaveChanges: jest.fn(async (uid, { addDates, remove }) => {
      const additions = addDates.map(date => ({ ...createSchedule({ ...newScheduleDraft(date), type: 'leave', title: '休假', allDay: true }, { uid }), id: `schedule-${++sequence}` }));
      for (const target of remove) {
        const previous = items.find(item => item.id === target.id);
        if (previous && (previous.userId !== uid || previous.kind !== 'schedule' || previous.type !== 'leave' || previous.date !== target.date)) throw new Error('Invalid removal');
      }
      const removedIds = items.filter(item => remove.some(target => target.id === item.id)).map(item => item.id);
      items = [...items.filter(item => !remove.some(target => target.id === item.id)), ...additions]; notify([...items]);
      return { addedIds: additions.map(item => item.id), removedIds };
    }),
    saveLegacyMemo: jest.fn(async (uid, date, text) => {
      items = [...items.filter(item => item.kind === 'schedule' || item.date !== date), { id: `${uid}_${date}`, userId: uid, date, text }];
      notify([...items]);
    }),
    snapshot: () => [...items],
    push: next => { items = next; notify([...items]); },
    fail: error => fail(error),
  };
  return repository;
}
function event(id, title, overrides = {}) {
  return { ...createSchedule({ ...newScheduleDraft(dateKey()), title, ...overrides }, { uid: 'tester', now: Date.now() - 86400000 }), id };
}
async function render(repository, uid = 'tester') {
  await act(async () => root.render(<CalendarMemo uid={uid} repository={repository} />));
}
function button(text, within = container) {
  return [...within.querySelectorAll('button')].find(item => item.getAttribute('aria-label') === text || item.textContent === text);
}
function field(text) {
  const label = [...container.querySelectorAll('label')].find(item => item.firstElementChild?.textContent === text || item.textContent === text);
  return label?.querySelector('input,select,textarea');
}
async function click(target) { expect(target).toBeTruthy(); await act(async () => target.click()); }
async function change(target, value) {
  expect(target).toBeTruthy();
  await act(async () => Simulate.change(target, { target: { value } }));
}
async function submit() { await act(async () => container.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))); }
function dateButton(date) { return container.querySelector(`[data-calendar-date="${date}"]`); }
function pickedDates() { return [...container.querySelectorAll('[data-calendar-date][aria-pressed="true"]')].map(item => item.getAttribute('data-calendar-date')); }
function visibleDates() { return [...container.querySelectorAll('[data-calendar-date]')].map(item => item.getAttribute('data-calendar-date')); }
async function goToMonth(date) {
  const current = visibleDates()[0];
  if (current.slice(0, 7) === date.slice(0, 7)) return;
  await click(button('選擇月份'));
  const target = date.slice(0, 7);
  for (let attempts = 0; attempts < 21 && !container.querySelector(`[data-calendar-month="${target}"]`); attempts += 1) {
    const first = container.querySelector('[data-calendar-month]').getAttribute('data-calendar-month');
    await click(button(target < first ? '較早月份' : '較新月份'));
  }
  await click(container.querySelector(`[data-calendar-month="${target}"]`));
}
async function moveMonth(offset) {
  const [year, month] = visibleDates()[0].split('-').map(Number);
  await goToMonth(dateKey(new Date(year, month - 1 + offset, 1)));
}
async function openAgenda() { if (button('排程').getAttribute('aria-expanded') !== 'true') await click(button('排程')); }
async function startTask(title, dates = [dateKey()]) {
  await click(button('任務'));
  await change(field('事項'), title);
  for (const date of dates) { await goToMonth(date); await click(dateButton(date)); }
}
function expectNoScheduleWrite(repo) {
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
  expect(repo.applyCalendarLeaveChanges).not.toHaveBeenCalled();
}
function dayPopover() { return document.querySelector('[data-calendar-day-popover]'); }
function setViewportWidth(width) { Object.defineProperty(window, 'innerWidth', { configurable: true, value: width }); }
async function openDayPopover(repo, date = dateKey()) {
  await render(repo);
  const anchor = dateButton(date);
  // JSDOM does not lay out elements; supply a visible synthetic date rectangle.
  anchor.getBoundingClientRect = () => ({ x: 100, y: 150, left: 100, top: 150, right: 140, bottom: 196, width: 40, height: 46 });
  await click(anchor);
  expect(dayPopover()).not.toBeNull();
  return dayPopover();
}
async function saveCustomDuration(minutes) {
  await change(field('時長'), 'custom');
  await change(field('自訂分鐘'), String(minutes));
  await click(button('儲存常用時長'));
}

test('calendar marks today and saved dates while the opened all-month list stays independent of selection', async () => {
  const repo = memoryRepository([event('one', 'Morning meeting')]);
  await render(repo);
  const today = container.querySelector(`[data-calendar-date="${dateKey()}"]`);
  expect(today.getAttribute('aria-pressed')).toBe('true');
  expect(today.getAttribute('aria-current')).toBe('date');
  const todayNumber = today.querySelector(`.${calendarStyles.dayNumber}`);
  expect(todayNumber.tagName).toBe('SPAN');
  expect(todayNumber.textContent).toBe(String(Number(dateKey().slice(-2))));
  expect(today.classList.contains(calendarStyles.today)).toBe(true);
  expect(today.querySelector('[aria-label="有事項"]')).toBeNull();
  const another = [...container.querySelectorAll('[data-calendar-date]')].find(item => item !== today);
  await click(another);
  expect(another.getAttribute('aria-pressed')).toBe('true');
  expect(today.getAttribute('aria-current')).toBe('date');
  expect(today.querySelector(`.${calendarStyles.dayNumber}`)).toBe(todayNumber);
  expect(container.querySelector('[data-schedule-id="one"]')).toBeNull();
  await openAgenda();
  expect(container.querySelector('[data-schedule-id="one"]')).not.toBeNull();
  expect(container.querySelector('[data-schedule-id="one"]').textContent).toContain(dateKey().replaceAll('-', '/'));
  const title = button('選擇月份').textContent;
  await moveMonth(1);
  expect(button('選擇月份').textContent).not.toBe(title);
  expect(container.querySelector('[data-schedule-id="one"]')).not.toBeNull();
  await moveMonth(-1);
  expect(button('選擇月份').textContent).toBe(title);
  expect(repo.subscribeCalendar).toHaveBeenCalledTimes(1);
  expect(container.querySelector('[data-notifications]').getAttribute('data-preview')).toBe('true');
});

test('browsing saved leave and task dates uses the neutral selection class without an animated number', async () => {
  const month = dateKey().slice(0, 7);
  const dates = [1, 2, 3].map(day => `${month}-${String(day).padStart(2, '0')}`).filter(date => date !== dateKey()).slice(0, 2);
  const repo = memoryRepository([
    event('leave', 'Day off', { date: dates[0], type: 'leave', allDay: true }),
    event('task', 'Read a book', { date: dates[1] }),
  ]);
  await render(repo);
  for (const [index, date] of dates.entries()) {
    const day = dateButton(date);
    await click(day);
    expect(day.getAttribute('aria-pressed')).toBe('true');
    expect(day.classList.contains(calendarStyles.browseSelected)).toBe(true);
    expect(day.classList.contains(index === 0 ? calendarStyles.leaveDay : calendarStyles.taskDay)).toBe(true);
    const number = day.querySelector(`.${calendarStyles.dayNumber}`);
    expect(number.textContent).toBe(String(Number(date.slice(-2))));
    expect(number.classList.contains(calendarStyles.pickedNumber)).toBe(false);
    expect(day.querySelector('[aria-label="有事項"]')).not.toBeNull();
  }
  expect(dateButton(dates[0]).classList.contains(calendarStyles.browseSelected)).toBe(false);
  expect(container.querySelector(`.${calendarStyles.pickedNumber}`)).toBeNull();
  expectNoScheduleWrite(repo);
});

test('today hides its saved-item dot but retains its large-number class, neutral selection and day preview', async () => {
  const otherDate = `${dateKey().slice(0, 7)}-${dateKey().endsWith('-01') ? '02' : '01'}`;
  const repo = memoryRepository([
    event('today-task', 'Today task'),
    event('today-leave', 'Today leave', { type: 'leave', allDay: true }),
    event('other-task', 'Another day task', { date: otherDate }),
  ]);
  const card = await openDayPopover(repo);
  const today = dateButton(dateKey());
  const number = today.querySelector(`.${calendarStyles.dayNumber}`);
  expect(today.getAttribute('aria-current')).toBe('date');
  expect(today.getAttribute('aria-pressed')).toBe('true');
  expect(today.classList.contains(calendarStyles.today)).toBe(true);
  expect(today.classList.contains(calendarStyles.browseSelected)).toBe(true);
  expect(today.classList.contains(calendarStyles.mixedDay)).toBe(true);
  expect(today.getAttribute('data-calendar-day-type')).toBe('mixed');
  expect(number.textContent).toBe(String(Number(dateKey().slice(-2))));
  expect(number.classList.contains(calendarStyles.pickedNumber)).toBe(false);
  expect(today.querySelector('[aria-label="有事項"]')).toBeNull();
  expect(card.querySelectorAll('[data-day-schedule-id]')).toHaveLength(2);
  expect(card.querySelector('[data-day-schedule-id="today-task"]')).not.toBeNull();
  expect(card.querySelector('[data-day-schedule-id="today-leave"]')).not.toBeNull();
  expect(dateButton(otherDate).querySelector('[aria-label="有事項"]')).not.toBeNull();
  await click(dateButton(otherDate));
  expect(today.getAttribute('aria-current')).toBe('date');
  expect(today.querySelector(`.${calendarStyles.dayNumber}`)).toBe(number);
  expect(today.querySelector('[aria-label="有事項"]')).toBeNull();
  expect(dateButton(otherDate).querySelector('[aria-label="有事項"]')).not.toBeNull();
  expectNoScheduleWrite(repo);
});

test.each(['休假', '任務'])('%s date selection animates only the selected number and removes the class on deselection', async type => {
  const repo = memoryRepository(); await render(repo);
  await click(button(type));
  const today = dateButton(dateKey());
  const number = today.querySelector(`.${calendarStyles.dayNumber}`);
  expect(number.classList.contains(calendarStyles.pickedNumber)).toBe(false);
  await click(today);
  expect(today.getAttribute('aria-pressed')).toBe('true');
  expect(today.getAttribute('aria-current')).toBe('date');
  expect(today.classList.contains(calendarStyles.browseSelected)).toBe(false);
  expect(today.classList.contains(type === '休假' ? calendarStyles.draftLeaveDay : calendarStyles.taskDay)).toBe(true);
  expect(today.querySelector(`.${calendarStyles.dayNumber}`)).toBe(number);
  expect(number.classList.contains(calendarStyles.pickedNumber)).toBe(true);
  expect(today.querySelector(`.${calendarStyles.tick}`).textContent).toBe('✓');
  expect(today.querySelector('[aria-label="有事項"]')).toBeNull();
  await click(today);
  expect(today.getAttribute('aria-pressed')).toBe('false');
  expect(today.getAttribute('aria-current')).toBe('date');
  expect(today.querySelector(`.${calendarStyles.dayNumber}`)).toBe(number);
  expect(number.classList.contains(calendarStyles.pickedNumber)).toBe(false);
  expect(today.querySelector(`.${calendarStyles.tick}`)).toBeNull();
  expect(today.querySelector('[aria-label="有事項"]')).toBeNull();
  expect(today.classList.contains(calendarStyles.browseSelected)).toBe(false);
  expectNoScheduleWrite(repo);
});

test('creates multiple schedules on the same date through separate batches with default reminders', async () => {
  const repo = memoryRepository(); await render(repo);
  for (const [title, time, duration] of [['Morning review', '09:15', '30'], ['Afternoon planning', '14:00', '90']]) {
    await click(button('任務'));
    expect(pickedDates()).toEqual([]);
    expect(button('確定').disabled).toBe(true);
    expect(field('事項').tagName).toBe('TEXTAREA');
    expect(field('事項').maxLength).toBe(100);
    expect([...field('時長').options].map(option => option.value)).toEqual(['15','30','60','90','120','240','480','custom']);
    expect(field('開始').value).toBe('09:00');
    await change(field('事項'), title); await change(field('開始'), time); await change(field('時長'), duration);
    await click(dateButton(dateKey())); await submit();
  }
  await openAgenda();
  expect(container.querySelectorAll('[data-schedule-id]')).toHaveLength(2);
  expect(repo.snapshot().map(item => item.title)).toEqual(['Morning review', 'Afternoon planning']);
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(2);
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  expect(repo.saveCalendarSchedules.mock.calls[0]).toEqual(['tester', [expect.objectContaining({ date: dateKey(), time: '09:15', durationMinutes: 30, reminders: [1440, 120] })]]);
  expect(container.textContent).toContain('09:15–09:45');
});

test('new tasks start without dates and cannot submit until a date is selected', async () => {
  const repo = memoryRepository(); await render(repo);
  await click(button('任務')); await change(field('事項'), 'Plan the week');
  expect(pickedDates()).toEqual([]);
  expect(dateButton(dateKey()).getAttribute('aria-current')).toBe('date');
  expect(button('任務').getAttribute('aria-pressed')).toBe('true');
  expect(button('確定').disabled).toBe(true);
  await submit();
  expect(container.querySelector('[role="alert"]').textContent).toBe('請選擇日期');
  expectNoScheduleWrite(repo);
  await click(dateButton(dateKey()));
  expect(button('確定').disabled).toBe(false);
  await click(dateButton(dateKey()));
  expect(button('確定').disabled).toBe(true);
  expect(field('事項').value).toBe('Plan the week');
});

test('two rapid clicks on the same date in one React batch cancel selection without writing', async () => {
  const repo = memoryRepository(); await render(repo);
  await click(button('任務')); await change(field('事項'), 'Keep this draft');
  const day = dateButton(dateKey());
  await act(async () => { day.click(); day.click(); });
  expect(pickedDates()).toEqual([]);
  expect(day.getAttribute('aria-pressed')).toBe('false');
  expect(button('確定').disabled).toBe(true);
  expect(field('事項').value).toBe('Keep this draft');
  expectNoScheduleWrite(repo);
  await submit();
  expect(container.querySelector('[role="alert"]').textContent).toBe('請選擇日期');
  expectNoScheduleWrite(repo);
});

test('date toggles preserve the draft and commit distinct selected dates in one batch', async () => {
  const repo = memoryRepository(); await render(repo);
  const [first, second, third] = visibleDates();
  await startTask('Language practice', [third, first, second]);
  await change(field('開始'), '18:30'); await change(field('時長'), '90');
  await click(dateButton(second)); await click(dateButton(second)); await click(dateButton(third));
  expect(pickedDates()).toEqual([first, second]);
  expect(field('事項').value).toBe('Language practice');
  expect(field('開始').value).toBe('18:30');
  expect(field('時長').value).toBe('90');
  await submit();
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedules.mock.calls[0]).toEqual(['tester', [
    expect.objectContaining({ date: first, title: 'Language practice', type: 'event', time: '18:30', durationMinutes: 90, reminders: [1440, 120] }),
    expect.objectContaining({ date: second, title: 'Language practice', type: 'event', time: '18:30', durationMinutes: 90, reminders: [1440, 120] }),
  ]]);
  expect(new Set(repo.snapshot().map(item => item.id)).size).toBe(2);
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  expect(container.querySelector('[role="status"]').textContent).toBe('已儲存 2 天');
});

test.each([375, 1440].flatMap(width => [['任務', 'event'], ['休假', 'leave']].map(([label, type]) => [width, label, type])))('%ipx %s multi-selection toggles individual dates across a year boundary and saves only the remaining dates once', async (width, label, type) => {
  setViewportWidth(width);
  const repo = memoryRepository(); await render(repo);
  await click(button(label));
  const selectedAcrossMonths = () => [...container.querySelectorAll('[data-calendar-selection] button[aria-label^="移除所選 "]')]
    .map(node => node.getAttribute('aria-label').slice('移除所選 '.length));
  const assertTaskDraft = () => {
    if (type !== 'event') return;
    expect(field('事項').value).toBe('Cross-year language practice');
    expect(field('開始').value).toBe('19:45');
    expect(field('自訂分鐘').value).toBe('75');
  };
  if (type === 'event') {
    await change(field('事項'), 'Cross-year language practice');
    await change(field('開始'), '19:45');
    await change(field('時長'), 'custom');
    await change(field('自訂分鐘'), '75');
  }
  expect(button('確定').disabled).toBe(true);
  await submit();
  expectNoScheduleWrite(repo);
  const [first, excluded, third] = ['2026-12-30', '2026-12-31', '2027-01-01'];
  await goToMonth(first);
  await click(dateButton(first)); await click(dateButton(excluded));
  await goToMonth(third); await click(dateButton(third));
  expect(selectedAcrossMonths()).toEqual([first, excluded, third]);
  if (type === 'event') {
    await click(button(label));
    expect(selectedAcrossMonths()).toEqual([first, excluded, third]);
  }
  assertTaskDraft();
  await goToMonth(excluded); await click(dateButton(excluded));
  expect(dateButton(excluded).getAttribute('aria-pressed')).toBe('false');
  expect(selectedAcrossMonths()).toEqual([first, third]);
  assertTaskDraft();
  await click(dateButton(first));
  await goToMonth(third); await click(dateButton(third));
  expect(selectedAcrossMonths()).toEqual([]);
  expect(button('確定').disabled).toBe(true);
  await submit();
  expectNoScheduleWrite(repo);
  assertTaskDraft();
  await click(dateButton(third));
  await goToMonth(first); await click(dateButton(first));
  if (type === 'event') await click(button(label));
  expect(selectedAcrossMonths()).toEqual([first, third]);
  assertTaskDraft();
  await submit();
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  const [uid, inputs] = repo.saveCalendarSchedules.mock.calls[0];
  expect(uid).toBe('tester');
  expect(inputs.map(input => input.date)).toEqual([first, third]);
  for (const input of inputs) {
    expect(input).toMatchObject(type === 'event'
      ? { type: 'event', title: 'Cross-year language practice', allDay: false, time: '19:45', durationMinutes: 75 }
      : { type: 'leave', title: '休假', allDay: true });
  }
  expect(repo.snapshot().map(item => item.date)).toEqual([first, third]);
  expect(new Set(repo.snapshot().map(item => item.id)).size).toBe(2);
});

test('reselecting a mode retains its draft and changing type retains selected dates', async () => {
  const repo = memoryRepository(); await render(repo);
  const dates = visibleDates().slice(0, 2);
  await startTask('A planned break', dates);
  await change(field('開始'), '11:30'); await change(field('時長'), 'custom'); await change(field('自訂分鐘'), '75');
  await click(button('任務'));
  expect(pickedDates()).toEqual(dates);
  expect(field('事項').value).toBe('A planned break');
  expect(field('自訂分鐘').value).toBe('75');
  await click(button('休假'));
  expect(pickedDates()).toEqual(dates);
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(field('開始')).toBeUndefined();
  expect(field('時長')).toBeUndefined();
  await click(button('任務'));
  expect(pickedDates()).toEqual(dates);
  expect(field('事項').value).toBe('A planned break');
  expect(field('開始').value).toBe('11:30');
  expect(field('自訂分鐘').value).toBe('75');
  expectNoScheduleWrite(repo);
});

test('selections survive month and year changes and are capped at 62 distinct dates', async () => {
  const repo = memoryRepository(); await render(repo);
  await click(button('休假')); await goToMonth('2026-12-01');
  const december = visibleDates();
  for (const date of december) await click(dateButton(date));
  await moveMonth(1);
  expect(button('選擇月份').textContent).toBe('2027 年 1 月');
  const january = visibleDates();
  for (const date of january) await click(dateButton(date));
  expect(container.querySelector('[data-calendar-selection]').querySelectorAll('[aria-label^="移除所選 "]')).toHaveLength(62);
  await moveMonth(1); await click(dateButton('2027-02-01'));
  expect(dateButton('2027-02-01').getAttribute('aria-pressed')).toBe('false');
  expect(container.querySelector('[role="alert"]').textContent).toBe('每次最多選擇 62 天');
  await moveMonth(-1); expect(pickedDates()).toEqual(january);
  await moveMonth(-1); expect(pickedDates()).toEqual(december);
  await submit();
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  const inputs = repo.saveCalendarSchedules.mock.calls[0][1];
  expect(inputs.map(input => input.date)).toEqual([...december, ...january]);
  expect(inputs.every(input => input.type === 'leave' && input.title === '休假' && input.allDay)).toBe(true);
});

test('the opened schedule list is chronological and includes dates and times from every month', async () => {
  const first = `${dateKey().slice(0, 7)}-01`, second = `${dateKey().slice(0, 7)}-02`;
  const current = new Date();
  const following = dateKey(new Date(current.getFullYear(), current.getMonth() + 1, 1));
  const repo = memoryRepository([
    event('later', 'Later task', { date: second, time: '16:00' }),
    event('next-month', 'Not in this month', { date: following }),
    event('early', 'First task', { date: first, time: '08:00', durationMinutes: 30 }),
    event('leave', 'Day off', { date: second, type: 'leave', allDay: true }),
  ]);
  await render(repo);
  await openAgenda();
  const rows = [...container.querySelectorAll('[data-schedule-id]')];
  expect(rows.map(row => row.getAttribute('data-schedule-id'))).toEqual(['early', 'leave', 'later', 'next-month']);
  expect(rows[0].textContent).toContain(first.replaceAll('-', '/'));
  expect(rows[0].textContent).toContain('08:00–08:30');
  expect(rows[1].textContent).toContain(second.replaceAll('-', '/'));
  expect(rows[1].textContent).toContain('全天 · 00:00–24:00');
  await click(dateButton(second));
  expect(container.querySelectorAll('[data-schedule-id]')).toHaveLength(4);
  await moveMonth(1);
  expect([...container.querySelectorAll('[data-schedule-id]')].map(row => row.getAttribute('data-schedule-id'))).toEqual(['early', 'leave', 'later', 'next-month']);
});

test('new leave has no all-day control and toggled multi-selection saves only the chosen dates as all-day leave', async () => {
  const repo = memoryRepository(); await render(repo);
  await click(button('休假'));
  expect(pickedDates()).toEqual([]);
  expect(button('休假').getAttribute('aria-pressed')).toBe('true');
  expect(button('任務').getAttribute('aria-pressed')).toBe('false');
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(field('開始')).toBeUndefined();
  expect(field('時長')).toBeUndefined();
  expect(field('事項')).toBeUndefined();
  expect(button('確定').disabled).toBe(true);
  const [first, excluded, third] = visibleDates();
  await click(dateButton(third));
  await click(dateButton(excluded));
  await click(dateButton(first));
  expect(pickedDates()).toEqual([first, excluded, third]);
  await click(dateButton(excluded));
  expect(dateButton(excluded).getAttribute('aria-pressed')).toBe('false');
  expect(dateButton(excluded).classList.contains(calendarStyles.draftLeaveDay)).toBe(false);
  expect(dateButton(first).classList.contains(calendarStyles.draftLeaveDay)).toBe(true);
  expect(dateButton(third).classList.contains(calendarStyles.draftLeaveDay)).toBe(true);
  expect(dateButton(first).hasAttribute('data-calendar-day-type')).toBe(false);
  expect(dateButton(third).hasAttribute('data-calendar-day-type')).toBe(false);
  expect(pickedDates()).toEqual([first, third]);
  expectNoScheduleWrite(repo);
  await submit();
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  const inputs = repo.saveCalendarSchedules.mock.calls[0][1];
  expect(inputs.map(item => item.date)).toEqual([first, third]);
  expect(inputs.every(item => item.title === '休假' && item.type === 'leave' && item.allDay)).toBe(true);
  expect(repo.snapshot()).toHaveLength(2);
  expect(repo.snapshot().every(item => item.allDay && item.time === '00:00')).toBe(true);
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  await openAgenda();
  expect(container.textContent).toContain('全天 · 00:00–24:00');
});

test.each([375, 1440].flatMap(width => ['form', 'top'].map(method => [width, method])))('%ipx leave selection stays a green draft until %s confirmation and then becomes a saved plan', async (width, method) => {
  setViewportWidth(width);
  const repo = memoryRepository(); await render(repo);
  await click(button('休假'));
  const dates = visibleDates().slice(1, 4);
  for (const date of dates) await click(dateButton(date));
  await click(dateButton(dates[1]));
  for (const date of [dates[0], dates[2]]) {
    const day = dateButton(date);
    expect(day.getAttribute('aria-pressed')).toBe('true');
    expect(day.getAttribute('data-calendar-draft-type')).toBe('leave');
    expect(day.classList.contains(calendarStyles.draftLeaveDay)).toBe(true);
    expect(day.hasAttribute('data-calendar-day-type')).toBe(false);
    expect(day.querySelector('[aria-label="有事項"]')).toBeNull();
  }
  expect(dateButton(dates[1]).hasAttribute('data-calendar-draft-type')).toBe(false);
  expect(repo.snapshot()).toEqual([]);
  expect(container.querySelector('[data-calendar-events]')).toBeNull();
  expectNoScheduleWrite(repo);
  expect(container.querySelector('[data-calendar-selection]').getAttribute('aria-label')).toBe('已選日期');
  expect(container.querySelector('form').getAttribute('aria-description')).toContain('提醒');
  expect(container.querySelector('form').textContent).not.toMatch(/選擇日期|已選\s*\d+\s*天/);
  if (method === 'form') await submit();
  else await click(button('休假'));
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  expect(repo.saveCalendarSchedules.mock.calls[0][1].map(input => input.date)).toEqual([dates[0], dates[2]]);
  expect(container.querySelector('form')).toBeNull();
  expect(button('休假').getAttribute('aria-pressed')).toBe('false');
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  for (const date of [dates[0], dates[2]]) {
    expect(dateButton(date).getAttribute('data-calendar-day-type')).toBe('leave');
    expect(dateButton(date).hasAttribute('data-calendar-draft-type')).toBe(false);
  }
  await openAgenda();
  expect(container.querySelectorAll('[data-schedule-id]')).toHaveLength(2);
});

test.each([375, 1440])('%ipx pressing active leave without selected dates closes the editor without saving', async width => {
  setViewportWidth(width);
  const repo = memoryRepository(); await render(repo);
  await click(button('休假'));
  expect(container.querySelector('form')).not.toBeNull();
  expect(button('確定').disabled).toBe(true);
  expect(container.querySelector('[data-calendar-selection]')).toBeNull();
  await click(button('休假'));
  expect(container.querySelector('form')).toBeNull();
  expect(button('休假').getAttribute('aria-pressed')).toBe('false');
  expect(container.querySelector('[data-calendar-events]')).toBeNull();
  expect(repo.snapshot()).toEqual([]);
  expectNoScheduleWrite(repo);
});

test.each([375, 1440])('%ipx a failed top leave confirmation retains its draft dates and retries the same batch', async width => {
  setViewportWidth(width);
  const repo = memoryRepository();
  repo.saveCalendarSchedules.mockRejectedValueOnce(new Error('Synthetic private backend detail'));
  await render(repo); await click(button('休假'));
  const dates = visibleDates().slice(1, 3);
  for (const date of dates) await click(dateButton(date));
  await click(button('休假'));
  expect(container.querySelector('form')).not.toBeNull();
  expect(pickedDates()).toEqual(dates);
  expect(button('休假').getAttribute('aria-pressed')).toBe('true');
  expect(button('休假').disabled).toBe(false);
  expect(repo.snapshot()).toEqual([]);
  expect(container.querySelector('[data-calendar-events]')).toBeNull();
  expect(container.querySelector('[role="alert"]').textContent).toBe('儲存失敗，請再試一次');
  expect(container.textContent).not.toContain('backend detail');
  for (const date of dates) {
    expect(dateButton(date).getAttribute('data-calendar-draft-type')).toBe('leave');
    expect(dateButton(date).hasAttribute('data-calendar-day-type')).toBe(false);
  }
  await click(button('休假'));
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(2);
  expect(repo.saveCalendarSchedules.mock.calls[1]).toEqual(repo.saveCalendarSchedules.mock.calls[0]);
  expect(repo.snapshot().map(item => item.date)).toEqual(dates);
  expect(container.querySelector('form')).toBeNull();
});

test.each([375, 1440])('%ipx double-clicking top leave confirmation starts one write and closes the form once it completes', async width => {
  setViewportWidth(width);
  const repo = memoryRepository();
  const persist = repo.saveCalendarSchedules.getMockImplementation();
  let finish;
  const gate = new Promise(resolve => { finish = resolve; });
  repo.saveCalendarSchedules.mockImplementation(async (...args) => { await gate; return persist(...args); });
  await render(repo); await click(button('休假'));
  const dates = visibleDates().slice(1, 3);
  for (const date of dates) await click(dateButton(date));
  const top = button('休假');
  await act(async () => { top.click(); top.click(); });
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.snapshot()).toEqual([]);
  expect(container.querySelector('fieldset').disabled).toBe(true);
  expect(top.disabled).toBe(true);
  await act(async () => finish());
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.snapshot().map(item => item.date)).toEqual(dates);
  expect(container.querySelector('form')).toBeNull();
});

test('editing saved all-day leave retains its all-day semantics without an all-day control', async () => {
  const original = event('existing-leave', '休假', { type: 'leave', allDay: true });
  const repo = memoryRepository([original]); await render(repo); await openAgenda();
  await click(button('修改 休假'));
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(field('開始')).toBeUndefined();
  expect(field('時長')).toBeUndefined();
  await change(field('事項'), 'Annual leave');
  await submit();
  expect(repo.snapshot()).toHaveLength(1);
  expect(repo.snapshot()[0]).toMatchObject({ id: original.id, title: 'Annual leave', type: 'leave', allDay: true, time: '00:00', startsAtMs: original.startsAtMs, endsAtMs: original.endsAtMs });
  expect(repo.saveCalendarSchedule).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
});

test('editing existing timed leave preserves its original time and duration without silently turning it into all-day leave', async () => {
  const original = event('timed-leave', 'Afternoon leave', { type: 'leave', allDay: false, time: '13:30', durationMinutes: 120 });
  const repo = memoryRepository([original]); await render(repo); await openAgenda();
  await click(button('修改 Afternoon leave'));
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(field('開始').value).toBe('13:30');
  expect(field('時長').value).toBe('120');
  await change(field('事項'), 'Updated afternoon leave');
  await submit();
  expect(repo.snapshot()).toHaveLength(1);
  expect(repo.snapshot()[0]).toMatchObject({ id: original.id, title: 'Updated afternoon leave', type: 'leave', allDay: false, time: '13:30', durationMinutes: 120,
    startsAtMs: original.startsAtMs, endsAtMs: original.endsAtMs });
  expect(repo.saveCalendarSchedule).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
});

test('edits a custom duration in place and preserves the schedule id', async () => {
  const repo = memoryRepository([event('existing', 'Workshop', { durationMinutes: 75 })]); await render(repo);
  await openAgenda();
  await click(button('編輯 Workshop'));
  expect(field('時長').value).toBe('custom'); expect(field('自訂分鐘').value).toBe('75');
  await change(field('事項'), 'Updated workshop'); await change(field('自訂分鐘'), '105'); await submit();
  expect(repo.saveCalendarSchedule.mock.calls[0][2]).toBe('existing');
  expect(repo.snapshot()).toHaveLength(1);
  expect(repo.snapshot()[0]).toMatchObject({ title: 'Updated workshop', durationMinutes: 105 });
  expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
});

test('editing can move a schedule to another month while retaining its id and creation time', async () => {
  const original = event('existing', 'Workshop', { durationMinutes: 75 });
  const repo = memoryRepository([original]); await render(repo);
  await openAgenda();
  await click(button('修改 Workshop'));
  expect(pickedDates()).toEqual([original.date]);
  await click(dateButton(original.date));
  expect(button('確定').disabled).toBe(true);
  await moveMonth(1);
  const nextDates = visibleDates().slice(0, 2);
  await click(dateButton(nextDates[0])); await click(dateButton(nextDates[1]));
  expect(pickedDates()).toEqual([nextDates[1]]);
  expect(field('事項').value).toBe('Workshop');
  await submit();
  expect(repo.saveCalendarSchedule).toHaveBeenCalledWith('tester', expect.objectContaining({ date: nextDates[1], title: 'Workshop' }), 'existing');
  expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
  expect(repo.snapshot()).toHaveLength(1);
  expect(repo.snapshot()[0]).toMatchObject({ id: original.id, createdAtMs: original.createdAtMs, date: nextDates[1] });
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  expect(pickedDates()).toEqual([nextDates[1]]);
  await openAgenda();
  expect(container.querySelector('[data-schedule-id="existing"]').textContent).toContain(nextDates[1].replaceAll('-', '/'));
});

test('an unfinished draft disables list edits and deletion; cancel discards selections without writing', async () => {
  const repo = memoryRepository([event('existing', 'Workshop')]); await render(repo);
  await startTask('Unsaved task', visibleDates().slice(0, 2));
  await openAgenda();
  for (const label of ['編輯 Workshop', '修改 Workshop', '刪除 Workshop', '編輯備忘']) expect(button(label).disabled).toBe(true);
  await click(button('修改 Workshop'));
  expect(field('事項').value).toBe('Unsaved task');
  await click(button('取消', container.querySelector('form')));
  expect(container.querySelector('form')).toBeNull();
  expect(button('修改 Workshop').disabled).toBe(false);
  expectNoScheduleWrite(repo);
  await click(button('任務'));
  expect(pickedDates()).toEqual([]);
  expect(field('事項').value).toBe('');
});

test('delete requires confirmation and cancel keeps the schedule', async () => {
  const repo = memoryRepository([event('existing', 'Workshop')]); await render(repo);
  await openAgenda();
  await click(button('刪除 Workshop'));
  expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  const confirmation = container.querySelector('[role="alertdialog"]');
  expect(confirmation.textContent).toContain('Workshop');
  await click(button('取消', confirmation));
  expect(repo.snapshot()).toHaveLength(1);
  await click(button('刪除 Workshop')); await click(button('確認刪除'));
  expect(repo.deleteCalendarSchedule).toHaveBeenCalledWith('tester', 'existing');
  expect(container.querySelector('[data-schedule-id]')).toBeNull();
});

test('legacy memo remains editable and a live snapshot cannot overwrite unsaved typing', async () => {
  const legacy = { id: `tester_${dateKey()}`, userId: 'tester', date: dateKey(), text: 'Original legacy memo\nSecond line' };
  const repo = memoryRepository([legacy, event('existing', 'Workshop')]); await render(repo);
  expect(container.textContent).toContain(legacy.text);
  await click(button('編輯當日備忘'));
  const area = container.querySelector('textarea'); expect(area.value).toBe(legacy.text);
  await change(area, 'Edited legacy memo');
  await act(async () => repo.push([...repo.snapshot(), event('new', 'Another event')]));
  expect(container.querySelector('textarea').value).toBe('Edited legacy memo');
  await submit();
  expect(repo.saveLegacyMemo).toHaveBeenCalledWith('tester', dateKey(), 'Edited legacy memo');
  expect(repo.snapshot().filter(item => item.kind === 'schedule')).toHaveLength(2);
  expect(container.textContent).toContain('Edited legacy memo');
});

test('a new schedule does not migrate, overwrite or erase the existing legacy memo', async () => {
  const legacy = { id: 'legacy', userId: 'tester', date: dateKey(), text: 'Keep this unchanged' };
  const repo = memoryRepository([legacy]); await render(repo);
  await startTask('New appointment'); await submit();
  expect(repo.snapshot().find(item => item.id === 'legacy')).toEqual(legacy);
  expect(repo.saveLegacyMemo).not.toHaveBeenCalled();
});

test('failed batches retain every selected date and draft and allow a safe retry', async () => {
  const repo = memoryRepository(); repo.saveCalendarSchedules.mockRejectedValueOnce(new Error('Sensitive backend detail')); await render(repo);
  const dates = visibleDates().slice(0, 2);
  await startTask('Keep my draft', dates); await submit();
  expect(field('事項').value).toBe('Keep my draft');
  expect(pickedDates()).toEqual(dates);
  expect(repo.snapshot()).toEqual([]);
  expect(container.querySelector('[role="alert"]').textContent).toBe('儲存失敗，請再試一次');
  expect(container.textContent).not.toContain('Sensitive');
  expect(button('確定').disabled).toBe(false);
  await submit();
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(2);
  expect(repo.saveCalendarSchedules.mock.calls[1]).toEqual(repo.saveCalendarSchedules.mock.calls[0]);
  expect(repo.snapshot()).toHaveLength(2);
  expect(container.querySelector('form')).toBeNull();
});

test('invalid custom duration does not call the repository', async () => {
  const repo = memoryRepository(); await render(repo);
  await startTask('Validation'); await change(field('時長'), 'custom'); await change(field('自訂分鐘'), '0'); await submit();
  expectNoScheduleWrite(repo);
  expect(container.querySelector('[role="alert"]').textContent).toBe('時長限 1–10080 分鐘');
});

test('a nonexistent daylight-saving time in any selected date rejects the complete batch before writing', async () => {
  const draft = { ...newScheduleDraft('2026-03-08'), date: '2026-03-08', time: '02:30', timeZone: 'America/New_York' };
  newScheduleDraft.mockReturnValueOnce(draft);
  const repo = memoryRepository(); await render(repo);
  await startTask('Spring meeting', ['2026-03-07', '2026-03-08']); await submit();
  expectNoScheduleWrite(repo);
  expect(container.querySelector('[role="alert"]').textContent).toBe('此時間因夏令時間不存在，請另選時間');
  expect(field('事項').value).toBe('Spring meeting');
  expect(pickedDates()).toEqual(['2026-03-07', '2026-03-08']);
  expect(repo.snapshot()).toEqual([]);
  await change(field('開始'), '03:30'); await submit();
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedules.mock.calls[0][1].map(input => input.date)).toEqual(['2026-03-07', '2026-03-08']);
});

test('invalid name and time receive specific local validation without a storage write', async () => {
  const repo = memoryRepository(); await render(repo);
  await startTask('   '); await submit();
  expect(container.querySelector('[role="alert"]').textContent).toBe('名稱限 1–100 字');
  await change(field('事項'), 'Meeting'); await change(field('開始'), '25:00'); await submit();
  expect(container.querySelector('[role="alert"]').textContent).toBe('請選擇有效日期與時間');
  expectNoScheduleWrite(repo);
});

test('unknown local validation errors do not expose raw internals', async () => {
  newScheduleDraft.mockReturnValueOnce({ ...newScheduleDraft(dateKey()), timeZone: 'Invalid/Private-Internal' });
  const repo = memoryRepository(); await render(repo);
  await startTask('Meeting'); await submit();
  expectNoScheduleWrite(repo);
  expect(container.querySelector('[role="alert"]').textContent).toBe('請檢查日期與時間');
  expect(container.textContent).not.toContain('Private-Internal');
});

test('rapid submits create one write and disable editing until the write finishes', async () => {
  const repo = memoryRepository();
  let complete;
  repo.saveCalendarSchedules.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  await render(repo);
  await startTask('Only once');
  await act(async () => {
    const form = container.querySelector('form');
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
  expect(container.querySelector('fieldset').disabled).toBe(true);
  expect(button('選擇月份').disabled).toBe(true);
  expect(button('任務').disabled).toBe(true);
  expect(button('休假').disabled).toBe(true);
  expect([...container.querySelectorAll('[data-calendar-date]')].every(item => item.disabled)).toBe(true);
  await act(async () => complete(['new-id']));
  expect(container.querySelector('form')).toBeNull();
});

test('switching users removes stale items and drafts and unsubscribes the old listener', async () => {
  const first = memoryRepository([event('first', 'Private appointment')]); await render(first);
  await startTask('Private unsaved draft', visibleDates().slice(0, 2));
  const second = memoryRepository(); await render(second, 'other');
  expect(first.unsubscribe).toHaveBeenCalledTimes(1);
  expect(container.textContent).not.toContain('Private appointment');
  expect(container.querySelector('form')).toBeNull();
  expect(button('休假').getAttribute('aria-pressed')).toBe('false');
  expect(button('任務').getAttribute('aria-pressed')).toBe('false');
  await act(async () => first.push([event('stale', 'Stale private appointment')]));
  expect(container.textContent).not.toContain('Stale private');
});

test.each(['resolve', 'reject'])('an old account batch %s cannot change the new account draft or status', async outcome => {
  const first = memoryRepository(); let resolve, reject;
  first.saveCalendarSchedules.mockImplementation(() => new Promise((onResolve, onReject) => { resolve = onResolve; reject = onReject; }));
  await render(first); await startTask('First account task'); await submit();
  const second = memoryRepository(); await render(second, 'other');
  await startTask('Second account task');
  await act(async () => {
    if (outcome === 'resolve') resolve(['old-id']);
    else reject(new Error('Old account private details'));
  });
  expect(field('事項').value).toBe('Second account task');
  expect(pickedDates()).toEqual([dateKey()]);
  expect(container.querySelector('fieldset').disabled).toBe(false);
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('[role="status"]').textContent).toBe('');
  expectNoScheduleWrite(second);
  await submit();
  expect(second.saveCalendarSchedules).toHaveBeenCalledWith('other', [expect.objectContaining({ title: 'Second account task' })]);
});

test('load errors are visible and unauthenticated users cannot create or save', async () => {
  const repo = memoryRepository(); await render(repo);
  await act(async () => repo.fail(new Error('permission-denied')));
  expect(container.querySelector('[role="alert"]').textContent).toBe('無法載入日曆');
  await render(repo, null);
  expect(button('任務').disabled).toBe(true);
  expect(button('休假').disabled).toBe(true);
  expect(button('編輯備忘').disabled).toBe(true);
});

describe('calendar layout, selected-date chips and personal duration presets', () => {
  test('top-row type controls and the month picker precede opened schedules while the date grid stays below the list', async () => {
    const repo = memoryRepository([event('saved', 'Review the week', { time: '09:30', durationMinutes: 45 })]);
    await render(repo);
    await openAgenda();
    const heading = button('選擇月份');
    const events = container.querySelector('[data-calendar-events]');
    const types = container.querySelector('[aria-label="事項類型"]');
    const grid = container.querySelector('[aria-label="日期"]');
    expect(events).not.toBeNull();
    expect(heading.compareDocumentPosition(events) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(types.compareDocumentPosition(events) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(events.compareDocumentPosition(grid) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(events.querySelector('[data-schedule-id="saved"]').textContent).toMatch(/45\s*分鐘/);
    expect(button('修改 Review the week', events)).toBeTruthy();
    expect(button('刪除 Review the week', events)).toBeTruthy();
  });

  test('accessible date chips omit the redundant selection heading and count while preserving a cross-month task draft', async () => {
    const repo = memoryRepository(); await render(repo);
    const first = visibleDates()[0];
    await click(button('任務'));
    expect(container.querySelector('[data-calendar-selection]')).toBeNull();
    await change(field('事項'), 'Keep the complete draft');
    await change(field('開始'), '11:15'); await change(field('時長'), '90');
    await click(dateButton(first));
    const selector = container.querySelector('[data-calendar-selection]');
    expect(selector.getAttribute('role')).toBe('group');
    expect(selector.getAttribute('aria-label')).toBe('已選日期');
    expect(selector.compareDocumentPosition(container.querySelector('[aria-label="日期"]')) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(selector.textContent).not.toMatch(/選擇日期|已選\s*\d+\s*天/);
    expect(container.querySelector('form').textContent).not.toMatch(/選擇日期|已選\s*\d+\s*天/);
    await moveMonth(1);
    const [second, third] = visibleDates();
    await click(dateButton(second)); await click(dateButton(third));
    expect(selector.querySelectorAll('[aria-label^="移除所選 "]')).toHaveLength(3);
    for (const date of [first, second, third]) expect(button(`移除所選 ${date}`, selector)).toBeTruthy();
    await click(button(`移除所選 ${first}`, selector));
    await click(button(`移除所選 ${second}`, selector));
    expect(button(`移除所選 ${first}`, selector)).toBeUndefined();
    expect(button(`移除所選 ${second}`, selector)).toBeUndefined();
    expect(selector.querySelectorAll('[aria-label^="移除所選 "]')).toHaveLength(1);
    expect(pickedDates()).toEqual([third]);
    expect(field('事項').value).toBe('Keep the complete draft');
    expect(field('開始').value).toBe('11:15');
    expect(field('時長').value).toBe('90');
    expectNoScheduleWrite(repo);
    await submit();
    expect(repo.saveCalendarSchedules).toHaveBeenCalledWith('tester', [expect.objectContaining({ date: third, title: 'Keep the complete draft', time: '11:15', durationMinutes: 90 })]);
  });

  test.each([375, 1440].flatMap(width => ['task', 'leave'].map(type => [width, type])))('%ipx saving a cross-month %s batch keeps the current month and date without opening another view or scrolling', async (width, type) => {
    setViewportWidth(width);
    const repo = memoryRepository();
    const close = jest.fn();
    const scrollIntoView = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
    await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} onClose={close} />));
    const first = visibleDates()[4];
    const firstMonthTitle = button('選擇月份').textContent;
    if (type === 'task') {
      await startTask('Cross-month planning', [first]);
      await change(field('開始'), '10:15');
      await change(field('時長'), 'custom'); await change(field('自訂分鐘'), '75');
    } else {
      await click(button('休假')); await click(dateButton(first));
    }
    await moveMonth(1);
    const second = visibleDates()[1];
    await click(dateButton(second));
    const currentMonthTitle = button('選擇月份').textContent;
    expect(currentMonthTitle).not.toBe(firstMonthTitle);
    expect(pickedDates()).toEqual([second]);
    container.scrollTop = 164;
    scrollIntoView.mockClear();
    await submit();
    expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
    const savedDetails = type === 'task' ? { type: 'event', title: 'Cross-month planning', time: '10:15', durationMinutes: 75 } : { type, title: '休假', allDay: true };
    expect(repo.saveCalendarSchedules).toHaveBeenCalledWith('tester', [first, second].map(date => expect.objectContaining({ ...savedDetails, date })));
    expect(repo.saveCalendarSchedule).not.toHaveBeenCalled();
    expect(repo.snapshot().map(item => item.date)).toEqual([first, second]);
    expect(container.querySelector('form')).toBeNull();
    expect(button('選擇月份').textContent).toBe(currentMonthTitle);
    expect(pickedDates()).toEqual([second]);
    expect(dateButton(second).getAttribute('aria-pressed')).toBe('true');
    expect(dateButton(first)).toBeNull();
    expect(button('編輯備忘').textContent).toBe(`${second.slice(5).replace('-', '/')} 備忘`);
    expect(button('排程').getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-calendar-events]')).toBeNull();
    expect(dayPopover()).toBeNull();
    expect(close).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(container.scrollTop).toBe(164);
  });

  test('single-item editing keeps only one date chip and still saves through the single-item API', async () => {
    const original = event('saved', 'Move this task');
    const repo = memoryRepository([original]); await render(repo);
    await openAgenda();
    await click(button('修改 Move this task'));
    const selector = container.querySelector('[data-calendar-selection]');
    expect(button(`移除所選 ${original.date}`, selector)).toBeTruthy();
    const replacement = visibleDates().find(date => date !== original.date);
    await click(dateButton(replacement));
    expect(selector.querySelectorAll('[aria-label^="移除所選 "]')).toHaveLength(1);
    expect(button(`移除所選 ${original.date}`, selector)).toBeUndefined();
    await click(button(`移除所選 ${replacement}`, selector));
    expect(button('確定').disabled).toBe(true);
    await click(dateButton(replacement)); await submit();
    expect(repo.saveCalendarSchedule).toHaveBeenCalledWith('tester', expect.objectContaining({ date: replacement, title: original.title }), original.id);
    expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
  });

  test('saving and selecting a custom duration in the duration menu never saves a schedule or replaces start time, dates or title', async () => {
    const repo = memoryRepository(); await render(repo);
    const dates = visibleDates().slice(0, 2);
    await startTask('Duration practice', dates); await change(field('開始'), '09:30');
    await saveCustomDuration(45);
    expect([...field('時長').options].filter(option => option.value === '45')).toHaveLength(1);
    expect(field('時長').value).toBe('45');
    expect(field('自訂分鐘')).toBeUndefined();
    expect(button('套用 45 分鐘')).toBeUndefined();
    expect(button('刪除常用時長 45 分鐘')).toBeTruthy();
    expect(field('開始').value).toBe('09:30');
    expect(field('事項').value).toBe('Duration practice');
    expect(pickedDates()).toEqual(dates);
    expectNoScheduleWrite(repo);
    await change(field('開始'), '15:20'); await change(field('時長'), '120');
    await change(field('時長'), '45');
    expect(field('時長').value).toBe('45');
    expect(field('自訂分鐘')).toBeUndefined();
    expect(field('開始').value).toBe('15:20');
    expect(field('事項').value).toBe('Duration practice');
    expect(pickedDates()).toEqual(dates);
    expectNoScheduleWrite(repo);
    expect(repo.saveLegacyMemo).not.toHaveBeenCalled();
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  });

  test('a saved standard duration has only one menu option and selecting it leaves custom-duration mode', async () => {
    const repo = memoryRepository(); await render(repo); await startTask('Standard duration');
    await change(field('時長'), '30'); await click(button('儲存常用時長'));
    await change(field('時長'), 'custom'); await change(field('自訂分鐘'), '75');
    await change(field('開始'), '17:40');
    expect([...field('時長').options].filter(option => option.value === '30')).toHaveLength(1);
    await change(field('時長'), '30');
    expect(field('時長').value).toBe('30');
    expect(field('自訂分鐘')).toBeUndefined();
    expect(field('開始').value).toBe('17:40');
    expect(field('事項').value).toBe('Standard duration');
    expect(pickedDates()).toEqual([dateKey()]);
    expectNoScheduleWrite(repo);
    expect(button('刪除常用時長 30 分鐘')).toBeTruthy();
    await click(button('刪除常用時長 30 分鐘'));
    expect(button('刪除常用時長 30 分鐘')).toBeUndefined();
    expect(field('時長').value).toBe('30');
    expect([...field('時長').options].filter(option => option.value === '30')).toHaveLength(1);
    expect(field('自訂分鐘')).toBeUndefined();
    expectNoScheduleWrite(repo);
  });

  test('deleting a saved duration preserves saved schedules and the current draft', async () => {
    const original = event('saved', 'Existing schedule');
    const repo = memoryRepository([original]); await render(repo); await startTask('Unsaved task');
    await change(field('開始'), '13:00'); await saveCustomDuration(45);
    await click(button('刪除常用時長 45 分鐘'));
    expect([...field('時長').options].find(option => option.value === '45')).toBeUndefined();
    expect(button('刪除常用時長 45 分鐘')).toBeUndefined();
    expect(repo.snapshot()).toEqual([original]);
    expect(field('事項').value).toBe('Unsaved task');
    expect(field('開始').value).toBe('13:00');
    expect(field('時長').value).toBe('custom');
    expect(field('自訂分鐘').value).toBe('45');
    expect(pickedDates()).toEqual([dateKey()]);
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
    expectNoScheduleWrite(repo);
  });

  test('duration presets survive a component remount for the same user', async () => {
    const repo = memoryRepository(); await render(repo); await startTask('First session');
    await saveCustomDuration(45);
    await act(async () => root.render(null));
    await render(repo); await click(button('任務'));
    expect([...field('時長').options].find(option => option.value === '45')).toBeTruthy();
    await change(field('開始'), '18:10');
    await change(field('時長'), '45');
    expect(field('時長').value).toBe('45');
    expect(field('自訂分鐘')).toBeUndefined();
    expect(field('開始').value).toBe('18:10');
    expect(pickedDates()).toEqual([]);
    expectNoScheduleWrite(repo);
  });

  test('switching users never exposes or overwrites another users saved durations', async () => {
    const first = memoryRepository(); await render(first); await startTask('First account draft');
    await saveCustomDuration(45);
    const second = memoryRepository(); await render(second, 'other'); await click(button('任務'));
    expect([...field('時長').options].find(option => option.value === '45')).toBeUndefined();
    await change(field('時長'), '30'); await click(button('儲存常用時長'));
    expect(button('刪除常用時長 30 分鐘')).toBeTruthy();
    await render(first, 'tester'); await click(button('任務'));
    expect([...field('時長').options].find(option => option.value === '45')).toBeTruthy();
    await change(field('時長'), '30');
    expect(button('刪除常用時長 30 分鐘')).toBeUndefined();
    await render(second, 'other'); await click(button('任務'));
    await change(field('時長'), '30');
    expect(button('刪除常用時長 30 分鐘')).toBeTruthy();
    expect([...field('時長').options].find(option => option.value === '45')).toBeUndefined();
    expectNoScheduleWrite(first); expectNoScheduleWrite(second);
  });

  test('built-in and saved duration values merge into one numerically sorted menu without duplicate options', async () => {
    window.localStorage.setItem('evonchat:calendar-duration-presets:tester', JSON.stringify([75, 60, 45]));
    const repo = memoryRepository(); await render(repo); await startTask('Merged duration menu');
    const options = [...field('時長').options];
    expect(options.filter(option => option.value !== 'custom').map(option => Number(option.value))).toEqual([15, 30, 45, 60, 75, 90, 120, 240, 480]);
    expect(options.filter(option => option.value === 'custom')).toHaveLength(1);
    expect(container.querySelector('button[aria-label^="套用 "]')).toBeNull();
    await change(field('時長'), '75');
    expect(button('刪除常用時長 1 小時 15 分鐘')).toBeTruthy();
    expect(container.querySelectorAll('button[aria-label^="刪除常用時長 "]')).toHaveLength(1);
    await change(field('時長'), '120');
    expect(container.querySelectorAll('button[aria-label^="刪除常用時長 "]')).toHaveLength(0);
    expectNoScheduleWrite(repo);
  });

  test('editing an existing task with a saved nonstandard duration selects its menu value without a custom field', async () => {
    window.localStorage.setItem('evonchat:calendar-duration-presets:tester', JSON.stringify([45]));
    const original = event('saved', 'Saved-duration workshop', { durationMinutes: 45, time: '10:30' });
    const repo = memoryRepository([original]); await render(repo);
    await openAgenda();
    await click(button('修改 Saved-duration workshop'));
    expect(field('時長').value).toBe('45');
    expect(field('自訂分鐘')).toBeUndefined();
    expect(field('開始').value).toBe('10:30');
    await submit();
    expect(repo.saveCalendarSchedule).toHaveBeenCalledWith('tester', expect.objectContaining({ durationMinutes: 45, time: '10:30' }), 'saved');
    expect(repo.saveCalendarSchedules).not.toHaveBeenCalled();
  });

  test('another tab removing a selected nonstandard preset preserves the draft duration as a custom value', async () => {
    const storageKey = 'evonchat:calendar-duration-presets:tester';
    window.localStorage.setItem(storageKey, JSON.stringify([45]));
    const repo = memoryRepository(); await render(repo); await startTask('Keep this draft');
    await change(field('開始'), '12:35'); await change(field('時長'), '45');
    await act(async () => {
      window.localStorage.setItem(storageKey, '[]');
      window.dispatchEvent(new window.StorageEvent('storage', { key: storageKey, newValue: '[]' }));
    });
    expect([...field('時長').options].find(option => option.value === '45')).toBeUndefined();
    expect(field('時長').value).toBe('custom');
    expect(field('自訂分鐘').value).toBe('45');
    expect(field('事項').value).toBe('Keep this draft');
    expect(field('開始').value).toBe('12:35');
    expect(pickedDates()).toEqual([dateKey()]);
    expectNoScheduleWrite(repo);
  });

  test('after a saved duration is removed, typing a built-in intermediate number does not collapse the custom input', async () => {
    const repo = memoryRepository(); await render(repo); await startTask('Keep custom editing open');
    await saveCustomDuration(45);
    await click(button('刪除常用時長 45 分鐘'));
    expect(field('時長').value).toBe('custom');
    await change(field('自訂分鐘'), '15');
    expect(field('自訂分鐘')).toBeTruthy();
    expect(field('時長').value).toBe('custom');
    await change(field('自訂分鐘'), '150');
    expect(field('自訂分鐘').value).toBe('150');
    await submit();
    expect(repo.saveCalendarSchedules).toHaveBeenCalledWith('tester', [expect.objectContaining({ durationMinutes: 150 })]);
  });
});

describe('saved-day read-only previews on desktop and mobile', () => {
  test('opens only after a date click and shows every saved item, type and time in a body portal', async () => {
    const repo = memoryRepository([
      event('afternoon', 'Reading practice', { time: '14:00', durationMinutes: 30 }),
      event('leave', 'Annual leave', { type: 'leave', allDay: true }),
      event('morning', 'Planning session', { time: '09:15', durationMinutes: 45 }),
    ]);
    await render(repo);
    expect(dayPopover()).toBeNull();
    const card = await openDayPopover(repo);
    expect(card.getAttribute('aria-label')).toBe(`${dateKey()} 排程`);
    expect(document.body.contains(card)).toBe(true);
    expect(container.contains(card)).toBe(false);
    const rows = [...card.querySelectorAll('[data-day-schedule-id]')];
    expect(rows.map(row => row.getAttribute('data-day-schedule-id'))).toEqual(['leave', 'morning', 'afternoon']);
    expect(rows[0].textContent).toContain('休假');
    expect(rows[0].textContent).toContain('Annual leave');
    expect(rows[0].textContent).toContain('全天');
    expect(rows[1].textContent).toContain('任務');
    expect(rows[1].textContent).toContain('Planning session');
    expect(rows[1].textContent).toContain('09:15–10:00');
    expect(rows[2].textContent).toContain('Reading practice');
    expect(rows[2].textContent).toContain('14:00–14:30');
    expect(card.querySelector('input,textarea,select,form')).toBeNull();
    expect(button('修改 Planning session', card)).toBeUndefined();
    expect(button('刪除 Planning session', card)).toBeUndefined();
    await act(async () => {
      rows[1].dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
      rows[1].click();
    });
    expect(dayPopover()).toBe(card);
    expectNoScheduleWrite(repo);
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
    expect(repo.saveLegacyMemo).not.toHaveBeenCalled();
  });

  test('the same date toggles closed and empty or legacy-only dates never open a card', async () => {
    const otherDates = [1, 2, 3].map(day => `${dateKey().slice(0, 7)}-${String(day).padStart(2, '0')}`).filter(date => date !== dateKey());
    const [memoDate, emptyDate] = otherDates;
    const legacy = { id: 'legacy', userId: 'tester', date: memoDate, text: 'Synthetic legacy note' };
    const repo = memoryRepository([event('task', 'Saved task'), legacy]);
    await openDayPopover(repo);
    await click(dateButton(dateKey())); expect(dayPopover()).toBeNull();
    await click(dateButton(dateKey())); expect(dayPopover()).not.toBeNull();
    await click(dateButton(memoDate)); expect(dayPopover()).toBeNull();
    expect(dateButton(memoDate).getAttribute('aria-pressed')).toBe('true');
    await click(dateButton(dateKey())); expect(dayPopover()).not.toBeNull();
    await click(dateButton(emptyDate)); expect(dayPopover()).toBeNull();
    expect(dateButton(emptyDate).getAttribute('aria-pressed')).toBe('true');
    expectNoScheduleWrite(repo);
  });

  test.each(['休假', '任務'])('choosing %s closes a card and multi-select never opens it', async type => {
    const repo = memoryRepository([event('task', 'Saved task')]);
    await openDayPopover(repo);
    await click(button(type));
    expect(dayPopover()).toBeNull();
    expect(pickedDates()).toEqual([]);
    await click(dateButton(dateKey()));
    expect(pickedDates()).toEqual([dateKey()]);
    expect(dayPopover()).toBeNull();
    await click(dateButton(dateKey()));
    expect(pickedDates()).toEqual([]);
    expect(dayPopover()).toBeNull();
    expectNoScheduleWrite(repo);
  });

  test.each([375, 767])('at %ipx selecting a saved day opens its mobile read-only sheet without writing a schedule', async width => {
    setViewportWidth(width);
    const repo = memoryRepository([event('task', 'Saved mobile task')]); await render(repo);
    await click(dateButton(dateKey()));
    expect(dayPopover()).not.toBeNull();
    expect(dayPopover().getAttribute('role')).toBe('dialog');
    expect(dayPopover().getAttribute('aria-modal')).toBe('true');
    expect(dayPopover().hasAttribute('data-calendar-day-sheet')).toBe(true);
    expect(dayPopover().querySelector('[data-day-schedule-id="task"]').textContent).toContain('Saved mobile task');
    expect(dayPopover().getAttribute('data-calendar-skin')).toBe('white');
    expect(dateButton(dateKey()).getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[data-schedule-id="task"]')).toBeNull();
    expectNoScheduleWrite(repo);
  });

  test('a mobile date with only a legacy memo does not open a schedule sheet', async () => {
    setViewportWidth(375);
    const legacy = { id: 'legacy-mobile', userId: 'tester', date: dateKey(), text: 'Synthetic mobile note' };
    const repo = memoryRepository([legacy]); await render(repo);
    await click(dateButton(dateKey()));
    expect(dayPopover()).toBeNull();
    expect(dateButton(dateKey()).getAttribute('aria-pressed')).toBe('true');
    expectNoScheduleWrite(repo);
  });

  test('the desktop popover is available at the 768px boundary', async () => {
    setViewportWidth(768);
    const repo = memoryRepository([event('task', 'Boundary task')]);
    await openDayPopover(repo);
    expect(dayPopover().querySelector('[data-day-schedule-id="task"]')).not.toBeNull();
  });

  test('keyboard opening focuses the modal close button, permits list focus and Escape returns focus to the date', async () => {
    const repo = memoryRepository([event('task', 'Keyboard task')]); await render(repo);
    const anchor = dateButton(dateKey());
    anchor.getBoundingClientRect = () => ({ x: 100, y: 150, left: 100, top: 150, right: 140, bottom: 196, width: 40, height: 46 });
    await act(async () => {
      anchor.focus();
      anchor.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 0 }));
    });
    const card = dayPopover();
    expect(card).not.toBeNull();
    expect(card.getAttribute('role')).toBe('dialog');
    expect(card.getAttribute('aria-modal')).toBe('true');
    expect(card.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(button('關閉日期排程', card));
    const list = card.querySelector('[aria-label="當日事項"]');
    expect(list.tabIndex).toBe(0);
    await act(async () => list.focus());
    expect(document.activeElement).toBe(list);
    expect(dayPopover()).toBe(card);
    await act(async () => list.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    expect(dayPopover()).toBeNull();
    expect(document.activeElement).toBe(anchor);
    expectNoScheduleWrite(repo);
  });

  test('a low date opens its centered detail dialog without moving the calendar', async () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });
    const repo = memoryRepository([event('task', 'Keep in monthly list')]); await render(repo);
    const anchor = dateButton(dateKey());
    anchor.getBoundingClientRect = () => ({ x: 100, y: 754, left: 100, top: 754, right: 140, bottom: 800, width: 40, height: 46 });
    anchor.scrollIntoView = jest.fn();
    await click(anchor);
    expect(anchor.scrollIntoView).not.toHaveBeenCalled();
    expect(dayPopover().textContent).toContain('Keep in monthly list');
    expect(Number.parseFloat(dayPopover().style.maxHeight)).toBeLessThanOrEqual(600 * .7);
    expect(anchor.getAttribute('aria-pressed')).toBe('true');
    await click(button('關閉日期排程', dayPopover()));
    await openAgenda();
    expect(container.querySelector('[data-schedule-id="task"]').textContent).toContain('Keep in monthly list');
    expectNoScheduleWrite(repo);
  });

  test.each(['outside click', 'close button', 'Escape', 'month change'])('%s closes an open detail dialog without changing saved items', async reason => {
    const original = event('task', 'Saved task');
    const repo = memoryRepository([original]); await openDayPopover(repo);
    if (reason === 'month change') await moveMonth(1);
    else if (reason === 'outside click') await click(document.querySelector('[data-calendar-sheet-backdrop]'));
    else if (reason === 'close button') await click(button('關閉日期排程', dayPopover()));
    else await act(async () => {
      if (reason === 'Escape') document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(dayPopover()).toBeNull();
    expect(repo.snapshot()).toEqual([original]);
    expectNoScheduleWrite(repo);
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  });

  test('resizing keeps the day dialog open and scrolling outside cannot move the background', async () => {
    const original = event('task', 'Saved task');
    const repo = memoryRepository([original]); await openDayPopover(repo);
    const dialog = dayPopover();
    const wheel = new window.WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true });
    await act(async () => {
      document.querySelector('[data-calendar-sheet-backdrop]').dispatchEvent(wheel);
      container.dispatchEvent(new window.Event('scroll'));
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 });
      window.dispatchEvent(new window.Event('resize'));
    });
    expect(wheel.defaultPrevented).toBe(true);
    expect(dayPopover()).toBe(dialog);
    expect(Number.parseFloat(dialog.style.maxHeight)).toBeLessThanOrEqual(350);
    expect(repo.snapshot()).toEqual([original]);
    expectNoScheduleWrite(repo);
  });

  test('switching accounts removes the portal and a stale subscription cannot reopen it', async () => {
    const first = memoryRepository([event('first', 'First account synthetic task')]);
    await openDayPopover(first);
    const second = memoryRepository(); await render(second, 'other');
    expect(dayPopover()).toBeNull();
    expect(document.body.textContent).not.toContain('First account synthetic task');
    await act(async () => first.push([event('stale', 'Stale account synthetic task')]));
    expect(dayPopover()).toBeNull();
    expect(document.body.textContent).not.toContain('Stale account synthetic task');
    expect(first.unsubscribe).toHaveBeenCalledTimes(1);
    expectNoScheduleWrite(first); expectNoScheduleWrite(second);
  });

  test('live schedule updates refresh the card and removing every schedule closes it', async () => {
    const original = event('task', 'Original synthetic task');
    const repo = memoryRepository([original]); await openDayPopover(repo);
    const updated = event('task', 'Updated synthetic task', { time: '16:00', durationMinutes: 30 });
    await act(async () => repo.push([updated]));
    expect(dayPopover()).not.toBeNull();
    expect(dayPopover().textContent).toContain('Updated synthetic task');
    expect(dayPopover().textContent).toContain('16:00–16:30');
    expect(dayPopover().textContent).not.toContain('Original synthetic task');
    await act(async () => repo.push([{ id: 'legacy', userId: 'tester', date: dateKey(), text: 'Only a memo remains' }]));
    expect(dayPopover()).toBeNull();
    expectNoScheduleWrite(repo);
  });
});

describe('mobile schedule expiry is a read-only view of the saved end instant', () => {
  test('already-ended tasks and leave disappear from phone colors, lists and date sheets while desktop history remains', async () => {
    setViewportWidth(375);
    jest.setSystemTime(new Date(2026, 9, 20, 8));
    const rows = [
      event('ended-task', 'Ended synthetic task', { date: '2026-10-19', time: '14:00' }),
      event('ended-leave', 'Ended synthetic leave', { date: '2026-10-19', type: 'leave', allDay: true }),
      event('ended-timed-leave', 'Ended timed synthetic leave', { date: '2026-10-20', type: 'leave', time: '07:00', durationMinutes: 30 }),
      event('active-task', 'Current synthetic task', { date: '2026-10-20', time: '09:00' }),
      event('future-leave', 'Future synthetic leave', { date: '2026-10-21', type: 'leave', allDay: true }),
    ];
    const repo = memoryRepository(rows); await render(repo);
    const endedDay = dateButton('2026-10-19');
    expect(endedDay.hasAttribute('data-calendar-day-type')).toBe(false);
    expect(endedDay.querySelector('[aria-label="有事項"]')).toBeNull();
    expect(dateButton('2026-10-20').getAttribute('data-calendar-day-type')).toBe('event');
    await click(endedDay);
    expect(dayPopover()).toBeNull();
    await openAgenda();
    expect([...container.querySelectorAll('[data-schedule-id]')].map(node => node.dataset.scheduleId)).toEqual(['active-task', 'future-leave']);
    await click(button('排程'));
    await click(dateButton('2026-10-20'));
    expect(dayPopover().hasAttribute('data-calendar-day-sheet')).toBe(true);
    expect([...dayPopover().querySelectorAll('[data-day-schedule-id]')].map(node => node.dataset.dayScheduleId)).toEqual(['active-task']);
    expect(dayPopover().textContent).not.toContain('Ended');
    await click(dayPopover().querySelector('[aria-label="關閉日期排程"]'));
    setViewportWidth(1440);
    await act(async () => window.dispatchEvent(new window.Event('resize')));
    expect(dateButton('2026-10-19').getAttribute('data-calendar-day-type')).toBe('mixed');
    await openAgenda();
    expect(container.querySelectorAll('[data-schedule-id]')).toHaveLength(rows.length);
    expect(repo.snapshot()).toEqual(rows);
    expectNoScheduleWrite(repo);
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  });

  test('tasks and timed leave stay visible until one millisecond before their end and disappear exactly at the end without a snapshot', async () => {
    setViewportWidth(375);
    jest.setSystemTime(new Date(2026, 9, 1, 9, 59, 59, 900));
    const rows = [
      event('ending-task', 'Task ending at ten', { time: '09:00', durationMinutes: 60 }),
      event('ending-leave', 'Leave ending at ten', { type: 'leave', allDay: false, time: '09:00', durationMinutes: 60 }),
      event('next-task', 'Next day task', { date: '2026-10-02', time: '09:00' }),
    ];
    const repo = memoryRepository(rows); await render(repo);
    expect(dateButton('2026-10-01').getAttribute('data-calendar-day-type')).toBe('mixed');
    await openAgenda();
    expect(container.querySelectorAll('[data-schedule-id]')).toHaveLength(3);
    await click(button('排程'));
    await click(dateButton('2026-10-01'));
    expect(dayPopover().querySelectorAll('[data-day-schedule-id]')).toHaveLength(2);
    await act(async () => jest.advanceTimersByTime(99));
    expect(dayPopover().querySelectorAll('[data-day-schedule-id]')).toHaveLength(2);
    expect(dateButton('2026-10-01').getAttribute('data-calendar-day-type')).toBe('mixed');
    await act(async () => jest.advanceTimersByTime(1));
    expect(dayPopover()).toBeNull();
    expect(dateButton('2026-10-01').hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton('2026-10-01').classList.contains(calendarStyles.mixedDay)).toBe(false);
    expect(dateButton('2026-10-01').getAttribute('aria-current')).toBe('date');
    await click(dateButton('2026-10-01'));
    expect(dayPopover()).toBeNull();
    await openAgenda();
    expect([...container.querySelectorAll('[data-schedule-id]')].map(node => node.dataset.scheduleId)).toEqual(['next-task']);
    expect(repo.snapshot()).toEqual(rows);
    expect(repo.subscribeCalendar).toHaveBeenCalledTimes(1);
    expectNoScheduleWrite(repo);
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  });

  test('all-day leave expires at its saved next midnight and closes an open date sheet as today advances', async () => {
    setViewportWidth(375);
    jest.setSystemTime(new Date(2026, 9, 1, 23, 59, 59, 900));
    const rows = [
      event('midnight-leave', 'Leave ending at midnight', { type: 'leave', allDay: true }),
      event('next-task', 'Tomorrow morning task', { date: '2026-10-02', time: '09:00' }),
    ];
    const repo = memoryRepository(rows); await render(repo);
    expect(dateButton('2026-10-01').getAttribute('data-calendar-day-type')).toBe('leave');
    await click(dateButton('2026-10-01'));
    expect(dayPopover().querySelector('[data-day-schedule-id="midnight-leave"]')).not.toBeNull();
    await act(async () => jest.advanceTimersByTime(99));
    expect(dayPopover()).not.toBeNull();
    expect(dateButton('2026-10-01').getAttribute('data-calendar-day-type')).toBe('leave');
    await act(async () => jest.advanceTimersByTime(1));
    expect(dayPopover()).toBeNull();
    expect(dateButton('2026-10-01').hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton('2026-10-01').hasAttribute('aria-current')).toBe(false);
    expect(dateButton('2026-10-02').getAttribute('aria-current')).toBe('date');
    expect(dateButton('2026-10-02').getAttribute('data-calendar-day-type')).toBe('event');
    await openAgenda();
    expect([...container.querySelectorAll('[data-schedule-id]')].map(node => node.dataset.scheduleId)).toEqual(['next-task']);
    expect(repo.snapshot()).toEqual(rows);
    expectNoScheduleWrite(repo);
    expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  });
});

describe('saved leave date toggles', () => {
  const leave = (id, date) => event(id, '休假', { date, type: 'leave', allDay: true });
  function delayedSnapshots(repo) {
    const subscribe = repo.subscribeCalendar.getMockImplementation();
    let hold = false, publish; const queued = [];
    repo.subscribeCalendar.mockImplementation((uid, onItems, onError) => {
      publish = onItems;
      return subscribe(uid, records => { if (hold) queued.push(records); else onItems(records); }, onError);
    });
    return { hold: () => { hold = true; }, emit: records => publish(records), next: () => publish(queued.shift()), queued };
  }

  test.each([
    ['permission-denied', '無法儲存（資料權限）'],
    ['unauthenticated', '登入已失效，請重新登入'],
    ['unavailable', '暫時無法連線，請稍後再試'],
    ['deadline-exceeded', '儲存逾時，請檢查連線後再試'],
    ['aborted', '排程已變更，請再試一次'],
    ['firestore/permission-denied', '無法儲存（資料權限）'],
    ['unknown-code', '儲存失敗，請再試一次'],
  ])('save error %s shows only its safe message and retains mixed leave edits', async (code, message) => {
    const first = '2026-10-22', added = '2026-10-25';
    const repo = memoryRepository([leave('leave', first)]);
    repo.applyCalendarLeaveChanges.mockRejectedValueOnce(Object.assign(new Error('synthetic-sensitive-error-details'), { code }));
    await render(repo); await click(button('休假')); await click(dateButton(first)); await click(dateButton(added)); await submit();
    expect(container.querySelector('[role="alert"]').textContent).toBe(message);
    expect(container.textContent).not.toContain('synthetic-sensitive-error-details');
    expect(container.querySelector('[role="status"]').textContent).toBe('');
    expect(dateButton(first).getAttribute('aria-pressed')).toBe('false');
    expect(dateButton(added).getAttribute('data-calendar-draft-type')).toBe('leave');
    expect(repo.snapshot().map(item => item.id)).toEqual(['leave']);
  });

  test.each([375, 1440])('%ipx failed mixed save then close retry keeps committed dates until a matching snapshot', async width => {
    setViewportWidth(width);
    const first = '2026-11-23', added = '2026-11-25'; const close = jest.fn();
    const task = event('task', 'Keep task', { date: first });
    const original = [leave('leave', first), task];
    const repo = memoryRepository(original); const snapshots = delayedSnapshots(repo);
    repo.applyCalendarLeaveChanges.mockRejectedValueOnce(Object.assign(new Error('Synthetic outage'), { code: 'unavailable' }));
    await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} onClose={close} />));
    await goToMonth(first); snapshots.hold();
    await click(button('休假')); await click(dateButton(first)); await click(dateButton(added)); await submit();
    expect(container.querySelector('[role="alert"]').textContent).toBe('暫時無法連線，請稍後再試');
    expect(close).not.toHaveBeenCalled(); expect(repo.snapshot()).toEqual(original);
    await click(button('關閉排程'));
    expect(close).toHaveBeenCalledTimes(1); expect(snapshots.queued).toHaveLength(1);
    expect(container.querySelector('form')).toBeNull();
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('event');
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('leave');
    expect(dateButton(added).hasAttribute('data-calendar-draft-type')).toBe(false);
    expect(container.querySelector('[role="status"]').textContent).toBe('已儲存');
    await act(async () => snapshots.emit(original));
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('event');
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('leave');
    await act(async () => snapshots.next());
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('event');
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('leave');
    expect(repo.snapshot().find(item => item.id === 'task')).toEqual(task);
    // Once acknowledged, later genuine changes must not be hidden by the view.
    await act(async () => snapshots.emit([task]));
    expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
  });

  test('another mixed save before the first snapshot uses the real committed ID and preserves the newest result', async () => {
    const first = '2026-10-22', added = '2026-10-25', later = '2026-10-26';
    const repo = memoryRepository([leave('leave', first)]); const snapshots = delayedSnapshots(repo);
    await render(repo); snapshots.hold();
    await click(button('休假')); await click(dateButton(first)); await click(dateButton(added)); await submit();
    const committedId = repo.snapshot()[0].id;
    await click(button('休假')); await click(dateButton(added)); await click(dateButton(later)); await submit();
    expect(repo.applyCalendarLeaveChanges).toHaveBeenLastCalledWith('tester', { addDates: [later], remove: [{ id: committedId, date: added }] });
    expect(snapshots.queued).toHaveLength(2);
    await act(async () => snapshots.next());
    expect(dateButton(first).hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton(later).getAttribute('data-calendar-day-type')).toBe('leave');
    await act(async () => snapshots.next());
    expect(dateButton(later).getAttribute('data-calendar-day-type')).toBe('leave');
    await act(async () => snapshots.emit([]));
    expect(dateButton(later).hasAttribute('data-calendar-day-type')).toBe(false);
  });

  test('successful removal without additions stays removed until the delayed subscription catches up', async () => {
    const first = '2026-10-22'; const repo = memoryRepository([leave('leave', first)]); const snapshots = delayedSnapshots(repo);
    await render(repo); snapshots.hold(); await click(button('休假')); await click(dateButton(first)); await submit();
    expect(dateButton(first).hasAttribute('data-calendar-day-type')).toBe(false);
    expect(container.querySelector('[role="status"]').textContent).toBe('已儲存');
    await act(async () => snapshots.next()); expect(dateButton(first).hasAttribute('data-calendar-day-type')).toBe(false);
  });

  test('an acknowledged write awaiting its snapshot cannot leak across an account switch or remount', async () => {
    const first = '2026-10-22', added = '2026-10-25';
    const repo = memoryRepository([leave('leave', first)]); const snapshots = delayedSnapshots(repo);
    await render(repo); snapshots.hold(); await click(button('休假')); await click(dateButton(first)); await click(dateButton(added)); await submit();
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('leave');
    const otherRepo = memoryRepository(); await render(otherRepo, 'other-user');
    expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
    await act(async () => snapshots.next()); expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
    await act(async () => root.render(null));
    await act(async () => snapshots.emit(repo.snapshot()));
    await render(memoryRepository());
    expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
  });

  test.each(['task', 'moved leave'])('committed leave view does not mask a later edit into %s', async type => {
    const first = '2026-10-22', added = '2026-10-25', other = '2026-10-26', moved = '2026-10-27';
    const repo = memoryRepository([leave('leave', first)]); const snapshots = delayedSnapshots(repo);
    await render(repo); snapshots.hold(); await click(button('休假')); await click(dateButton(first));
    await click(dateButton(added)); await click(dateButton(other)); await submit();
    const editedId = repo.snapshot().find(item => item.date === added).id;
    await openAgenda(); await click(button('修改 休假'));
    if (type === 'task') await click(button('任務'));
    else await click(dateButton(moved));
    await change(field('事項'), 'Changed item'); await submit();
    expect(repo.saveCalendarSchedule).toHaveBeenCalledWith('tester', expect.any(Object), editedId);
    expect(dateButton(other).getAttribute('data-calendar-day-type')).toBe('leave');
    await act(async () => snapshots.emit(repo.snapshot()));
    await openAgenda();
    expect(button('修改 Changed item')).toBeDefined();
    expect(dateButton(other).getAttribute('data-calendar-day-type')).toBe('leave');
    if (type === 'task') expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('event');
    else {
      expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
      expect(dateButton(moved).getAttribute('data-calendar-day-type')).toBe('leave');
    }
  });

  test('committed leave view is retained on failed deletion and releases only the successfully deleted ID', async () => {
    const first = '2026-10-22', added = '2026-10-25', other = '2026-10-26';
    const repo = memoryRepository([leave('leave', first)]); const snapshots = delayedSnapshots(repo);
    await render(repo); snapshots.hold(); await click(button('休假')); await click(dateButton(first));
    await click(dateButton(added)); await click(dateButton(other)); await submit();
    await openAgenda(); await click(button('刪除 休假'));
    repo.deleteCalendarSchedule.mockRejectedValueOnce(new Error('Synthetic deletion failure'));
    await click(button('確認刪除'));
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('leave');
    expect(dateButton(other).getAttribute('data-calendar-day-type')).toBe('leave');
    await click(button('確認刪除'));
    expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton(other).getAttribute('data-calendar-day-type')).toBe('leave');
    await act(async () => snapshots.emit(repo.snapshot()));
    expect(dateButton(added).hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton(other).getAttribute('data-calendar-day-type')).toBe('leave');
  });

  test('committed leave view leaves an independently edited task and legacy memo visible', async () => {
    const first = '2026-10-22', added = '2026-10-25';
    const task = event('task', 'Original task', { date: added });
    const memo = { id: `tester_${added}`, userId: 'tester', date: added, text: 'Original memo' };
    const repo = memoryRepository([leave('leave', first), task, memo]); const snapshots = delayedSnapshots(repo);
    await render(repo); snapshots.hold(); await click(button('休假')); await click(dateButton(first)); await click(dateButton(added)); await submit();
    await openAgenda(); await click(button('修改 Original task')); await change(field('事項'), 'Updated task'); await submit();
    // A snapshot can update unrelated content before it includes the new leave.
    await act(async () => snapshots.emit([repo.snapshot().find(item => item.id === 'task'), memo]));
    await openAgenda();
    expect(button('修改 Updated task')).toBeDefined();
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('mixed');
    await click(button('排程')); await click(button('編輯備忘')); await change(container.querySelector('textarea'), 'Updated memo'); await submit();
    await act(async () => snapshots.emit(repo.snapshot().filter(item => item.id === 'task' || item.id === memo.id)));
    expect(container.textContent).toContain('Updated memo');
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('mixed');
    await act(async () => snapshots.emit(repo.snapshot()));
    expect(dateButton(added).getAttribute('data-calendar-day-type')).toBe('mixed');
  });

  test.each([375, 1440].flatMap(width => ['form', 'top', 'close'].map(method => [width, method])))('%ipx cancellation persists through %s and preserves tasks, notes and other leave dates', async (width, method) => {
    setViewportWidth(width);
    const first = '2026-10-22', second = '2026-10-23';
    const task = event('task', 'Keep task', { date: first });
    const memo = { id: 'memo', userId: 'tester', date: first, text: 'Keep memo' };
    const repo = memoryRepository([leave('leave-a', first), leave('duplicate', first), leave('leave-b', second), task, memo]);
    const close = jest.fn();
    await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} onClose={close} />));
    await click(button('休假'));
    expect(dateButton(first).getAttribute('aria-pressed')).toBe('true');
    await click(dateButton(first));
    expect(dateButton(first).getAttribute('aria-pressed')).toBe('false');
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('event');
    expect(dateButton(first).classList.contains(calendarStyles.leaveDay)).toBe(false);
    expect(dateButton(first).classList.contains(calendarStyles.mixedDay)).toBe(false);
    expect(button('確定').disabled).toBe(false);
    expect(repo.snapshot()).toHaveLength(5);
    if (method === 'form') await submit();
    if (method === 'top') await click(button('休假'));
    if (method === 'close') await click(button('關閉排程'));
    expect(close).toHaveBeenCalledTimes(method === 'close' ? 1 : 0);
    expect(repo.applyCalendarLeaveChanges).toHaveBeenCalledTimes(1);
    expect(repo.snapshot().map(item => item.id).sort()).toEqual(['leave-b', 'memo', 'task']);
    expect(repo.snapshot().find(item => item.id === 'task')).toEqual(task);
    expect(repo.snapshot().find(item => item.id === 'memo')).toEqual(memo);
    await act(async () => root.render(null)); await render(repo);
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('event');
    expect(dateButton(second).getAttribute('data-calendar-day-type')).toBe('leave');
    await openAgenda(); expect(button('編輯 Keep task')).toBeDefined();
    expect(container.querySelectorAll('[data-schedule-id]')).toHaveLength(2);
  });

  test('toggle off/on restores saved leave without writing or duplicating it, including a holiday color underneath', async () => {
    const first = '2026-10-01';
    const repo = memoryRepository([leave('leave', first)]); await render(repo); await click(button('休假'));
    await click(dateButton(first));
    expect(dateButton(first).hasAttribute('data-calendar-day-type')).toBe(false);
    expect(dateButton(first).getAttribute('data-calendar-holiday')).toBe('statutory');
    expect(dateButton(first).querySelector('[aria-label="有事項"]')).toBeNull();
    await click(dateButton(first));
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('leave');
    expect(button('確定').disabled).toBe(true);
    await click(button('休假'));
    expectNoScheduleWrite(repo); expect(repo.snapshot()).toHaveLength(1);
  });

  test('mixed additions and removals across months commit together; Cancel discards removal', async () => {
    const first = '2026-10-22', added = '2026-11-03';
    const repo = memoryRepository([leave('leave', first)]); await render(repo); await click(button('休假'));
    await click(dateButton(first)); await click(button('取消'));
    expect(dateButton(first).getAttribute('data-calendar-day-type')).toBe('leave'); expectNoScheduleWrite(repo);
    await click(button('休假')); await click(dateButton(first)); await goToMonth(added); await click(dateButton(added));
    await submit();
    expect(repo.applyCalendarLeaveChanges).toHaveBeenCalledWith('tester', { addDates: [added], remove: [{ id: 'leave', date: first }] });
    expect(repo.snapshot()).toHaveLength(1); expect(repo.snapshot()[0].date).toBe(added);
  });

  test('failed close keeps the cancellation draft visible and a repeated close retries once', async () => {
    const first = '2026-10-22'; const close = jest.fn();
    const repo = memoryRepository([leave('leave', first)]);
    repo.applyCalendarLeaveChanges.mockRejectedValueOnce(new Error('Synthetic failure'));
    await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} onClose={close} />));
    await click(button('休假')); await click(dateButton(first)); await click(button('關閉排程'));
    expect(close).not.toHaveBeenCalled(); expect(repo.snapshot()).toHaveLength(1);
    expect(dateButton(first).getAttribute('aria-pressed')).toBe('false');
    expect(container.querySelector('[role="alert"]').textContent).toBe('儲存失敗，請再試一次');
    await click(button('關閉排程')); expect(close).toHaveBeenCalledTimes(1);
    expect(repo.snapshot()).toEqual([]); expect(repo.applyCalendarLeaveChanges).toHaveBeenCalledTimes(2);
  });

  test('overlay guard saves removals and blocks duplicate closes while pending', async () => {
    const first = '2026-10-22'; const guard = { current: null };
    const repo = memoryRepository([leave('leave', first)]);
    const persist = repo.applyCalendarLeaveChanges.getMockImplementation(); let finish;
    repo.applyCalendarLeaveChanges.mockImplementation((...args) => new Promise(resolve => { finish = async () => { await persist(...args); resolve(); }; }));
    await act(async () => root.render(<CalendarCloseContext.Provider value={guard}><CalendarMemo uid="tester" repository={repo} /></CalendarCloseContext.Provider>));
    await click(button('休假')); await click(dateButton(first));
    let attempt;
    await act(async () => { attempt = guard.current(); });
    expect(await guard.current()).toBe(false);
    expect(repo.applyCalendarLeaveChanges).toHaveBeenCalledTimes(1);
    await act(async () => finish()); expect(await attempt).toBe(true);
    expect(repo.snapshot()).toEqual([]);
  });

  test('a pending removal from an old account cannot close a new account calendar', async () => {
    const first = '2026-10-22'; const close = jest.fn(); let finish;
    const repo = memoryRepository([leave('leave', first)]);
    repo.applyCalendarLeaveChanges.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} onClose={close} />));
    await click(button('休假')); await click(dateButton(first)); await click(button('關閉排程'));
    await act(async () => root.render(<CalendarMemo uid="new-user" repository={memoryRepository()} onClose={close} />));
    await act(async () => finish()); expect(close).not.toHaveBeenCalled();
  });

  test('the mobile backdrop saves an existing cancellation before closing', async () => {
    setViewportWidth(375); window.scrollTo = jest.fn();
    const first = '2026-10-22'; const close = jest.fn();
    const repo = memoryRepository([leave('leave', first)]);
    await act(async () => root.render(<CalendarMobileOverlay open onClose={close} unifiedHeader><CalendarMemo uid="tester" repository={repo} onClose={close} /></CalendarMobileOverlay>));
    await click(button('休假', document));
    await click(document.querySelector(`[data-calendar-date="${first}"]`));
    await click(document.querySelector('[data-calendar-mobile-backdrop]'));
    expect(repo.snapshot()).toEqual([]); expect(close).toHaveBeenCalledTimes(1);
  });
});
