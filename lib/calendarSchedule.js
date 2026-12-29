export const DEFAULT_REMINDERS = [1440, 120];
export const REMINDER_GRACE_MS = 15 * 60 * 1000;
const MINUTE = 60000;
const formatters = new Map();
const visibilityValidation = new WeakMap();
const VISIBILITY_FIELDS = ['kind', 'userId', 'title', 'type', 'date', 'time', 'timeZone', 'allDay',
  'durationMinutes', 'startsAtMs', 'endsAtMs', 'reminderAnchorMs', 'createdAtMs', 'updatedAtMs'];

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function deviceTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}
function partsAt(ms, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  return Object.fromEntries(formatters.get(zone).formatToParts(new Date(ms)).filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
}
function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}
export function zonedDateTime(date, time, timeZone) {
  if (!validDate(date) || typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('請選擇有效日期與時間');
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 4; i++) {
    const p = partsAt(guess, timeZone);
    const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += target - wall;
  }
  // Reject nonexistent spring-forward times; choose the first occurrence when
  // a clock repeats in autumn. Store the instant so changing device zone cannot
  // move an existing appointment.
  const candidates = [];
  for (let offset = -180; offset <= 180; offset += 15) {
    const value = guess + offset * MINUTE;
    const p = partsAt(value, timeZone);
    if (p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute) candidates.push(value);
  }
  if (!candidates.length) throw new Error('此時間因夏令時間不存在，請選其他時間');
  return Math.min(...candidates);
}
function shiftedDate(date, delta) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}
export function newScheduleDraft(date = dateKey()) {
  return { date, title: '', type: 'event', time: '09:00', durationMinutes: 60, allDay: false, timeZone: deviceTimeZone(), reminders: [...DEFAULT_REMINDERS] };
}
export function scheduleToDraft(event) {
  return { date: event.date, title: event.title, type: event.type, time: event.time, durationMinutes: event.durationMinutes, allDay: event.allDay, timeZone: event.timeZone, reminders: [...DEFAULT_REMINDERS] };
}
export function reminderKey(event, lead) { return `${event.id}:${event.reminderAnchorMs}:${lead}`; }
function previousDayReminder(event) {
  try { return zonedDateTime(shiftedDate(event.date, -1), event.allDay ? '09:00' : event.time, event.timeZone); }
  catch { return event.reminderAnchorMs - 1440 * MINUTE; }
}
export function getAllReminders(event) {
  return DEFAULT_REMINDERS.map(lead => ({ key: reminderKey(event, lead), lead, dueAtMs: lead === 1440
    ? previousDayReminder(event)
    : event.reminderAnchorMs - lead * MINUTE }))
    .filter(reminder => reminder.dueAtMs >= event.createdAtMs);
}
export function getNextReminderAt(event, now = Date.now()) {
  return getAllReminders(event).filter(item => item.dueAtMs >= now).sort((a, b) => a.dueAtMs - b.dueAtMs)[0]?.dueAtMs ?? null;
}
export function getReminderCandidates(event, now = Date.now()) {
  if (!validateSchedule(event) || event.reminderAnchorMs <= now) return [];
  return getAllReminders(event).filter(item => item.dueAtMs <= now && now - item.dueAtMs <= REMINDER_GRACE_MS);
}
// In-page reminders catch up when the user returns, until the event starts.
// Only the latest due reminder is shown, rather than a backlog of both alerts.
export function getInAppReminderCandidates(event, now = Date.now()) {
  if (!validateSchedule(event) || event.reminderAnchorMs <= now) return [];
  const latest = getAllReminders(event).filter(item => item.dueAtMs <= now)
    .sort((a, b) => b.dueAtMs - a.dueAtMs)[0];
  return latest ? [latest] : [];
}
export function createSchedule(input, { uid, now = Date.now(), existing } = {}) {
  if (!uid || typeof uid !== 'string' || uid.includes('/')) throw new Error('請先登入');
  const title = String(input.title || '').trim();
  if (!title || title.length > 100) throw new Error('事項名稱限 1–100 字');
  if (!['event', 'leave'].includes(input.type)) throw new Error('請選擇行程或休假');
  const allDay = input.allDay === true;
  const duration = Number(input.durationMinutes);
  if (!allDay && (!Number.isInteger(duration) || duration < 1 || duration > 10080)) throw new Error('時長限 1–10080 分鐘');
  const timeZone = input.timeZone || deviceTimeZone();
  const time = allDay ? '00:00' : input.time;
  const startsAtMs = zonedDateTime(input.date, time, timeZone);
  const endsAtMs = allDay ? zonedDateTime(shiftedDate(input.date, 1), '00:00', timeZone) : startsAtMs + duration * MINUTE;
  const event = {
    kind: 'schedule', userId: uid, title, type: input.type, date: input.date, time, timeZone, allDay,
    durationMinutes: allDay ? (endsAtMs - startsAtMs) / MINUTE : duration,
    startsAtMs, endsAtMs, reminderAnchorMs: allDay ? zonedDateTime(input.date, '09:00', timeZone) : startsAtMs,
    reminders: [...DEFAULT_REMINDERS], createdAtMs: existing?.createdAtMs ?? now, updatedAtMs: Math.max(now, existing?.createdAtMs ?? now),
  };
  event.nextReminderAtMs = getNextReminderAt(event, now);
  return event;
}
export function validateSchedule(event) {
  try {
    if (!event || event.kind !== 'schedule' || typeof event.userId !== 'string' || !event.userId || event.userId.includes('/')) return false;
    if (typeof event.title !== 'string' || !event.title.trim() || event.title.length > 100 || !['event', 'leave'].includes(event.type) || typeof event.allDay !== 'boolean') return false;
    if (![event.startsAtMs, event.endsAtMs, event.reminderAnchorMs, event.createdAtMs, event.updatedAtMs].every(Number.isSafeInteger)) return false;
    if (event.createdAtMs < 0 || event.updatedAtMs < event.createdAtMs || !Array.isArray(event.reminders) || event.reminders.join(',') !== DEFAULT_REMINDERS.join(',')) return false;
    if (!Number.isInteger(event.durationMinutes) || event.durationMinutes < 1 || event.durationMinutes > 10080) return false;
    const start = zonedDateTime(event.date, event.allDay ? '00:00' : event.time, event.timeZone);
    const end = event.allDay ? zonedDateTime(shiftedDate(event.date, 1), '00:00', event.timeZone) : start + event.durationMinutes * MINUTE;
    const anchor = event.allDay ? zonedDateTime(event.date, '09:00', event.timeZone) : start;
    return event.startsAtMs === start && event.endsAtMs === end && event.reminderAnchorMs === anchor;
  } catch { return false; }
}
// Visibility is derived from the stored end instant, never a device-local date
// string. Validation also checks all-day ends against the saved date/time zone,
// including 23/25-hour daylight-saving days. The current schedule schema has no
// completed/cancelled flag; unrelated legacy notes are not schedules.
export function isActiveCalendarSchedule(event, nowMs = Date.now()) {
  if (!Number.isFinite(nowMs) || !event || typeof event !== 'object') return false;
  try {
    // Time-zone validation is relatively expensive. Reuse it for an unchanged
    // record, but compare every validated value so an in-place edit cannot keep
    // a stale valid result. Clock updates still compare the exact end instant.
    const fields = [...VISIBILITY_FIELDS.map(key => event[key]),
      Array.isArray(event.reminders) ? event.reminders.join(',') : null];
    let cached = visibilityValidation.get(event);
    if (!cached || !fields.every((field, index) => Object.is(field, cached.fields[index]))) {
      cached = { fields, valid: validateSchedule(event) };
      visibilityValidation.set(event, cached);
    }
    return cached.valid && nowMs < event.endsAtMs;
  } catch { return false; }
}
export function formatScheduleTime(event) {
  if (event.allDay) return '全天';
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: event.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const end = partsAt(event.endsAtMs, event.timeZone);
  const endDate = `${end.year}-${String(end.month).padStart(2, '0')}-${String(end.day).padStart(2, '0')}`;
  return `${formatter.format(event.startsAtMs)}–${endDate !== event.date ? endDate.slice(5) + ' ' : ''}${formatter.format(event.endsAtMs)}`;
}
