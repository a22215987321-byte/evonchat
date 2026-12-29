import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './CollapsibleThreadHeader.module.css';

const VISIBLE_MS = 10000;

// Each mounted conversation owns its own timer; message updates never reset it.
export default function CollapsibleThreadHeader({ conversationKey, avatar, label, children, onAvatarClick, expandedAvatarLabel, inline = false }) {
  const [expanded, setExpanded] = useState(true);
  const timer = useRef(null);
  const detailsRef = useRef(null);
  const expandedRef = useRef(true);
  const pressedCollapsed = useRef(false);
  const clearTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const scheduleHide = useCallback(() => {
    clearTimer();
    timer.current = setTimeout(() => {
      timer.current = null;
      // Never hide a profile link or group control while it has keyboard focus.
      if (detailsRef.current?.contains(document.activeElement)) return;
      expandedRef.current = false;
      setExpanded(false);
    }, VISIBLE_MS);
  }, [clearTimer]);
  const reveal = useCallback(() => {
    expandedRef.current = true;
    setExpanded(true);
    scheduleHide();
  }, [scheduleHide]);
  useEffect(() => {
    pressedCollapsed.current = false;
    reveal();
    return clearTimer;
  }, [conversationKey, reveal, clearTimer]);

  return <div className={`${inline ? styles.inline : 'cr-chat-header'} ${styles.root}`}
    data-collapsible-header="true" data-expanded={String(expanded)}>
    <button type="button" className={styles.avatar} aria-label={expanded && expandedAvatarLabel ? expandedAvatarLabel : '顯示對話資訊'}
      aria-expanded={expanded} title={label}
      onPointerEnter={event => { if (event.pointerType !== 'touch') reveal(); }}
      onPointerDown={() => { pressedCollapsed.current = !expandedRef.current; }}
      onPointerCancel={() => { pressedCollapsed.current = false; }}
      onFocus={reveal}
      onClick={() => {
        const revealOnly = pressedCollapsed.current || !expandedRef.current;
        pressedCollapsed.current = false;
        reveal();
        if (!revealOnly) onAvatarClick?.();
      }}>{avatar}</button>
    <div ref={detailsRef} className={styles.detailsClip} data-header-details="true"
      aria-hidden={!expanded} inert={expanded ? undefined : ''}
      onFocusCapture={clearTimer}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) scheduleHide(); }}>
      <div className={styles.detailsContent}>{children}</div>
    </div>
  </div>;
}
