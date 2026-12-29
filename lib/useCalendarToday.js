import { useEffect, useState } from 'react';
import { dateKey } from './calendarSchedule';

function readToday(now = new Date()) {
  return { date: dateKey(now), weekday: now.getDay() };
}

// Construct the next midnight in the device's local time zone instead of adding
// 24 hours: a local day may be shorter or longer when daylight saving changes.
export function millisecondsUntilLocalMidnight(now = new Date()) {
  return Math.max(1, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}

export default function useCalendarToday() {
  const [today, setToday] = useState(readToday);

  useEffect(() => {
    let timer;
    let active = true;
    const refresh = () => {
      if (!active) return;
      window.clearTimeout(timer);
      const now = new Date();
      const current = readToday(now);
      setToday(previous => previous.date === current.date && previous.weekday === current.weekday ? previous : current);
      timer = window.setTimeout(refresh, millisecondsUntilLocalMidnight(now));
    };
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') refresh();
    };

    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return today;
}
