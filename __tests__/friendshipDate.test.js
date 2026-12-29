import { getFriendshipDate, formatFriendshipSince } from "../lib/friendshipDate";

const start = new Date("2026-11-01T16:00:00.000Z");
const now = new Date("2026-11-02T15:59:00.000Z");

test.each([
  start,
  start.getTime(),
  start.toISOString(),
  "2026-11-02",
  { toDate: () => start },
  { toMillis: () => start.getTime() },
  { seconds: start.getTime() / 1000, nanoseconds: 0 },
  { _seconds: start.getTime() / 1000, _nanoseconds: 0 },
])("parses a supported stored date %# without mutating its value", value => {
  expect(getFriendshipDate(value).toISOString()).toBe(start.toISOString());
  expect(formatFriendshipSince(value, now)).toEqual({ date: "2026/11/02", days: 0, dateTime: start.toISOString() });
});

test.each([undefined, null, "", false, {}, { seconds: "1234" }, { seconds: 123, nanoseconds: -1 },
  { seconds: 123, nanoseconds: 1000000000 }, { toDate: () => { throw new Error("pending"); } },
  NaN, Infinity, new Date(NaN), "2026-02-30", "2026-02-30T00:00:00Z", "2026-13-01", "not a date"])("rejects invalid or unresolved dates %#", value => {
  expect(getFriendshipDate(value)).toBeNull();
  expect(formatFriendshipSince(value, now)).toBeNull();
});

test("the elapsed count advances at Hong Kong midnight rather than a rolling 24 hours", () => {
  const late = "2026-11-02T15:59:00.000Z";
  expect(formatFriendshipSince(late, "2026-11-02T16:00:00.000Z")).toEqual({ date: "2026/11/02", days: 1, dateTime: late });
});

test("future dates do not display a fabricated duration", () => {
  expect(formatFriendshipSince("2026-11-03", now)).toBeNull();
});

test("leap dates are checked before formatting", () => {
  expect(formatFriendshipSince("2024-02-29", now).date).toBe("2024/02/29");
  expect(formatFriendshipSince("2025-02-29", now)).toBeNull();
});
