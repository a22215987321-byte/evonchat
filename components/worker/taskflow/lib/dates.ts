import type { ISODate, ISODateTime } from "@worker/types";

/**
 * All calendar math works on `YYYY-MM-DD` strings interpreted in local time.
 * Timestamps (`ISODateTime`) are only used for ordering and "x minutes ago".
 */

const DAY_MS = 86_400_000;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Local-time `YYYY-MM-DD` for a Date. */
export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Parses `YYYY-MM-DD` into a local-noon Date (DST-safe). Returns null on bad input. */
export function parseISODate(value: ISODate | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return Number.isNaN(date.valueOf()) ? null : date;
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function addDays(value: ISODate, days: number): ISODate {
  const date = parseISODate(value) ?? new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** `YYYY-MM-DD` for today + `days` (negative allowed). */
export function dateOffset(days: number): ISODate {
  return addDays(todayISO(), days);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (!a || !b) return 0;
  return Math.round((b.valueOf() - a.valueOf()) / DAY_MS);
}

export function compareISODate(a: ISODate | null, b: ISODate | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

export function isBeforeToday(value: ISODate | null): boolean {
  return value !== null && value < todayISO();
}

export function isToday(value: ISODate | null): boolean {
  return value !== null && value === todayISO();
}

export function isOverdue(dueDate: ISODate | null, completed: boolean): boolean {
  return !completed && isBeforeToday(dueDate);
}

/** Monday-based start of the week containing `value`. */
export function startOfWeek(value: ISODate): ISODate {
  const date = parseISODate(value) ?? new Date();
  const day = (date.getDay() + 6) % 7; // Monday = 0
  date.setDate(date.getDate() - day);
  return toISODate(date);
}

export function endOfWeek(value: ISODate): ISODate {
  return addDays(startOfWeek(value), 6);
}

export function startOfMonth(value: ISODate): ISODate {
  return `${value.slice(0, 7)}-01`;
}

export function endOfMonth(value: ISODate): ISODate {
  const date = parseISODate(startOfMonth(value)) ?? new Date();
  date.setMonth(date.getMonth() + 1);
  date.setDate(0);
  return toISODate(date);
}

export function addMonths(value: ISODate, months: number): ISODate {
  const date = parseISODate(startOfMonth(value)) ?? new Date();
  date.setMonth(date.getMonth() + months);
  return toISODate(date);
}

/** Inclusive list of dates between two ISO dates. */
export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const days: ISODate[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 3660) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

export function isWeekend(value: ISODate): boolean {
  const date = parseISODate(value);
  if (!date) return false;
  const day = date.getDay();
  return day === 0 || day === 6;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "Sep 13" or "Sep 13, 2025" when the year differs from the current one. */
export function formatDate(value: ISODate | null | undefined, options?: { withYear?: boolean }): string {
  const date = parseISODate(value);
  if (!date) return "";
  const base = `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
  const showYear = options?.withYear ?? date.getFullYear() !== new Date().getFullYear();
  return showYear ? `${base}, ${date.getFullYear()}` : base;
}

/** "Today", "Tomorrow", "Yesterday", or a short date. */
export function formatRelativeDate(value: ISODate | null | undefined): string {
  if (!value) return "";
  const today = todayISO();
  if (value === today) return "Today";
  if (value === addDays(today, 1)) return "Tomorrow";
  if (value === addDays(today, -1)) return "Yesterday";
  return formatDate(value);
}

export function formatMonthYear(value: ISODate): string {
  const date = parseISODate(value);
  if (!date) return "";
  return `${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMonthShort(value: ISODate): string {
  const date = parseISODate(value);
  if (!date) return "";
  return `${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateRange(start: ISODate | null, end: ISODate | null): string {
  if (start && end) return `${formatDate(start)} – ${formatDate(end)}`;
  if (end) return formatDate(end);
  if (start) return `From ${formatDate(start)}`;
  return "";
}

/** "just now", "5m ago", "3h ago", "2d ago", or a date for older items. */
export function formatTimeAgo(value: ISODateTime, now: Date = new Date()): string {
  const then = new Date(value).valueOf();
  if (Number.isNaN(then)) return "";
  const diff = Math.max(0, now.valueOf() - then);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(toISODate(new Date(then)));
}

/** "Sep 13, 2:45 PM" for activity timestamps. */
export function formatDateTime(value: ISODateTime): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const hours = date.getHours();
  const suffix = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}, ${h12}:${pad2(date.getMinutes())} ${suffix}`;
}

/** Human "Due in 3 days" / "3 days overdue" / "Due today". */
export function describeDue(dueDate: ISODate | null, completed: boolean): string {
  if (!dueDate) return "No due date";
  if (completed) return `Completed · due ${formatDate(dueDate)}`;
  const delta = daysBetween(todayISO(), dueDate);
  if (delta === 0) return "Due today";
  if (delta === 1) return "Due tomorrow";
  if (delta > 1) return `Due in ${delta} days`;
  if (delta === -1) return "1 day overdue";
  return `${Math.abs(delta)} days overdue`;
}
