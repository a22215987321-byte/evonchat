import { createSchedule, newScheduleDraft, validateSchedule, getAllReminders, getReminderCandidates, getNextReminderAt, formatScheduleTime, zonedDateTime, scheduleToDraft, isActiveCalendarSchedule } from '../lib/calendarSchedule';

const base = { ...newScheduleDraft('2026-10-20'), title: '英文課', time: '10:00', timeZone: 'Asia/Hong_Kong' };
const now = Date.parse('2026-10-15T00:00:00Z');
const make = (input = {}) => ({ id: 'synthetic-event', ...createSchedule({ ...base, ...input }, { uid: 'synthetic-user', now }) });

test('creates an owned timed event and preserves its original zone', () => {
  const event = make();
  expect(validateSchedule(event)).toBe(true);
  expect(event.startsAtMs).toBe(Date.parse('2026-10-20T02:00:00Z'));
  expect(event.endsAtMs - event.startsAtMs).toBe(3600000);
  expect(formatScheduleTime(event)).toBe('10:00–11:00');
  expect(scheduleToDraft(event)).toMatchObject(base);
});
test('previous day and two hour reminders fire once at their due instant, not early', () => {
  const event = make();
  const [day, hours] = getAllReminders(event);
  expect(day.dueAtMs).toBe(event.startsAtMs - 86400000);
  expect(hours.dueAtMs).toBe(event.startsAtMs - 7200000);
  expect(getReminderCandidates(event, day.dueAtMs - 1)).toEqual([]);
  expect(getReminderCandidates(event, day.dueAtMs)).toEqual([day]);
  expect(getReminderCandidates(event, hours.dueAtMs)).toEqual([hours]);
  expect(getReminderCandidates(event, day.dueAtMs + 900001)).toEqual([]);
  expect(getReminderCandidates(event, event.startsAtMs)).toEqual([]);
});
test('new appointments do not replay reminders from before creation', () => {
  const event = createSchedule(base, { uid: 'synthetic-user', now: Date.parse('2026-10-20T01:00:00Z') });
  expect(getAllReminders(event)).toEqual([]);
  expect(event.nextReminderAtMs).toBeNull();
});
test('all-day leave lasts until the next midnight and reminds at 09:00 / 07:00', () => {
  const event = make({ type: 'leave', allDay: true });
  expect(formatScheduleTime(event)).toBe('全天');
  expect(event.startsAtMs).toBe(Date.parse('2026-10-19T16:00:00Z'));
  expect(getAllReminders(event).map(r => r.dueAtMs)).toEqual([Date.parse('2026-10-19T01:00:00Z'), Date.parse('2026-10-19T23:00:00Z')]);
  expect(validateSchedule(event)).toBe(true);
});
test('overnight events show the end date', () => expect(formatScheduleTime(make({ time: '23:30', durationMinutes: 90 }))).toBe('23:30–10-21 01:00'));
test('missing DST hour is rejected and repeated hour has deterministic first instant', () => {
  expect(() => zonedDateTime('2026-03-08', '02:30', 'America/New_York')).toThrow();
  expect(zonedDateTime('2026-11-01', '01:30', 'America/New_York')).toBe(Date.parse('2026-11-01T05:30:00Z'));
});
test('previous-day reminder retains wall-clock time across DST and all-day span is correct', () => {
  const event = { id: 'dst', ...createSchedule({ ...base, date: '2026-03-08', allDay: true, timeZone: 'America/New_York' }, { uid: 'user', now: Date.parse('2026-03-01T00:00:00Z') }) };
  expect(event.endsAtMs - event.startsAtMs).toBe(23 * 3600000);
  expect(getAllReminders(event)[0].dueAtMs).toBe(Date.parse('2026-03-07T14:00:00Z'));
});
test.each([{ date: '2026-02-30' }, { time: '24:00' }, { durationMinutes: 0 }, { durationMinutes: 1.5 }, { durationMinutes: 10081 }, { title: '' }, { title: 'x'.repeat(101) }, { timeZone: 'invalid' }, { type: 'invalid' }])('invalid input is rejected: %j', input => expect(() => make(input)).toThrow());
test('tampered instants and malformed records are not used for reminders', () => {
  expect(validateSchedule({ ...make(), startsAtMs: 1 })).toBe(false);
  expect(getReminderCandidates({ kind: 'schedule' }, now)).toEqual([]);
});
test('editing preserves creation time and updates future delivery cursor', () => {
  const existing = make();
  const later = createSchedule({ ...base, time: '12:00' }, { uid: 'synthetic-user', now: now + 1000, existing });
  expect(later.createdAtMs).toBe(existing.createdAtMs);
  expect(later.updatedAtMs).toBe(now + 1000);
  expect(later.nextReminderAtMs).toBe(getNextReminderAt(later, now + 1000));
});

test.each(['event', 'leave'])('%s remains visible before and during its time, but not at its exact end', type => {
  const event = make({ type });
  expect(isActiveCalendarSchedule(event, event.startsAtMs - 1)).toBe(true);
  expect(isActiveCalendarSchedule(event, event.startsAtMs)).toBe(true);
  expect(isActiveCalendarSchedule(event, event.endsAtMs - 1)).toBe(true);
  expect(isActiveCalendarSchedule(event, event.endsAtMs)).toBe(false);
  expect(isActiveCalendarSchedule(event, event.endsAtMs + 1)).toBe(false);
});

test('overnight timed schedules do not expire just because their saved date has passed', () => {
  const event = make({ time: '23:30', durationMinutes: 90 });
  expect(isActiveCalendarSchedule(event, Date.parse('2026-10-20T16:30:00Z'))).toBe(true);
  expect(isActiveCalendarSchedule(event, Date.parse('2026-10-20T17:00:00Z'))).toBe(false);
});

test.each([
  ['2026-10-26', 'Asia/Hong_Kong', '2026-10-26T16:00:00Z', 24],
  ['2026-03-08', 'America/New_York', '2026-03-09T04:00:00Z', 23],
  ['2026-11-01', 'America/New_York', '2026-11-02T05:00:00Z', 25],
])('all-day leave on %s in %s expires at its own next midnight %s', (date, timeZone, expectedEnd, hours) => {
  const event = make({ date, timeZone, type: 'leave', allDay: true });
  expect(event.endsAtMs).toBe(Date.parse(expectedEnd));
  expect(event.endsAtMs - event.startsAtMs).toBe(hours * 3600000);
  expect(isActiveCalendarSchedule(event, event.endsAtMs - 1)).toBe(true);
  expect(isActiveCalendarSchedule(event, event.endsAtMs)).toBe(false);
  expect(isActiveCalendarSchedule({ ...event, endsAtMs: event.endsAtMs + 60000 }, event.endsAtMs - 1)).toBe(false);
});

test.each([undefined, null, NaN, Infinity, -Infinity, 'later'])('malformed end %s is never treated as active', endsAtMs => {
  expect(isActiveCalendarSchedule({ ...make(), endsAtMs }, now)).toBe(false);
});

test('legacy notes, holidays and incomplete schedule records are outside active schedule visibility', () => {
  const event = make();
  expect(isActiveCalendarSchedule({ date: base.date, text: 'A legacy memo' }, now)).toBe(false);
  expect(isActiveCalendarSchedule({ date: base.date, name: 'Holiday' }, now)).toBe(false);
  expect(isActiveCalendarSchedule({ kind: 'schedule', endsAtMs: event.endsAtMs }, now)).toBe(false);
  expect(isActiveCalendarSchedule(event, NaN)).toBe(false);
  expect(isActiveCalendarSchedule(event, Infinity)).toBe(false);
  expect(isActiveCalendarSchedule(event, String(now))).toBe(false);
});

test('visibility does not mutate records or invent completion semantics for unknown fields', () => {
  const event = Object.freeze({ ...make(), completed: true, status: 'cancelled' });
  expect(isActiveCalendarSchedule(event, event.endsAtMs - 1)).toBe(true);
  expect(isActiveCalendarSchedule(event, event.endsAtMs)).toBe(false);
  expect(event.completed).toBe(true);
  expect(event.status).toBe('cancelled');
});

test('visibility validation is refreshed if a previously checked record is mutated in place', () => {
  const event = make();
  const end = event.endsAtMs;
  expect(isActiveCalendarSchedule(event, end - 1)).toBe(true);
  event.endsAtMs = end + 1;
  expect(isActiveCalendarSchedule(event, end - 1)).toBe(false);
  event.endsAtMs = end;
  expect(isActiveCalendarSchedule(event, end - 1)).toBe(true);
  event.reminders[0] = 1;
  expect(isActiveCalendarSchedule(event, end - 1)).toBe(false);
  event.reminders[0] = 1440;
  event.timeZone = 'invalid';
  expect(isActiveCalendarSchedule(event, end - 1)).toBe(false);
});
