import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import useCalendarClock from '../lib/useCalendarClock';
import { createSchedule, dateKey, deviceTimeZone, isActiveCalendarSchedule, newScheduleDraft } from '../lib/calendarSchedule';

let dom, root, container, latestNow;
const initial = () => new Date(2026, 9, 26, 10, 0, 59, 900);
const itemsFor = (date = dateKey(), time = '10:00', durationMinutes = 1, extra = {}) => ({
  ...createSchedule({ ...newScheduleDraft(date), title: 'Synthetic task', time, durationMinutes, timeZone: deviceTimeZone(), ...extra }, { uid: 'synthetic-user', now: Date.now() - 1000 }),
  id: `synthetic-${date}-${time}-${durationMinutes}`,
});
function Fixture({ items, enabled = true }) {
  latestNow = useCalendarClock(items, enabled);
  const visible = (Array.isArray(items) ? items : []).filter(item => isActiveCalendarSchedule(item, latestNow));
  return <output data-now={latestNow}>{visible.map(item => item.id).join(',')}</output>;
}
async function render(items = [], enabled = true) { await act(async () => root.render(<Fixture items={items} enabled={enabled} />)); }
async function tick(ms) { await act(async () => jest.advanceTimersByTime(ms)); }
async function dispatch(target, type) { await act(async () => target.dispatchEvent(new window.Event(type))); }
const visible = () => container.querySelector('output').textContent;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers({ now: initial(), doNotFake: ['nextTick', 'queueMicrotask'] });
  container = document.getElementById('root');
  root = createRoot(container);
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  expect(jest.getTimerCount()).toBe(0);
  jest.restoreAllMocks();
  jest.useRealTimers();
  dom.window.close();
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test('a task remains visible 1ms before its exact end and expires at that boundary without polling', async () => {
  const event = itemsFor();
  await render([event]);
  const before = latestNow;
  expect(visible()).toBe(event.id);
  expect(jest.getTimerCount()).toBe(1);
  await tick(99);
  expect(latestNow).toBe(before);
  expect(visible()).toBe(event.id);
  await tick(1);
  expect(latestNow).toBe(event.endsAtMs);
  expect(visible()).toBe('');
  expect(jest.getTimerCount()).toBe(1);
});

test('the clock proceeds through different end times and ignores already ended items', async () => {
  const first = itemsFor();
  const second = itemsFor(dateKey(), '10:00', 2);
  await render([first, second, { ...first, id: 'expired', endsAtMs: first.startsAtMs }]);
  await tick(100);
  expect(visible()).toBe(second.id);
  await tick(59999);
  expect(visible()).toBe(second.id);
  await tick(1);
  expect(visible()).toBe('');
  expect(latestNow).toBe(second.endsAtMs);
  expect(jest.getTimerCount()).toBe(1);
});

test('adding and editing schedules replaces the next timeout instead of leaving stale timers', async () => {
  const late = itemsFor(dateKey(), '10:00', 10);
  await render([late]);
  const earlier = itemsFor();
  await render([late, earlier]);
  expect(jest.getTimerCount()).toBe(1);
  await tick(100);
  expect(visible()).toBe(late.id);
  const edited = itemsFor(dateKey(), '10:00', 2);
  await render([edited]);
  expect(jest.getTimerCount()).toBe(1);
  await tick(60000);
  expect(visible()).toBe('');
  expect(latestNow).toBe(edited.endsAtMs);
});

test('an empty or malformed list schedules only local midnight and cannot create a zero-delay timer loop', async () => {
  const event = itemsFor();
  await render([{ kind: 'schedule', endsAtMs: NaN }, { ...event, endsAtMs: Infinity }, { date: dateKey(), text: 'Legacy memo' }, event]);
  await tick(100);
  const atEnd = latestNow;
  expect(visible()).toBe('');
  await tick(1000);
  expect(latestNow).toBe(atEnd);
  expect(jest.getTimerCount()).toBe(1);
  await render(null);
  expect(jest.getTimerCount()).toBe(1);
});

test('local midnight updates the clock across a month boundary even when there are no schedules', async () => {
  jest.setSystemTime(new Date(2026, 9, 31, 23, 59, 59, 900));
  await render([]);
  await tick(99);
  expect(dateKey(new Date(latestNow))).toBe('2026-10-31');
  await tick(1);
  expect(dateKey(new Date(latestNow))).toBe('2026-11-01');
  expect(jest.getTimerCount()).toBe(1);
});

test('all-day leave expires at the saved Hong Kong midnight rather than the browser date', async () => {
  const event = itemsFor('2026-10-26', '09:00', 60, { type: 'leave', allDay: true, timeZone: 'Asia/Hong_Kong' });
  jest.setSystemTime(event.endsAtMs - 100);
  await render([event]);
  await tick(99);
  expect(visible()).toBe(event.id);
  await tick(1);
  expect(visible()).toBe('');
  expect(latestNow).toBe(Date.parse('2026-10-26T16:00:00Z'));
});

test('a daylight-saving all-day leave ends at the correct zoned midnight after a 23-hour day', async () => {
  const event = itemsFor('2026-03-08', '09:00', 60, { type: 'leave', allDay: true, timeZone: 'America/New_York' });
  jest.setSystemTime(event.endsAtMs - 100);
  await render([event]);
  await tick(100);
  expect(visible()).toBe('');
  expect(latestNow).toBe(Date.parse('2026-03-09T04:00:00Z'));
});

test.each(['focus', 'pageshow'])('%s catches up after a sleeping page missed the end boundary', async type => {
  const event = itemsFor();
  await render([event]);
  jest.setSystemTime(event.endsAtMs + 30000);
  await dispatch(window, type);
  expect(visible()).toBe('');
  expect(latestNow).toBe(Date.now());
  expect(jest.getTimerCount()).toBe(1);
});

test('visibility restoration and page resume refresh immediately without a new cloud snapshot', async () => {
  const event = itemsFor();
  await render([event]);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  jest.setSystemTime(event.endsAtMs + 5000);
  await dispatch(document, 'visibilitychange');
  expect(visible()).toBe(event.id);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  await dispatch(document, 'visibilitychange');
  expect(visible()).toBe('');
  jest.setSystemTime(event.endsAtMs - 1);
  await dispatch(document, 'resume');
  expect(visible()).toBe(event.id);
  await tick(1);
  expect(visible()).toBe('');
});

test('unmount removes every listener and the pending end timeout', async () => {
  const removeWindow = jest.spyOn(window, 'removeEventListener');
  const removeDocument = jest.spyOn(document, 'removeEventListener');
  await render([itemsFor()]);
  await act(async () => root.render(null));
  expect(jest.getTimerCount()).toBe(0);
  expect(removeWindow).toHaveBeenCalledWith('focus', expect.any(Function));
  expect(removeWindow).toHaveBeenCalledWith('pageshow', expect.any(Function));
  expect(removeDocument).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  expect(removeDocument).toHaveBeenCalledWith('resume', expect.any(Function));
  await dispatch(window, 'focus');
  expect(jest.getTimerCount()).toBe(0);
});

test('disabled clocks create no timer or resume listeners and enabling catches up immediately', async () => {
  const addWindow = jest.spyOn(window, 'addEventListener');
  const addDocument = jest.spyOn(document, 'addEventListener');
  const event = itemsFor();
  await render([event], false);
  const initialNow = latestNow;
  expect(jest.getTimerCount()).toBe(0);
  expect(addWindow).not.toHaveBeenCalledWith('focus', expect.any(Function));
  expect(addWindow).not.toHaveBeenCalledWith('pageshow', expect.any(Function));
  expect(addDocument).not.toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  expect(addDocument).not.toHaveBeenCalledWith('resume', expect.any(Function));
  await tick(1000);
  await dispatch(window, 'focus');
  expect(latestNow).toBe(initialNow);
  expect(jest.getTimerCount()).toBe(0);
  await render([event], true);
  expect(latestNow).toBe(Date.now());
  expect(visible()).toBe('');
  expect(jest.getTimerCount()).toBe(1);
});

test('disabling an active clock removes its timer and listeners, then re-enabling schedules the current boundary', async () => {
  const removeWindow = jest.spyOn(window, 'removeEventListener');
  const removeDocument = jest.spyOn(document, 'removeEventListener');
  const event = itemsFor();
  await render([event]);
  expect(jest.getTimerCount()).toBe(1);
  await render([event], false);
  expect(jest.getTimerCount()).toBe(0);
  expect(removeWindow).toHaveBeenCalledWith('focus', expect.any(Function));
  expect(removeWindow).toHaveBeenCalledWith('pageshow', expect.any(Function));
  expect(removeDocument).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  expect(removeDocument).toHaveBeenCalledWith('resume', expect.any(Function));
  const disabledNow = latestNow;
  await tick(1000);
  await dispatch(document, 'resume');
  await dispatch(window, 'pageshow');
  expect(latestNow).toBe(disabledNow);
  expect(jest.getTimerCount()).toBe(0);
  const later = itemsFor(dateKey(), '10:00', 2);
  await render([later], true);
  expect(latestNow).toBe(Date.now());
  expect(jest.getTimerCount()).toBe(1);
  await tick(later.endsAtMs - Date.now());
  expect(visible()).toBe('');
  expect(jest.getTimerCount()).toBe(1);
});
