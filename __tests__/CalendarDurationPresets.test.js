import {
  readCalendarDurationPresets,
  saveCalendarDurationPreset,
  deleteCalendarDurationPreset,
  formatCalendarDuration,
} from '../lib/calendarDurationPresets';

const key = uid => `evonchat:calendar-duration-presets:${uid}`;
let records, storage, windowDescriptor, fetchDescriptor, network;

beforeEach(() => {
  records = new Map();
  storage = {
    getItem: jest.fn(name => records.get(name) ?? null),
    setItem: jest.fn((name, value) => records.set(name, String(value))),
  };
  windowDescriptor = Object.getOwnPropertyDescriptor(global, 'window');
  fetchDescriptor = Object.getOwnPropertyDescriptor(global, 'fetch');
  network = jest.fn(() => { throw new Error('Network is not allowed'); });
  Object.defineProperty(global, 'window', { configurable: true, writable: true, value: { localStorage: storage } });
  Object.defineProperty(global, 'fetch', { configurable: true, writable: true, value: network });
});

afterEach(() => {
  expect(network).not.toHaveBeenCalled();
  jest.restoreAllMocks();
  if (windowDescriptor) Object.defineProperty(global, 'window', windowDescriptor); else delete global.window;
  if (fetchDescriptor) Object.defineProperty(global, 'fetch', fetchDescriptor); else delete global.fetch;
});

test('missing data returns an empty list without writing', () => {
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(storage.getItem).toHaveBeenCalledWith(key('owner-a'));
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('stores only integer durations in insertion order and restores them on a new read', () => {
  expect(saveCalendarDurationPreset('owner-a', 45)).toEqual([45]);
  expect(saveCalendarDurationPreset('owner-a', 90)).toEqual([45, 90]);
  expect(saveCalendarDurationPreset('owner-a', 1)).toEqual([45, 90, 1]);
  expect(saveCalendarDurationPreset('owner-a', 10080)).toEqual([45, 90, 1, 10080]);
  expect(records.get(key('owner-a'))).toBe('[45,90,1,10080]');
  expect(readCalendarDurationPresets('owner-a')).toEqual([45, 90, 1, 10080]);
  const detached = readCalendarDurationPresets('owner-a');
  detached.push(10);
  expect(readCalendarDurationPresets('owner-a')).toEqual([45, 90, 1, 10080]);
});

test('duplicate saves return existing values without writing, even when storage is full', () => {
  saveCalendarDurationPreset('owner-a', 45);
  storage.setItem.mockClear();
  storage.setItem.mockImplementation(() => { throw new Error('QuotaExceededError private details'); });
  expect(saveCalendarDurationPreset('owner-a', 45)).toEqual([45]);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('allows twelve durations, rejects a thirteenth, and still allows a duplicate', () => {
  for (let minutes = 1; minutes <= 12; minutes += 1) saveCalendarDurationPreset('owner-a', minutes);
  const before = records.get(key('owner-a'));
  storage.setItem.mockClear();
  expect(() => saveCalendarDurationPreset('owner-a', 13)).toThrow('最多可儲存 12 個常用時長');
  expect(saveCalendarDurationPreset('owner-a', 12)).toEqual(Array.from({ length: 12 }, (_, index) => index + 1));
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(records.get(key('owner-a'))).toBe(before);
});

test('deletes only the requested duration and permits adding after a deletion', () => {
  saveCalendarDurationPreset('owner-a', 45);
  saveCalendarDurationPreset('owner-a', 90);
  expect(deleteCalendarDurationPreset('owner-a', 45)).toEqual([90]);
  expect(records.get(key('owner-a'))).toBe('[90]');
  expect(saveCalendarDurationPreset('owner-a', 45)).toEqual([90, 45]);
  deleteCalendarDurationPreset('owner-a', 90);
  expect(deleteCalendarDurationPreset('owner-a', 45)).toEqual([]);
  expect(records.get(key('owner-a'))).toBe('[]');
});

test('deleting a missing duration or an empty list is a no-op', () => {
  expect(deleteCalendarDurationPreset('owner-a', 45)).toEqual([]);
  saveCalendarDurationPreset('owner-a', 90);
  storage.setItem.mockClear();
  expect(deleteCalendarDurationPreset('owner-a', 45)).toEqual([90]);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('accounts are isolated across reads, writes, deletes and account switching', () => {
  saveCalendarDurationPreset('owner-a', 45);
  saveCalendarDurationPreset('owner-b', 90);
  expect(readCalendarDurationPresets('owner-a')).toEqual([45]);
  expect(readCalendarDurationPresets('owner-b')).toEqual([90]);
  expect(readCalendarDurationPresets('owner-c')).toEqual([]);
  deleteCalendarDurationPreset('owner-b', 90);
  expect(readCalendarDurationPresets('owner-a')).toEqual([45]);
  expect(readCalendarDurationPresets('owner-b')).toEqual([]);
  expect([...records.keys()]).toEqual([key('owner-a'), key('owner-b')]);
});

test.each([undefined, null, '', '   ', 123, {}, 'a'.repeat(129)])('invalid UID %p never accesses storage', uid => {
  expect(readCalendarDurationPresets(uid)).toEqual([]);
  expect(() => saveCalendarDurationPreset(uid, 45)).toThrow('請先登入再儲存常用時長');
  expect(() => deleteCalendarDurationPreset(uid, 45)).toThrow('請先登入再儲存常用時長');
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test.each([undefined, null, 0, -1, 10081, 1.5, NaN, Infinity, '45', true, {}, [45], { durationMinutes: 45, title: 'not allowed' }])(
  'invalid duration %p is rejected before storage access', minutes => {
    expect(() => saveCalendarDurationPreset('owner-a', minutes)).toThrow('時長須為 1–10080 的整數分鐘');
    expect(() => deleteCalendarDurationPreset('owner-a', minutes)).toThrow('時長須為 1–10080 的整數分鐘');
    expect(formatCalendarDuration(minutes)).toBe('');
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  },
);

test.each([
  '', '{broken', 'null', '{}', '"45"', '45', '[null]', '["45"]', '[0]', '[10081]', '[45.5]', '[45,45]',
  '[{"durationMinutes":45,"time":"09:30"}]', JSON.stringify(Array.from({ length: 13 }, (_, index) => index + 1)),
])('corrupt storage %p reads safely and is not overwritten by a mutation', raw => {
  records.set(key('owner-a'), raw);
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(() => saveCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長，請稍後再試');
  expect(() => deleteCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長，請稍後再試');
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(records.get(key('owner-a'))).toBe(raw);
});

test('rejects oversized payloads before JSON parsing', () => {
  records.set(key('owner-a'), `${' '.repeat(1025)}[45]`);
  const parse = jest.spyOn(JSON, 'parse');
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(parse).not.toHaveBeenCalled();
  expect(() => saveCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長');
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('rejects a non-string storage value without coercing it', () => {
  const value = { toString: jest.fn(() => '[45]') };
  storage.getItem.mockReturnValue(value);
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(value.toString).not.toHaveBeenCalled();
});

test('failed reads do not become apparently successful writes or deletions', () => {
  storage.getItem.mockImplementation(() => { throw new Error('Sensitive browser error details'); });
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(() => saveCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長，請稍後再試');
  expect(() => deleteCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長，請稍後再試');
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('write and delete failures preserve saved values and expose only safe errors', () => {
  saveCalendarDurationPreset('owner-a', 45);
  storage.setItem.mockImplementation(() => { throw new Error('Sensitive browser error details'); });
  for (const action of [() => saveCalendarDurationPreset('owner-a', 90), () => deleteCalendarDurationPreset('owner-a', 45)]) {
    expect(action).toThrow('無法儲存常用時長，請檢查瀏覽器儲存空間後重試');
    try { action(); } catch (error) { expect(error.message).not.toContain('Sensitive'); }
  }
  expect(readCalendarDurationPresets('owner-a')).toEqual([45]);
});

test('storage getter denial and SSR remain safe without a window object', () => {
  Object.defineProperty(global.window, 'localStorage', { get() { throw new Error('Denied'); } });
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(() => saveCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長');
  delete global.window;
  expect(readCalendarDurationPresets('owner-a')).toEqual([]);
  expect(() => saveCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長');
  expect(() => deleteCalendarDurationPreset('owner-a', 45)).toThrow('無法讀取常用時長');
});

test('explicit storage injection works without window and never touches default storage', () => {
  const isolated = new Map();
  const injected = { getItem: name => isolated.get(name) ?? null, setItem: (name, value) => isolated.set(name, value) };
  expect(saveCalendarDurationPreset('owner-a', 45, injected)).toEqual([45]);
  delete global.window;
  expect(readCalendarDurationPresets('owner-a', injected)).toEqual([45]);
  expect(deleteCalendarDurationPreset('owner-a', 45, injected)).toEqual([]);
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test.each([null, {}, { getItem: 42 }])('unavailable injected storage %p does not fall back silently', injected => {
  expect(readCalendarDurationPresets('owner-a', injected)).toEqual([]);
  expect(() => saveCalendarDurationPreset('owner-a', 45, injected)).toThrow('無法讀取常用時長');
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('read-only storage can read but cannot falsely report a successful save', () => {
  const injected = { getItem: () => '[45]' };
  expect(readCalendarDurationPresets('owner-a', injected)).toEqual([45]);
  expect(saveCalendarDurationPreset('owner-a', 45, injected)).toEqual([45]);
  expect(() => saveCalendarDurationPreset('owner-a', 90, injected)).toThrow('無法儲存常用時長');
  expect(() => deleteCalendarDurationPreset('owner-a', 45, injected)).toThrow('無法儲存常用時長');
});

test.each([[1, '1 分鐘'], [45, '45 分鐘'], [59, '59 分鐘'], [60, '1 小時'], [90, '1 小時 30 分鐘'],
  [120, '2 小時'], [1440, '24 小時'], [10080, '168 小時']])('formats %i minutes as %s', (minutes, label) => {
  expect(formatCalendarDuration(minutes)).toBe(label);
});
