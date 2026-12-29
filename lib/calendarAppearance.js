// Appearance is a device preference, independent of calendar records.
export const CALENDAR_SKINS = [
  { id: 'paper', name: '松影手帳', label: '松影' },
  { id: 'blueprint', name: '霧藍序列', label: '霧藍' },
  { id: 'rose', name: '玫瑰月刊', label: '玫瑰' },
];
export const DEFAULT_CALENDAR_SKIN = 'paper';
export const CALENDAR_APPEARANCE_CHANGED = 'evonchat:calendar-appearance-changed';
export const isCalendarSkin = value => CALENDAR_SKINS.some(skin => skin.id === value);
export const calendarAppearanceKey = uid => typeof uid === 'string' && uid.trim() ? `evonchat:calendar-appearance:${uid}` : null;

export function readCalendarAppearance(uid) {
  try {
    const key = calendarAppearanceKey(uid);
    const value = key && typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    return isCalendarSkin(value) ? value : DEFAULT_CALENDAR_SKIN;
  } catch { return DEFAULT_CALENDAR_SKIN; }
}

export function saveCalendarAppearance(uid, skin) {
  const key = calendarAppearanceKey(uid);
  if (!key || !isCalendarSkin(skin) || typeof window === 'undefined') return false;
  try { window.localStorage.setItem(key, skin); return true; }
  catch { return false; }
}
