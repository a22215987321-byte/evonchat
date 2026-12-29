import { useEffect, useMemo, useState } from 'react';
import { validateSchedule } from './calendarSchedule';
import { millisecondsUntilLocalMidnight } from './useCalendarToday';

const EMPTY_ITEMS = [];
const MAX_TIMEOUT_MS = 0x7fffffff;

// Read-only visibility clock. Ended records remain in the repository; one timer
// wakes at the next valid end or local midnight instead of polling each second.
export default function useCalendarClock(scheduleItems = EMPTY_ITEMS, enabled = true) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const endTimes = useMemo(() => enabled ? [...new Set((Array.isArray(scheduleItems) ? scheduleItems : EMPTY_ITEMS)
    .filter(validateSchedule).map(item => item.endsAtMs))].sort((a, b) => a - b) : EMPTY_ITEMS, [scheduleItems, enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    let active = true;
    const refresh = () => {
      if (!active) return;
      window.clearTimeout(timer);
      const current = Date.now();
      setNowMs(current);
      const midnight = current + millisecondsUntilLocalMidnight(new Date(current));
      const nextEnd = endTimes.find(end => end > current);
      const next = nextEnd === undefined ? midnight : Math.min(midnight, nextEnd);
      timer = window.setTimeout(refresh, Math.max(1, Math.min(MAX_TIMEOUT_MS, next - current)));
    };
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') refresh();
    };

    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', onVisible);
    document.addEventListener('resume', refresh);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      document.removeEventListener('resume', refresh);
    };
  }, [endTimes, enabled]);

  return nowMs;
}
