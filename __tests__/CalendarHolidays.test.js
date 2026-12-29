import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import CalendarMemo from '../components/CalendarMemo';
import { Simulate } from 'react-dom/test-utils';
import { createSchedule, newScheduleDraft } from '../lib/calendarSchedule';

jest.mock('../lib/calendarRepository', () => ({ calendarRepository: {} }));
jest.mock('../components/ScheduleNotificationSettings', () => function Settings() { return null; });

let dom, root, container, repository;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  container = document.getElementById('root'); root = createRoot(container);
  repository = {
    subscribeCalendar: jest.fn((uid, next) => {
      next([{ ...createSchedule({ ...newScheduleDraft('2026-10-20'), title: 'A saved task' }, { uid }), id: 'saved' }]);
      return jest.fn();
    }),
    saveCalendarSchedules: jest.fn(), saveCalendarSchedule: jest.fn(), deleteCalendarSchedule: jest.fn(), saveLegacyMemo: jest.fn(),
  };
});
afterEach(async () => {
  await act(async () => root.unmount()); dom.window.close();
  delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT;
});
const button = label => [...container.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent === label);
async function click(label) { await act(async () => button(label).click()); }
async function change(node, value) { await act(async () => Simulate.change(node, { target: { value } })); }
async function render(uid = 'test-user') { await act(async () => root.render(<CalendarMemo uid={uid} repository={repository} />)); }
const dateButton = date => container.querySelector(`[data-calendar-date="${date}"]`);
const marks = () => [...container.querySelectorAll('[data-calendar-date][data-calendar-holiday]')];
const selectedHoliday = () => container.querySelector('[data-calendar-selected-holiday]');
const dateGrid = () => container.querySelector('[aria-label="日期"]');
async function changeMonth(year, month) {
  await click('選擇月份');
  const key = `${year}-${String(month).padStart(2, '0')}`;
  // Choose an actual month option, without relying on the machine's current
  // month or changing the clock that drives the today/midnight functionality.
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const option = container.querySelector(`[data-calendar-month-option="${key}"]`);
    if (option) { await act(async () => option.click()); return; }
    const first = container.querySelector('[data-calendar-month-option]')?.dataset.calendarMonthOption;
    await click(first && key < first ? '較早月份' : '較新月份');
  }
  throw new Error(`Could not select ${key}`);
}
const expectNoWrites = () => {
  for (const name of ['saveCalendarSchedules', 'saveCalendarSchedule', 'deleteCalendarSchedule', 'saveLegacyMemo']) {
    expect(repository[name]).not.toHaveBeenCalled();
  }
};

test('one header places leave and task controls above the dates without the retired holiday switch or second option row', async () => {
  await render();
  const header = container.querySelector('header');
  const controls = [...header.querySelectorAll('button')];
  expect(controls.map(node => node.getAttribute('aria-label') || node.textContent)).toEqual(['排程', '休假', '任務', '選擇月份']);
  const types = container.querySelector('[aria-label="事項類型"]');
  expect(types.closest('header')).toBe(header);
  expect(container.querySelectorAll('[aria-label="事項類型"]')).toHaveLength(1);
  expect(button('切換假期類別')).toBeUndefined();
  expect(button('公眾假期')).toBeUndefined();
  expect(button('法定假期')).toBeUndefined();
  expect(button('我的排程')).toBeUndefined();
  expect(container.querySelector('[data-holiday-date]')).toBeNull();
  expect(container.querySelector('select[aria-label="假期類別"]')).toBeNull();

  await click('排程');
  expect(container.querySelector('[aria-label="所有排程"]').textContent).toContain('A saved task');
  expect(dateGrid().hidden).toBe(true);
  expect(types.hidden).toBe(false);
  expect(types.closest('[hidden]')).toBeNull();
  expect(button('我的排程')).toBeUndefined();
  expect(container.querySelectorAll('button[aria-label="切換假期類別"]')).toHaveLength(0);
  expectNoWrites();
});

test('October always marks statutory dates with red numbers and leaves public replacement days and ordinary Sundays unmarked', async () => {
  await render(); await changeMonth(2026, 10);
  expect(marks().map(node => node.dataset.calendarDate)).toEqual(['2026-10-01', '2026-10-18']);
  marks().forEach(node => {
    expect(node.dataset.calendarHoliday).toBe('statutory');
    expect(node.querySelector('span').className).toContain('holidayNumber');
    expect(node.querySelector('[data-calendar-holiday-name]')).not.toBeNull();
  });
  expect(dateButton('2026-10-18').getAttribute('title')).toBe('重陽節');
  expect(dateButton('2026-10-18').dataset.calendarHoliday).toBe('statutory');
  expect(dateButton('2026-10-19').hasAttribute('data-calendar-holiday')).toBe(false);
  expect(dateButton('2026-10-19').querySelector('span').className).not.toContain('holidayNumber');
  for (const date of ['2026-10-04', '2026-10-11', '2026-10-19', '2026-10-25']) {
    expect(dateButton(date).hasAttribute('data-calendar-holiday')).toBe(false);
    expect(dateButton(date).querySelector('[data-calendar-holiday-name]')).toBeNull();
    expect(dateButton(date).getAttribute('title')).toBeNull();
  }
  expectNoWrites();
});

test('every statutory holiday shows its name below its own number and selected details remain accessible', async () => {
  await render(); await changeMonth(2026, 10);
  const holidayDay = dateButton('2026-10-18');
  const name = holidayDay.querySelector('[data-calendar-holiday-name]');
  expect(name.textContent).toBe('重陽節');
  expect(holidayDay.firstElementChild.nextElementSibling).toBe(name);
  expect(holidayDay.getAttribute('aria-describedby').split(' ')).toContain(name.id);
  expect(document.getElementById(name.id)).toBe(name);
  await click('2026-10-18');
  expect(selectedHoliday().textContent).toContain('10/18 · 重陽節');
  expect(holidayDay.getAttribute('aria-describedby').split(' ')).toEqual([name.id, selectedHoliday().id]);
  expect(dateGrid().compareDocumentPosition(selectedHoliday()) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await click('2026-10-19');
  expect(selectedHoliday()).toBeNull();
  expect(dateButton('2026-10-19').getAttribute('aria-describedby')).toBeNull();
  expect(dateButton('2026-10-19').getAttribute('aria-pressed')).toBe('true');
  expect(holidayDay.getAttribute('aria-describedby')).toBe(name.id);
  expectNoWrites();
});

test('a long statutory caption retains the full official name and a unique accessible description', async () => {
  await render(); await changeMonth(2026, 7);
  const day = dateButton('2026-07-01');
  const name = day.querySelector('[data-calendar-holiday-name]');
  expect(name.textContent).toBe('香港特別行政區成立紀念日');
  expect(day.title).toBe(name.textContent);
  expect(day.getAttribute('aria-label')).toBe('2026-07-01');
  expect(day.getAttribute('aria-describedby').split(' ')).toContain(name.id);
  expect(document.getElementById(name.id)).toBe(name);
  expect(day.firstElementChild.textContent).toBe('1');
  expect(day.firstElementChild.contains(name)).toBe(false);
  expectNoWrites();
});

test('December statutory alternatives remain explicitly employer-selected instead of claiming two guaranteed holidays', async () => {
  await render(); await changeMonth(2026, 12);
  for (const [date, name] of [['2026-12-22', '冬節'], ['2026-12-25', '聖誕節']]) {
    const day = dateButton(date);
    expect(day.dataset.calendarHoliday).toBe('statutory');
    expect(day.hasAttribute('data-calendar-holiday-conditional')).toBe(true);
    expect(day.title).toBe(`${name}（由僱主擇一）`);
    const caption = day.querySelector('[data-calendar-holiday-name]');
    expect(caption.textContent).toBe(`${name}＊`);
    await click(date);
    expect(selectedHoliday().textContent).toContain(`${name}（由僱主擇一）`);
    expect(day.getAttribute('aria-describedby').split(' ')).toEqual([caption.id, selectedHoliday().id]);
  }
  expect(dateButton('2026-12-22').dataset.calendarHoliday).toBe('statutory');
  expect(dateButton('2026-12-25').dataset.calendarHoliday).toBe('statutory');
  expectNoWrites();
});

test('unverified years do not receive holiday marks or captions, including Sundays', async () => {
  await render(); await changeMonth(2027, 1);
  expect(marks()).toHaveLength(0);
  expect(dateButton('2027-01-03').getAttribute('title')).toBeNull();
  await click('2027-01-03'); expect(selectedHoliday()).toBeNull();
  expect(container.querySelector('[data-calendar-holiday-name]')).toBeNull();
  expect(selectedHoliday()).toBeNull();
  expectNoWrites();
});

test('holiday viewing works signed out without subscribing or modifying user data', async () => {
  await render(null); await changeMonth(2026, 10);
  expect(dateButton('2026-10-19').hasAttribute('data-calendar-holiday')).toBe(false);
  await click('2026-10-18');
  expect(selectedHoliday().textContent).toContain('重陽節');
  await click('排程');
  expect(button('排程').getAttribute('aria-expanded')).toBe('true');
  expect(repository.subscribeCalendar).not.toHaveBeenCalled();
  expectNoWrites();
});

test('switching accounts closes the agenda and keeps statutory captions without writing schedules', async () => {
  await render(); await changeMonth(2026, 10); await click('排程');
  expect(button('排程').getAttribute('aria-expanded')).toBe('true');
  await render('second-user');
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  expect(button('切換假期類別')).toBeUndefined();
  expect(dateButton('2026-10-19').hasAttribute('data-calendar-holiday')).toBe(false);
  expect(dateButton('2026-10-18').dataset.calendarHoliday).toBe('statutory');
  expect(dateButton('2026-10-18').querySelector('[data-calendar-holiday-name]').textContent).toBe('重陽節');
  expect(container.querySelector('[aria-label="所有排程"]')).toBeNull();
  expect(repository.subscribeCalendar.mock.calls.map(([uid]) => uid)).toEqual(['test-user', 'second-user']);
  expectNoWrites();
});

test('top type controls close the saved panel and preserve the viewed month, selected day and saved tasks', async () => {
  await render(); await changeMonth(2026, 10); await click('2026-10-12');
  const currentMonth = button('選擇月份').textContent;
  await click('排程');
  expect(container.querySelector('[data-schedule-id="saved"]')).not.toBeNull();
  await click('任務');
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  expect(dateGrid().hidden).toBe(false);
  expect(button('選擇月份').textContent).toBe(currentMonth);
  await click('2026-10-12');
  const input = container.querySelector('textarea[placeholder="輸入事項"]');
  await change(input, 'A preserved draft');
  await click('排程');
  expect(container.querySelector('[data-schedule-id="saved"]').textContent).toContain('A saved task');
  await click('排程');
  expect(dateButton('2026-10-12').getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelector('textarea[placeholder="輸入事項"]')).toBe(input);
  expect(input.value).toBe('A preserved draft');
  expect(button('選擇月份').textContent).toBe(currentMonth);
  expect(dateButton('2026-10-18').querySelector('[data-calendar-holiday-name]').textContent).toBe('重陽節');
  expect(repository.subscribeCalendar).toHaveBeenCalledTimes(1);
  expectNoWrites();
});
