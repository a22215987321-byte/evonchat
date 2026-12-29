import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import CalendarMemo from '../components/CalendarMemo';
import styles from '../components/CalendarMemo.module.css';
import { createSchedule, dateKey, newScheduleDraft } from '../lib/calendarSchedule';

jest.mock('../lib/calendarRepository', () => ({ calendarRepository: {} }));
jest.mock('../components/ScheduleNotificationSettings', () => function Settings() { return <button>提醒</button>; });

let dom, root, container;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.attachEvent = () => {};
  window.HTMLElement.prototype.detachEvent = () => {};
  container = document.getElementById('root');
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

function dateInMonth(offset, day = 1) {
  const now = new Date();
  return dateKey(new Date(now.getFullYear(), now.getMonth() + offset, day));
}
function schedule(id, title, date, extra = {}) {
  return { ...createSchedule({ ...newScheduleDraft(date), title, time: '09:30', durationMinutes: 45, ...extra }, { uid: 'tester' }), id };
}
function memoryRepository(seed = []) {
  let items = [...seed], notify = () => {};
  let sequence = seed.length;
  const repo = {
    subscribeCalendar: jest.fn((uid, onItems) => { notify = onItems; notify([...items]); return repo.unsubscribe; }),
    unsubscribe: jest.fn(),
    saveCalendarSchedules: jest.fn(async (uid, drafts) => {
      const values = drafts.map(draft => ({ ...createSchedule(draft, { uid }), id: `new-${++sequence}` }));
      items = [...items, ...values]; notify([...items]); return values.map(item => item.id);
    }),
    saveCalendarSchedule: jest.fn(async (uid, draft, id) => {
      const old = items.find(item => item.id === id);
      const updated = { ...createSchedule(draft, { uid, existing: old }), id };
      items = items.map(item => item.id === id ? updated : item); notify([...items]); return id;
    }),
    deleteCalendarSchedule: jest.fn(async (uid, id) => { items = items.filter(item => item.id !== id); notify([...items]); }),
    saveLegacyMemo: jest.fn(),
    push: values => { items = values; notify([...items]); },
    snapshot: () => [...items],
  };
  return repo;
}
async function render(repo, props = {}) {
  await act(async () => root.render(<CalendarMemo uid="tester" repository={repo} {...props} />));
}
function button(label) { return [...container.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent === label); }
function day(date) { return container.querySelector(`[data-calendar-date="${date}"]`); }
function field(label) { return [...container.querySelectorAll('label')].find(node => node.firstElementChild?.textContent === label)?.querySelector('input,textarea,select'); }
async function click(node) { expect(node).toBeTruthy(); await act(async () => node.click()); }
async function change(node, value) { expect(node).toBeTruthy(); await act(async () => Simulate.change(node, { target: { value } })); }
async function submit() { await act(async () => container.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))); }
async function chooseMonth(date) {
  await click(button('選擇月份'));
  await click(container.querySelector(`[data-calendar-month="${date.slice(0, 7)}"]`));
}
function rows() { return [...container.querySelectorAll('[data-schedule-id]')]; }
function expectNoWrites(repo) {
  for (const name of ['saveCalendarSchedules', 'saveCalendarSchedule', 'deleteCalendarSchedule', 'saveLegacyMemo']) expect(repo[name]).not.toHaveBeenCalled();
}

test('mobile keeps schedule, leave, task, compact month and close controls in one header', async () => {
  const repo = memoryRepository(), onClose = jest.fn();
  await render(repo, { onClose });
  const header = container.querySelector('[data-calendar-mobile-header]');
  expect(header).not.toBeNull();
  expect(header.querySelector('[aria-label="排程"]')).toBe(button('排程'));
  const types = header.querySelector('[aria-label="事項類型"]');
  expect(types).not.toBeNull();
  expect(types.querySelectorAll('button')).toHaveLength(2);
  expect(types.contains(button('休假'))).toBe(true);
  expect(types.contains(button('任務'))).toBe(true);
  expect(header.querySelector('[aria-label="選擇月份"]')).toBe(button('選擇月份'));
  expect(header.querySelector('[aria-label="關閉排程"]')).toBe(button('關閉排程'));
  expect([...header.querySelectorAll('button')].map(node => node.getAttribute('aria-label') || node.textContent)).toEqual(['排程', '休假', '任務', '選擇月份', '關閉排程']);
  expect(container.querySelectorAll('[aria-label="事項類型"]')).toHaveLength(1);
  expect(container.querySelector(`.${styles.typeRow}`)).toBeNull();
  expect(button('切換假期類別')).toBeUndefined();
  expect(button('上個月')).toBeUndefined();
  expect(button('下個月')).toBeUndefined();
  expect(container.textContent).not.toContain('本月排程');
  expect(container.querySelector('[data-calendar-events]')).toBeNull();
  expect(container.querySelector('[aria-label="排程選項"]')).toBeNull();
  await click(button('關閉排程'));
  expect(onClose).toHaveBeenCalledTimes(1);
  expectNoWrites(repo);
});

test('desktop compact header has no empty close button', async () => {
  const repo = memoryRepository(); await render(repo);
  const header = container.querySelector('header');
  expect(header.querySelectorAll('button')).toHaveLength(4);
  expect(header.querySelector('[data-calendar-mobile-header]')).toBeNull();
  expect(button('關閉排程')).toBeUndefined();
  expectNoWrites(repo);
});

test('agenda opens all saved tasks and leave chronologically across months, hides and reopens without writing', async () => {
  const repo = memoryRepository([
    schedule('future', 'Future task', dateInMonth(3)),
    schedule('present', 'Current leave', dateInMonth(0, 12), { type: 'leave', allDay: true }),
    schedule('past', 'Earlier task', dateInMonth(-3)),
    { id: 'memo', date: dateInMonth(0), text: 'Legacy note', userId: 'tester' },
  ]);
  await render(repo);
  expect(rows()).toHaveLength(0);
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  await click(button('排程'));
  expect(button('排程').getAttribute('aria-expanded')).toBe('true');
  const panel = container.querySelector('[aria-label="所有排程"]');
  expect(panel).not.toBeNull();
  expect(container.querySelector('header').nextElementSibling).toBe(panel);
  expect(panel.querySelector('[data-calendar-sheet-handle]')).not.toBeNull();
  expect(container.querySelector('[aria-label="排程選項"]')).toBeNull();
  expect(rows().map(row => row.getAttribute('data-schedule-id'))).toEqual(['past', 'present', 'future']);
  expect(rows()[0].textContent).toContain(dateInMonth(-3).replaceAll('-', '/'));
  expect(rows()[0].textContent).toContain('09:30–10:15');
  expect(rows()[1].textContent).toContain('全天 · 00:00–24:00');
  await chooseMonth(dateInMonth(1));
  expect(rows().map(row => row.getAttribute('data-schedule-id'))).toEqual(['past', 'present', 'future']);
  await click(button('排程')); expect(rows()).toHaveLength(0);
  await click(button('排程')); expect(rows()).toHaveLength(3);
  expect(repo.subscribeCalendar).toHaveBeenCalledTimes(1);
  expectNoWrites(repo);
});

test('opening the saved panel hides the date grid and notifications while keeping the top type controls usable', async () => {
  const repo = memoryRepository([schedule('task', 'Saved task', dateInMonth(0, 8))]);
  await render(repo, { onClose: jest.fn() });
  const calendar = container.querySelector('[data-calendar]');
  const grid = container.querySelector('[aria-label="日期"]');
  const types = container.querySelector('[aria-label="事項類型"]');
  const notifications = button('提醒').parentElement;
  expect(calendar.hasAttribute('data-calendar-panel-open')).toBe(false);
  expect(grid.hidden).toBe(false);
  expect(types.hidden).toBe(false);
  expect(notifications.hidden).toBe(false);
  await click(button('排程'));
  const panel = container.querySelector('[aria-label="所有排程"]');
  expect(calendar.hasAttribute('data-calendar-panel-open')).toBe(true);
  expect(grid.hidden).toBe(true);
  expect(types.hidden).toBe(false);
  expect(types.closest('header')).toBe(container.querySelector('header'));
  expect(types.closest('[hidden]')).toBeNull();
  expect(button('休假').disabled).toBe(false);
  expect(button('任務').disabled).toBe(false);
  expect(notifications.hidden).toBe(true);
  expect(panel.closest('[hidden]')).toBeNull();
  expect(panel.querySelector('[data-calendar-events]').closest('[hidden]')).toBeNull();
  expect(panel.querySelector('[aria-label="日期"]')).toBeNull();
  await click(button('排程'));
  expect(calendar.hasAttribute('data-calendar-panel-open')).toBe(false);
  expect(grid.hidden).toBe(false);
  expect(types.hidden).toBe(false);
  expect(notifications.hidden).toBe(false);
  expectNoWrites(repo);
});

test('empty agenda has a concise empty state and live sync never opens a closed agenda', async () => {
  const repo = memoryRepository(); await render(repo);
  await click(button('排程'));
  expect(container.querySelector('[data-calendar-events]').textContent).toBe('尚無排程');
  await click(button('排程'));
  await act(async () => repo.push([schedule('new', 'Synced task', dateInMonth(2))]));
  expect(rows()).toHaveLength(0);
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  await click(button('排程'));
  expect(rows()[0].textContent).toContain('Synced task');
  expectNoWrites(repo);
});

test.each(['任務', '休假'])('saving %s stays on the calendar and the agenda remains available when explicitly opened', async type => {
  const repo = memoryRepository([schedule('future', 'Keep future task', dateInMonth(2))]);
  await render(repo);
  await click(button('排程'));
  // The top type controls remain available above the opened saved panel.
  await click(button(type));
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  if (type === '任務') await change(field('事項'), 'New task');
  await click(day(dateInMonth(0, 4)));
  await submit();
  expect(container.querySelector('form')).toBeNull();
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  expect(rows()).toHaveLength(0);
  expect(day(dateInMonth(0, 4)).getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelector('[aria-label="日期"]').hidden).toBe(false);
  await click(button('排程'));
  expect(rows()).toHaveLength(2);
  expect(rows().map(row => row.getAttribute('data-schedule-id'))).toContain('future');
  expect(repo.saveCalendarSchedules).toHaveBeenCalledTimes(1);
  expect(repo.snapshot().find(item => item.id !== 'future').type).toBe(type === '休假' ? 'leave' : 'event');
});

test('an all-month item edits in its own month, keeps its id and can still be deleted with confirmation', async () => {
  const original = schedule('future', 'Future workshop', dateInMonth(3, 8));
  const repo = memoryRepository([original]); await render(repo);
  await click(button('排程')); await click(button('修改 Future workshop'));
  expect(container.querySelector('[data-calendar-panel-open]')).toBeNull();
  expect(container.querySelector('[aria-label="所有排程"]')).toBeNull();
  expect(container.querySelector('[aria-label="日期"]').hidden).toBe(false);
  expect(container.querySelector('form[aria-label="編輯行程"]').closest('[hidden]')).toBeNull();
  expect(day(original.date).getAttribute('aria-pressed')).toBe('true');
  expect(field('事項').value).toBe('Future workshop');
  await change(field('事項'), 'Updated workshop'); await submit();
  expect(repo.saveCalendarSchedule).toHaveBeenCalledWith('tester', expect.objectContaining({ date: original.date, title: 'Updated workshop' }), original.id);
  expect(repo.snapshot()[0].createdAtMs).toBe(original.createdAtMs);
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  expect(day(original.date).getAttribute('aria-pressed')).toBe('true');
  await click(button('排程'));
  await click(button('刪除 Updated workshop'));
  const panel = container.querySelector('[aria-label="所有排程"]');
  expect(panel.querySelector('[role="alertdialog"]')).toBe(container.querySelector('[role="alertdialog"]'));
  expect(panel.querySelector('[role="alertdialog"]').closest('[hidden]')).toBeNull();
  expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  await click(button('確認刪除'));
  expect(repo.deleteCalendarSchedule).toHaveBeenCalledWith('tester', original.id);
  expect(rows()).toHaveLength(0);
  expect(container.querySelector('[data-calendar-events]').textContent).toBe('尚無排程');
});

test('saved-panel deletion can be cancelled and failed deletion keeps its confirmation and error visible', async () => {
  const original = schedule('task', 'Keep this task', dateInMonth(0, 8));
  const repo = memoryRepository([original]); await render(repo);
  await click(button('排程')); await click(button('刪除 Keep this task'));
  let panel = container.querySelector('[aria-label="所有排程"]');
  let confirmation = panel.querySelector('[role="alertdialog"]');
  expect(confirmation.closest('[hidden]')).toBeNull();
  expect(document.activeElement).toBe(confirmation);
  await click([...confirmation.querySelectorAll('button')].find(node => node.textContent === '取消'));
  expect(panel.querySelector('[role="alertdialog"]')).toBeNull();
  expect(repo.deleteCalendarSchedule).not.toHaveBeenCalled();
  expect(rows()).toHaveLength(1);

  repo.deleteCalendarSchedule.mockRejectedValueOnce(new Error('Synthetic repository failure'));
  await click(button('刪除 Keep this task')); await click(button('確認刪除'));
  panel = container.querySelector('[aria-label="所有排程"]');
  confirmation = panel.querySelector('[role="alertdialog"]');
  const error = panel.querySelector('[role="alert"]');
  expect(confirmation).not.toBeNull();
  expect(confirmation.closest('[hidden]')).toBeNull();
  expect(error.textContent).toBe('儲存失敗，請再試一次');
  expect(error.closest('[hidden]')).toBeNull();
  expect(button('確認刪除').disabled).toBe(false);
  expect(repo.snapshot()).toEqual([original]);
  expect(rows()).toHaveLength(1);
});

test('changing accounts closes the agenda and stale callbacks cannot disclose previous items', async () => {
  const first = memoryRepository([schedule('first', 'First account task', dateInMonth(-2))]);
  const second = memoryRepository();
  await render(first); await click(button('排程')); expect(rows()).toHaveLength(1);
  await render(second, { uid: 'other' });
  expect(button('排程').getAttribute('aria-expanded')).toBe('false');
  expect(rows()).toHaveLength(0);
  await act(async () => first.push([schedule('stale', 'Stale first account task', dateInMonth(0))]));
  await click(button('排程'));
  expect(rows()).toHaveLength(0);
  expect(container.textContent).not.toContain('First account');
  expect(container.textContent).not.toContain('Stale first');
  expect(first.unsubscribe).toHaveBeenCalledTimes(1);
  expectNoWrites(first); expectNoWrites(second);
});

test('only empty day one has the monochrome trial, including when selected in browsing mode', async () => {
  const repo = memoryRepository(); await render(repo);
  const first = day(dateInMonth(0)), second = day(dateInMonth(0, 2));
  expect(container.querySelectorAll('[data-calendar-neutral-trial]')).toHaveLength(1);
  expect(first.classList.contains(styles.neutralTrial)).toBe(true);
  expect(second.classList.contains(styles.neutralTrial)).toBe(false);
  await click(first);
  expect(first.getAttribute('aria-pressed')).toBe('true');
  expect(first.classList.contains(styles.browseSelected)).toBe(true);
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(true);
  expect(document.querySelector('[data-calendar-day-popover]')).toBeNull();
  expectNoWrites(repo);
});

test('a legacy-only memo on day one keeps the monochrome trial and does not open a task sheet', async () => {
  const repo = memoryRepository([{ id: 'legacy', userId: 'tester', date: dateInMonth(0), text: 'Only a note' }]);
  await render(repo);
  const first = day(dateInMonth(0));
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(true);
  await click(first);
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(true);
  expect(document.querySelector('[data-calendar-day-popover]')).toBeNull();
  expectNoWrites(repo);
});

test.each(['event', 'leave'])('a saved %s on day one retains its semantic color instead of the monochrome trial', async type => {
  const repo = memoryRepository([schedule('saved', 'First day plan', dateInMonth(0), { type, allDay: type === 'leave' })]);
  await render(repo);
  const first = day(dateInMonth(0));
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(false);
  expect(first.classList.contains(type === 'leave' ? styles.leaveDay : styles.taskDay)).toBe(true);
  await click(first);
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(false);
  expectNoWrites(repo);
});

test.each(['任務', '休假'])('selecting empty day one for %s overrides monochrome until deselected', async type => {
  const repo = memoryRepository(); await render(repo);
  await click(button(type));
  const first = day(dateInMonth(0));
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(true);
  await click(first);
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(false);
  expect(first.classList.contains(type === '休假' ? styles.draftLeaveDay : styles.taskDay)).toBe(true);
  expect(first.querySelector(`.${styles.pickedNumber}`)).not.toBeNull();
  await click(first);
  expect(first.hasAttribute('data-calendar-neutral-trial')).toBe(true);
  expect(first.querySelector(`.${styles.pickedNumber}`)).toBeNull();
  expectNoWrites(repo);
});

test('empty ordinary day one no longer has a background or visible rectangular border', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'components/CalendarMemo.module.css'), 'utf8');
  const ordinary = css.match(/\.day\s*\{([^}]*)\}/)?.[1];
  const neutral = css.match(/\.day\.neutralTrial\s*\{([^}]*)\}/)?.[1];
  const browse = css.match(/\.day\.browseSelected\s*\{([^}]*)\}/)?.[1];
  expect(ordinary).toContain('background: none');
  expect(ordinary).toContain('border: 1px solid transparent');
  expect(ordinary).toContain('box-shadow: none');
  expect(neutral).toContain('background: none');
  expect(neutral).not.toContain('linear-gradient');
  expect(browse).toContain('box-shadow: none');
  expect(browse).not.toContain('background:');
});
