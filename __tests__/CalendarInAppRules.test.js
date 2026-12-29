import { createSchedule, getAllReminders, getInAppReminderCandidates, getReminderCandidates } from '../lib/calendarSchedule';

const MINUTE = 60000;
const input = { title: 'English lesson', date: '2026-10-20', time: '10:00', timeZone: 'Asia/Hong_Kong', type: 'event', allDay: false, durationMinutes: 60 };
const created = Date.parse('2026-10-13T00:00:00Z');
const make = (changes = {}, now = created) => ({ id: 'synthetic-event', ...createSchedule({ ...input, ...changes }, { uid: 'owner-a', now }) });

test('day-before reminder appears at the threshold, never before it', () => {
  const event = make(); const [day] = getAllReminders(event);
  expect(day.dueAtMs).toBe(event.startsAtMs - 24 * 60 * MINUTE);
  expect(getInAppReminderCandidates(event, day.dueAtMs - 1)).toEqual([]);
  expect(getInAppReminderCandidates(event, day.dueAtMs)).toEqual([day]);
});
test('two-hour threshold replaces the earlier reminder instead of returning a backlog', () => {
  const event = make(); const [day, hours] = getAllReminders(event);
  expect(hours.dueAtMs).toBe(event.startsAtMs - 120 * MINUTE);
  expect(getInAppReminderCandidates(event, hours.dueAtMs - 1)).toEqual([day]);
  expect(getInAppReminderCandidates(event, hours.dueAtMs)).toEqual([hours]);
  expect(getInAppReminderCandidates(event, hours.dueAtMs + 30 * MINUTE)).toEqual([hours]);
});
test('returning after 15 minutes still gets the latest useful in-app reminder', () => {
  const event = make(); const [day] = getAllReminders(event); const returningAt = day.dueAtMs + 16 * MINUTE;
  expect(getReminderCandidates(event, returningAt)).toEqual([]); // Background push grace is deliberately separate.
  expect(getInAppReminderCandidates(event, returningAt)).toEqual([day]);
});
test('returning many hours later does not emit both day-before and two-hour notices', () => {
  const event = make(); const [, hours] = getAllReminders(event);
  const result = getInAppReminderCandidates(event, event.startsAtMs - MINUTE);
  expect(result).toEqual([hours]); expect(result).toHaveLength(1);
});
test('timed event reminders stop exactly at the event start, even if not previously seen', () => {
  const event = make();
  expect(getInAppReminderCandidates(event, event.startsAtMs - 1)).toHaveLength(1);
  expect(getInAppReminderCandidates(event, event.startsAtMs)).toEqual([]);
  expect(getInAppReminderCandidates(event, event.startsAtMs + MINUTE)).toEqual([]);
});
test('creation after the day-before threshold prevents backfilling that notice but keeps the future two-hour notice', () => {
  const original = make(); const [day, hours] = getAllReminders(original); const event = make({}, day.dueAtMs + MINUTE);
  expect(getInAppReminderCandidates(event, day.dueAtMs + 30 * MINUTE)).toEqual([]);
  expect(getInAppReminderCandidates(event, hours.dueAtMs)).toEqual([hours]);
});
test('creation after both reminder thresholds produces no stale immediate notice', () => {
  const original = make(); const event = make({}, original.startsAtMs - 30 * MINUTE);
  expect(getAllReminders(event)).toEqual([]);
  expect(getInAppReminderCandidates(event, original.startsAtMs - 20 * MINUTE)).toEqual([]);
});
test('creation exactly at a reminder due instant may show that current reminder', () => {
  const original = make(); const [, hours] = getAllReminders(original); const event = make({}, hours.dueAtMs);
  expect(getInAppReminderCandidates(event, hours.dueAtMs)).toEqual([hours]);
});
test.each([null, undefined, {}, { kind: 'memo', text: 'not a schedule' }, { kind: 'schedule', userId: 'owner-a' }])('invalid or legacy record is ignored without throwing: %j', record => {
  expect(getInAppReminderCandidates(record, created)).toEqual([]);
});
test('tampered timestamps, title or time zone never produce in-app reminders', () => {
  const event = make(); const [day] = getAllReminders(event);
  for (const changes of [{ startsAtMs: 0 }, { reminderAnchorMs: 0 }, { title: '' }, { timeZone: 'invalid/zone' }, { createdAtMs: -1 }]) {
    expect(getInAppReminderCandidates({ ...event, ...changes }, day.dueAtMs)).toEqual([]);
  }
});
test('all-day leave uses previous-day 09:00 and same-day 07:00, stopping at its 09:00 reminder anchor', () => {
  const event = make({ allDay: true, type: 'leave' }); const [day, hours] = getAllReminders(event);
  expect(day.dueAtMs).toBe(Date.parse('2026-10-19T01:00:00Z'));
  expect(hours.dueAtMs).toBe(Date.parse('2026-10-19T23:00:00Z'));
  expect(getInAppReminderCandidates(event, Date.parse('2026-10-19T23:30:00Z'))).toEqual([hours]);
  expect(getInAppReminderCandidates(event, event.reminderAnchorMs)).toEqual([]);
});
test('day-before retains local clock time through DST rather than forcing exactly 24 elapsed hours', () => {
  const event = make({ date: '2026-03-08', time: '09:00', timeZone: 'America/New_York' }, Date.parse('2026-03-01T00:00:00Z'));
  const [day] = getAllReminders(event); expect(day.dueAtMs).toBe(Date.parse('2026-03-07T14:00:00Z'));
  expect(event.startsAtMs - day.dueAtMs).toBe(23 * 60 * MINUTE); expect(getInAppReminderCandidates(event, day.dueAtMs)).toEqual([day]);
});
test('rescheduling changes the reminder identity and does not use the old due threshold', () => {
  const original = make(); const later = { id: original.id, ...createSchedule({ ...input, date: '2026-10-21' }, { uid: 'owner-a', now: created + MINUTE, existing: original }) };
  const [oldDay] = getAllReminders(original); const [newDay] = getAllReminders(later);
  expect(newDay.key).not.toBe(oldDay.key); expect(getInAppReminderCandidates(later, oldDay.dueAtMs)).toEqual([]);
  expect(getInAppReminderCandidates(later, newDay.dueAtMs)).toEqual([newDay]);
});
