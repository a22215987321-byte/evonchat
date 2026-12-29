const DAY_MS = 86400000;
const HONG_KONG_OFFSET_MS = 8 * 60 * 60 * 1000;

function validDate(milliseconds) {
  if (!Number.isFinite(milliseconds)) return null;
  const date = new Date(milliseconds);
  return Number.isFinite(date.getTime()) ? date : null;
}

// A date-only personal override represents midnight in Hong Kong, never UTC.
function dateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = validDate(Date.UTC(year, month - 1, day) - HONG_KONG_OFFSET_MS);
  const local = date && new Date(date.getTime() + HONG_KONG_OFFSET_MS);
  return local && local.getUTCFullYear() === year && local.getUTCMonth() === month - 1 && local.getUTCDate() === day ? date : null;
}

export function getFriendshipDate(value) {
  if (value == null || value === "") return null;
  try {
    if (value instanceof Date) return validDate(value.getTime());
    if (typeof value === "number") return validDate(value);
    if (typeof value === "string") {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return dateOnly(value);
      if (!/^\d{4}-\d{2}-\d{2}T/.test(value) || !dateOnly(value.slice(0, 10))) return null;
      return validDate(Date.parse(value));
    }
    if (typeof value.toDate === "function") {
      const date = value.toDate();
      return date instanceof Date ? validDate(date.getTime()) : null;
    }
    if (typeof value.toMillis === "function") return validDate(value.toMillis());
    const seconds = value.seconds ?? value._seconds;
    const nanoseconds = value.nanoseconds ?? value._nanoseconds ?? 0;
    if (typeof seconds === "number" && Number.isFinite(seconds)
      && typeof nanoseconds === "number" && Number.isInteger(nanoseconds) && nanoseconds >= 0 && nanoseconds < 1000000000) {
      return validDate(seconds * 1000 + nanoseconds / 1000000);
    }
  } catch { /* Invalid or unresolved timestamps do not become a guessed date. */ }
  return null;
}

export function formatFriendshipSince(value, now = Date.now()) {
  const date = getFriendshipDate(value);
  const current = getFriendshipDate(now);
  if (!date || !current || date.getTime() > current.getTime()) return null;
  const local = new Date(date.getTime() + HONG_KONG_OFFSET_MS);
  const calendarDate = `${local.getUTCFullYear()}/${String(local.getUTCMonth() + 1).padStart(2, "0")}/${String(local.getUTCDate()).padStart(2, "0")}`;
  return {
    date: calendarDate,
    days: Math.floor((current.getTime() + HONG_KONG_OFFSET_MS) / DAY_MS) - Math.floor((date.getTime() + HONG_KONG_OFFSET_MS) / DAY_MS),
    dateTime: date.toISOString(),
  };
}
