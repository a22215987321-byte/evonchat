import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { CALENDAR_IN_APP_SETTINGS_EVENT, calendarInAppNotificationsEnabled, setCalendarInAppNotificationsEnabled } from '../lib/calendarInAppSettings';

export default function ScheduleNotificationSettings({ uid, preview = false }) {
  const [enabled, setEnabled] = useState(!!uid);
  const [error, setError] = useState('');
  useEffect(() => {
    setError('');
    if (preview) { setEnabled(!!uid); return; }
    const refresh = event => {
      if (event?.type === CALENDAR_IN_APP_SETTINGS_EVENT && event.detail?.uid && event.detail.uid !== uid) return;
      if (event?.type === 'storage' && event.key && event.key !== `evonchat:calendar-in-app:${uid}`) return;
      setEnabled(calendarInAppNotificationsEnabled(uid));
    };
    refresh();
    window.addEventListener(CALENDAR_IN_APP_SETTINGS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(CALENDAR_IN_APP_SETTINGS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [uid, preview]);
  function toggle() {
    if (!uid) return;
    setError('');
    if (preview) { setEnabled(current => !current); return; }
    try {
      const next = !calendarInAppNotificationsEnabled(uid);
      setCalendarInAppNotificationsEnabled(uid, next);
      setEnabled(next);
    } catch { setError('無法儲存提醒設定，請重試'); }
  }
  return <div style={{ minWidth: 0 }}>
    <button type="button" onClick={toggle} disabled={!uid} aria-pressed={enabled} aria-label={enabled ? '關閉站內提醒' : '啟用站內提醒'} title={enabled ? '關閉站內提醒' : '啟用站內提醒'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, padding: 0, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--panel)', color: enabled ? 'var(--accent)' : 'var(--text-muted)', cursor: uid ? 'pointer' : 'not-allowed' }}>{enabled ? <Bell size={17} /> : <BellOff size={17} />}</button>
    {error && <span role="status" style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4, maxWidth: 220, marginTop: 4 }}>{error}</span>}
  </div>;
}
