import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { X } from 'lucide-react';
import { auth } from '../lib/firebase';
import { subscribeCalendar } from '../lib/calendarRepository';
import { formatScheduleTime, getInAppReminderCandidates } from '../lib/calendarSchedule';
import { calendarInAppNotificationsEnabled, CALENDAR_IN_APP_SETTINGS_EVENT } from '../lib/calendarInAppSettings';
import styles from './CalendarReminderHost.module.css';

export function CalendarReminderCard({ item, onDismiss }) {
  useEffect(() => { const timer = setTimeout(() => onDismiss(item.key), 12000); return () => clearTimeout(timer); }, [item.key, onDismiss]);
  return <div className={styles.card}><strong>{item.title}</strong><time>{item.timeText}</time><button className={styles.close} onClick={() => onDismiss(item.key)} aria-label="關閉排程通知"><X size={20} /></button></div>;
}
export function CalendarReminderCards({ items, onDismiss }) {
  const loginItems = items.filter(item => item.placement === 'login');
  const liveItems = items.filter(item => item.placement !== 'login');
  return <aside className={styles.host} aria-label="排程通知" aria-live="polite">
    {loginItems.length > 0 && <div className={`${styles.group} ${styles.loginGroup}`} data-calendar-reminder-placement="login">
      {loginItems.map(item => <CalendarReminderCard key={item.key} item={item} onDismiss={onDismiss} />)}
    </div>}
    {liveItems.length > 0 && <div className={`${styles.group} ${styles.liveGroup}`} data-calendar-reminder-placement="live">
      {liveItems.map(item => <CalendarReminderCard key={item.key} item={item} onDismiss={onDismiss} />)}
    </div>}
  </aside>;
}
export default function CalendarReminderHost() {
  const [items, setItems] = useState([]);
  const activeKeys = useRef(new Set());
  const dismiss = useCallback(key => { activeKeys.current.delete(key); setItems(current => current.filter(item => item.key !== key)); }, []);
  useEffect(() => {
    let generation = 0, uid = null, loginAtMs = 0, records = [], stopCalendar = () => {}, disposed = false;
    const memory = new Set();
    async function deliver(item) {
      const session = generation;
      const currentUid = uid;
      if (!currentUid || item.uid !== currentUid || document.visibilityState === 'hidden' || !calendarInAppNotificationsEnabled(currentUid)) return;
      const action = async () => {
        if (disposed || generation !== session || uid !== currentUid || document.visibilityState === 'hidden' || !calendarInAppNotificationsEnabled(currentUid)) return;
        const storageKey = `evonchat:calendar-seen:${currentUid}`;
        let seen = [];
        try { const value = JSON.parse(localStorage.getItem(storageKey) || '[]'); if (Array.isArray(value)) seen = value; } catch {}
        if (seen.includes(item.key) || memory.has(item.key)) return;
        if (activeKeys.current.size >= 3) return;
        memory.add(item.key);
        activeKeys.current.add(item.key);
        setItems(current => [...current.filter(old => old.key !== item.key), item]);
        try { localStorage.setItem(storageKey, JSON.stringify([...seen, item.key].slice(-200))); } catch {}
      };
      // Some privacy modes deny Web Locks. Fall back to the same guarded,
      // storage-deduplicated in-page action, never to an OS notification.
      if (navigator.locks?.request) {
        try { await navigator.locks.request(`calendar-reminder:${currentUid}`, action); }
        catch { await action(); }
      } else await action();
    }
    function tick() {
      if (!uid || document.visibilityState === 'hidden' || !calendarInAppNotificationsEnabled(uid)) return;
      for (const event of records) {
        if (event.userId !== uid) continue;
        // Use the login instant, not the first snapshot, as the batch boundary:
        // Firestore may emit an empty cache snapshot before the user's records.
        for (const reminder of getInAppReminderCandidates(event)) void deliver({ ...reminder, uid, eventId: event.id, title: event.title,
          timeText: `${event.date.slice(5)} ${formatScheduleTime(event)}`, placement: reminder.dueAtMs <= loginAtMs ? 'login' : 'live' });
      }
    }
    const stopAuth = onAuthStateChanged(auth, user => {
      generation++; stopCalendar(); stopCalendar = () => {}; records = []; memory.clear(); activeKeys.current.clear(); setItems([]);
      uid = user && !user.isAnonymous ? user.uid : null;
      loginAtMs = Date.now();
      const session = generation;
      if (uid) stopCalendar = subscribeCalendar(uid, values => { if (session === generation && !disposed) { records = values; tick(); } }, () => { if (session === generation) records = []; });
    });
    const settingsChanged = () => {
      if (!calendarInAppNotificationsEnabled(uid)) { activeKeys.current.clear(); setItems([]); }
      else tick();
    };
    window.addEventListener(CALENDAR_IN_APP_SETTINGS_EVENT, settingsChanged);
    window.addEventListener('storage', settingsChanged);
    const timer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => { disposed = true; generation++; stopAuth(); stopCalendar(); activeKeys.current.clear(); clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener(CALENDAR_IN_APP_SETTINGS_EVENT, settingsChanged); window.removeEventListener('storage', settingsChanged); };
  }, []);
  return <CalendarReminderCards items={items} onDismiss={dismiss} />;
}
