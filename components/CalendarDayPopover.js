import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatScheduleTime } from '../lib/calendarSchedule';
import { formatCalendarDuration } from '../lib/calendarDurationPresets';
import styles from './CalendarDayPopover.module.css';

// Use the same centered, content-sized dialog on phones and desktop. Scroll
// containment is local to this dialog so a parent calendar's body lock survives.
export default function CalendarDayPopover({ id, date, anchor, calendar, items, onDismiss }) {
  const cardRef = useRef(null);
  const listRef = useRef(null);
  const closeRef = useRef(null);
  const dismissRef = useRef(onDismiss);
  const closing = useRef(false);
  const [position, setPosition] = useState(null);
  dismissRef.current = onDismiss;
  const dismiss = useCallback((restoreFocus = false) => {
    if (closing.current) return;
    closing.current = true;
    dismissRef.current();
    if (restoreFocus && anchor?.isConnected) anchor.focus({ preventScroll: true });
  }, [anchor]);

  useLayoutEffect(() => {
    if (!anchor?.isConnected) { dismiss(); return; }
    const viewport = window.visualViewport;
    const measure = () => {
      if (!anchor.isConnected) { dismiss(); return; }
      const visibleHeight = viewport?.height > 0 ? viewport.height : window.innerHeight;
      const visibleWidth = viewport?.width > 0 ? viewport.width : window.innerWidth;
      setPosition({ card: {
        width: Math.max(0, Math.min(480, visibleWidth - 32)),
        maxHeight: Math.max(0, Math.min(560, visibleHeight * .7, visibleHeight - 32)),
      }, overlay: {
        top: Math.max(0, viewport?.offsetTop || 0), left: Math.max(0, viewport?.offsetLeft || 0),
        width: visibleWidth, height: visibleHeight,
      } });
    };
    measure();
    window.addEventListener('resize', measure);
    viewport?.addEventListener('resize', measure);
    viewport?.addEventListener('scroll', measure);
    // The calendar host keeps drafts mounted when hidden; its body-portal
    // preview must nevertheless disappear immediately with the host.
    const mobileHost = calendar?.closest?.('[data-calendar-mobile-overlay]');
    const hostObserver = mobileHost && window.MutationObserver ? new window.MutationObserver(() => {
      if (mobileHost.hidden || mobileHost.getAttribute('aria-hidden') === 'true') dismiss();
    }) : null;
    hostObserver?.observe(mobileHost, { attributes: true, attributeFilter: ['hidden', 'aria-hidden'] });
    return () => {
      window.removeEventListener('resize', measure);
      viewport?.removeEventListener('resize', measure);
      viewport?.removeEventListener('scroll', measure);
      hostObserver?.disconnect();
    };
  }, [anchor, calendar, dismiss]);

  useLayoutEffect(() => {
    if (position) closeRef.current?.focus({ preventScroll: true });
  }, [!!position]);

  useEffect(() => {
    if (!position) return undefined;
    const focus = event => {
      if (closing.current) return;
      if (!cardRef.current?.contains(event.target)) closeRef.current?.focus({ preventScroll: true });
    };
    const keydown = event => {
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation(); dismiss(true); return;
      }
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const list = listRef.current;
        if (list?.contains(document.activeElement)) {
          const distance = event.key.startsWith('Page') ? list.clientHeight : 40;
          if (event.key === 'Home') list.scrollTop = 0;
          else if (event.key === 'End') list.scrollTop = list.scrollHeight;
          else list.scrollTop += /Up$/.test(event.key) ? -distance : distance;
        }
        return;
      }
      if (event.key === ' ' && document.activeElement === listRef.current) {
        event.preventDefault();
        listRef.current.scrollTop += listRef.current.clientHeight * (event.shiftKey ? -1 : 1);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = [closeRef.current, listRef.current].filter(Boolean);
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (event.shiftKey && (document.activeElement === first || !cardRef.current?.contains(document.activeElement))) {
        event.preventDefault(); last?.focus({ preventScroll: true });
      } else if (!event.shiftKey && (document.activeElement === last || !cardRef.current?.contains(document.activeElement))) {
        event.preventDefault(); first?.focus({ preventScroll: true });
      }
    };
    let touchY = null;
    const canScrollList = (target, delta) => {
      const list = listRef.current;
      if (!list || !list.contains(target?.nodeType ? target : null)) return false;
      return delta > 0 ? list.scrollTop + list.clientHeight < list.scrollHeight - 1 : delta < 0 ? list.scrollTop > 0 : true;
    };
    const touchStart = event => { touchY = event.touches?.length === 1 ? event.touches[0].clientY : null; };
    const touchMove = event => {
      if (event.touches?.length !== 1 || touchY === null) return;
      const nextY = event.touches[0].clientY;
      if (!canScrollList(event.target, touchY - nextY) && event.cancelable) event.preventDefault();
      touchY = nextY;
    };
    const wheel = event => { if (!canScrollList(event.target, event.deltaY) && event.cancelable) event.preventDefault(); };
    document.addEventListener('focusin', focus);
    document.addEventListener('keydown', keydown);
    document.addEventListener('touchstart', touchStart, { passive: true });
    document.addEventListener('touchmove', touchMove, { passive: false });
    document.addEventListener('wheel', wheel, { passive: false });
    return () => {
      document.removeEventListener('focusin', focus);
      document.removeEventListener('keydown', keydown);
      document.removeEventListener('touchstart', touchStart);
      document.removeEventListener('touchmove', touchMove);
      document.removeEventListener('wheel', wheel);
    };
  }, [dismiss, !!position]);

  if (!position) return null;
  const card = <aside id={id} ref={cardRef} className={`${styles.popover} ${styles.sheet}`} style={position.card}
      aria-label={`${date} 排程`} aria-modal="true"
      data-calendar-day-popover data-calendar-skin="white" data-calendar-day-sheet data-calendar-day-dialog role="dialog" tabIndex={-1}>
      <div className={styles.heading}>
        <time dateTime={date}>{date.replaceAll('-', '/')}</time>
        <button ref={closeRef} type="button" aria-label="關閉日期排程" onClick={() => dismiss(true)}>×</button>
      </div>
      <div ref={listRef} className={styles.items} tabIndex={0} aria-label="當日事項" data-calendar-day-items>
        {items.map(item => <div key={item.id} className={`${styles.item} ${item.type === 'leave' ? styles.leave : styles.task}`} data-day-schedule-id={item.id}>
          {item.title !== (item.type === 'leave' ? '休假' : '任務') && <span className={styles.type}>{item.type === 'leave' ? '休假' : '任務'}</span>}
          <strong>{item.title}</strong>
          <span className={styles.time}>{item.allDay ? '全天 · 00:00–24:00' : formatScheduleTime(item)}</span>
          {!item.allDay && <span className={styles.time}>時長 · {formatCalendarDuration(item.durationMinutes)}</span>}
        </div>)}
      </div>
    </aside>;
  return createPortal(<div className={styles.backdrop} style={position.overlay} data-calendar-sheet-backdrop data-disable-drawer-swipe="true"
    onClick={event => { if (event.target === event.currentTarget) dismiss(true); }}>{card}</div>, document.body);
}
