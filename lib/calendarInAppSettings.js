export const CALENDAR_IN_APP_SETTINGS_EVENT = 'calendar-in-app-settings-changed';
const keyFor = uid => `evonchat:calendar-in-app:${uid}`;
const validUid = uid => typeof uid === 'string' && uid.trim().length > 0;

// These preferences are local to this browser and account. They do not request
// OS permission, register a worker, subscribe to push, or contact a server.
export function calendarInAppNotificationsEnabled(uid) {
  if (!validUid(uid)) return false;
  try {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(keyFor(uid)) !== 'disabled';
  } catch { return true; }
}

export function setCalendarInAppNotificationsEnabled(uid, enabled) {
  if (!validUid(uid) || typeof window === 'undefined') return false;
  if (typeof enabled !== 'boolean') throw new TypeError('Reminder preference must be a boolean');
  // Let storage failures reach the UI, rather than claiming the choice was saved.
  window.localStorage.setItem(keyFor(uid), enabled ? 'enabled' : 'disabled');
  window.dispatchEvent(new CustomEvent(CALENDAR_IN_APP_SETTINGS_EVENT, { detail: { uid, enabled } }));
  return enabled;
}
