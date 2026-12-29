const STORAGE_PREFIX = 'evonchat:calendar-duration-presets:';
const MAX_PRESETS = 12;
const MAX_STORED_CHARACTERS = 1024;
const validUid = uid => typeof uid === 'string' && uid.trim().length > 0 && uid.length <= 128;
const validDuration = minutes => Number.isInteger(minutes) && minutes >= 1 && minutes <= 10080;

function assertUid(uid) {
  if (!validUid(uid)) throw new Error('請先登入再儲存常用時長');
}

function assertDuration(minutes) {
  if (!validDuration(minutes)) throw new Error('時長須為 1–10080 的整數分鐘');
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  return typeof window === 'undefined' ? null : window.localStorage;
}

function readState(uid, storage) {
  try {
    const target = resolveStorage(storage);
    if (!target || typeof target.getItem !== 'function') return { error: 'unavailable' };
    const raw = target.getItem(`${STORAGE_PREFIX}${uid}`);
    if (raw === null) return { target, presets: [] };
    if (typeof raw !== 'string' || raw.length > MAX_STORED_CHARACTERS) return { error: 'corrupt' };
    const values = JSON.parse(raw);
    if (!Array.isArray(values) || values.length > MAX_PRESETS || !values.every(validDuration)
      || new Set(values).size !== values.length) return { error: 'corrupt' };
    return { target, presets: values };
  } catch {
    return { error: 'unavailable' };
  }
}

function readForWrite(uid, storage) {
  const state = readState(uid, storage);
  // Do not overwrite existing data after a failed read, including corrupt data.
  if (state.error) throw new Error('無法讀取常用時長，請稍後再試');
  return state;
}

function persist(uid, presets, storage) {
  try {
    storage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(presets));
  } catch {
    // Browser storage errors may contain implementation details: show only this message.
    throw new Error('無法儲存常用時長，請檢查瀏覽器儲存空間後重試');
  }
  return presets;
}

/** Local to this account and browser. Invalid or unavailable stored data is hidden. */
export function readCalendarDurationPresets(uid, storage) {
  if (!validUid(uid)) return [];
  return readState(uid, storage).presets || [];
}

export function saveCalendarDurationPreset(uid, minutes, storage) {
  assertUid(uid);
  assertDuration(minutes);
  const { target, presets } = readForWrite(uid, storage);
  if (presets.includes(minutes)) return presets;
  if (presets.length >= MAX_PRESETS) throw new Error('最多可儲存 12 個常用時長');
  return persist(uid, [...presets, minutes], target);
}

export function deleteCalendarDurationPreset(uid, minutes, storage) {
  assertUid(uid);
  assertDuration(minutes);
  const { target, presets } = readForWrite(uid, storage);
  if (!presets.includes(minutes)) return presets;
  return persist(uid, presets.filter(value => value !== minutes), target);
}

export function formatCalendarDuration(minutes) {
  if (!validDuration(minutes)) return '';
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} 小時` : '', remainder ? `${remainder} 分鐘` : ''].filter(Boolean).join(' ');
}
