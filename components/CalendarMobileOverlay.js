import { createContext, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./CalendarMobileOverlay.module.css";

// Children can save a pending leave selection before any overlay dismissal.
// The context value is a stable ref, so registering a new guard never restarts
// the viewport/body-lock effects or loses an in-progress gesture.
export const CalendarCloseContext = createContext(null);

// Keep the mobile calendar outside ChatRoom's filtered/transformed shell. A
// fixed descendant of that shell is not reliably fixed to the iOS viewport.
export default function CalendarMobileOverlay({ open, onClose, children, unifiedHeader = false }) {
  const overlayRef = useRef(null);
  const sheetRef = useRef(null);
  const contentRef = useRef(null);
  const dragHandleRef = useRef(null);
  const closeButtonRef = useRef(null);
  const closeRef = useRef(onClose);
  const beforeCloseRef = useRef(null);
  const openRef = useRef(open);
  const closeEpochRef = useRef(0);
  const closeRequestRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  closeRef.current = onClose;
  openRef.current = open;

  const requestClose = useCallback(onBlocked => {
    if (!openRef.current || closeRequestRef.current) {
      if (typeof onBlocked === 'function') onBlocked();
      return false;
    }
    const request = { epoch: closeEpochRef.current };
    closeRequestRef.current = request;
    const finish = accepted => {
      if (!openRef.current || closeEpochRef.current !== request.epoch || closeRequestRef.current !== request) return false;
      closeRequestRef.current = null;
      if (accepted) { closeRef.current(); return true; }
      if (typeof onBlocked === 'function') onBlocked();
      return false;
    };
    const guard = beforeCloseRef.current;
    // Preserve synchronous dismissal for calendars with no pending-save guard.
    if (typeof guard !== 'function') return finish(true);
    let result;
    try {
      result = guard();
      if (result && typeof result.then === 'function') {
        return Promise.resolve(result).then(accepted => finish(accepted === true), () => finish(false));
      }
    } catch { return finish(false); }
    return finish(result === true);
  }, []);

  useEffect(() => {
    closeEpochRef.current += 1;
    closeRequestRef.current = null;
    return () => {
      closeEpochRef.current += 1;
      closeRequestRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    setExpanded(false);
    const body = document.body;
    const html = document.documentElement;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const previousFocus = document.activeElement;
    const properties = [
      [body, "position", "fixed"], [body, "top", `${-scrollY}px`],
      [body, "left", `${-scrollX}px`], [body, "width", "100%"],
      [body, "overflow", "hidden"], [body, "overscroll-behavior", "none"],
      [html, "overflow", "hidden"], [html, "overscroll-behavior", "none"],
    ];
    const previous = properties.map(([element, property]) => [
      element, property, element.style.getPropertyValue(property), element.style.getPropertyPriority(property),
    ]);
    properties.forEach(([element, property, value]) => element.style.setProperty(property, value));

    const updateViewport = () => {
      const viewport = window.visualViewport;
      if (!overlayRef.current) return;
      const height = viewport?.height || window.innerHeight;
      overlayRef.current.style.setProperty("--calendar-viewport-height", `${height}px`);
      overlayRef.current.style.setProperty("--calendar-viewport-top", `${viewport?.offsetTop || 0}px`);
      overlayRef.current.style.setProperty("--calendar-viewport-left", `${viewport?.offsetLeft || 0}px`);
      overlayRef.current.style.setProperty("--calendar-viewport-width", `${viewport?.width || window.innerWidth}px`);
    };
    const onKeyDown = event => {
      // A date sheet owns Escape while it is open. Closing it must not also
      // dismiss the full calendar underneath it in the same event dispatch.
      if (event.defaultPrevented || document.querySelector("[data-calendar-day-sheet], [data-calendar-month-menu]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
      } else if (event.key === "Tab") {
        const controls = [...(overlayRef.current?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || [])]
          .filter(element => !element.closest('[hidden], [inert], [aria-hidden="true"]'));
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (!first) return;
        if (!overlayRef.current.contains(document.activeElement) || (!event.shiftKey && document.activeElement === last) || (event.shiftKey && document.activeElement === first)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus({ preventScroll: true });
        }
      }
    };
    updateViewport();
    (closeButtonRef.current || dragHandleRef.current)?.focus({ preventScroll: true });
    window.addEventListener("resize", updateViewport);
    window.visualViewport?.addEventListener("resize", updateViewport);
    window.visualViewport?.addEventListener("scroll", updateViewport);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("resize", updateViewport);
      window.visualViewport?.removeEventListener("resize", updateViewport);
      window.visualViewport?.removeEventListener("scroll", updateViewport);
      document.removeEventListener("keydown", onKeyDown);
      previous.forEach(([element, property, value, priority]) => {
        if (value) element.style.setProperty(property, value, priority);
        else element.style.removeProperty(property);
      });
      if (window.scrollX !== scrollX || window.scrollY !== scrollY) window.scrollTo(scrollX, scrollY);
      const focusStillOwned = document.activeElement === document.body || overlayRef.current?.contains(document.activeElement);
      if (focusStillOwned && previousFocus?.isConnected) {
        // The opening drawer has closed underneath this full-screen dialog.
        // Return to its visible trigger rather than focusing an offscreen item.
        const returnTarget = previousFocus.closest?.('.cr-sidebar')
          ? document.querySelector('.cr-main [aria-label="顯示左側功能頁"]') || previousFocus
          : previousFocus;
        returnTarget.focus?.({ preventScroll: true });
      }
    };
  }, [open, requestClose]);

  useEffect(() => {
    if (!open) return undefined;
    const overlay = overlayRef.current;
    const sheet = sheetRef.current;
    let gesture = null;
    let suppressClickUntil = 0;
    let closing = false;
    let closeNotified = false;
    let closeTimer = null;
    const interactive = 'button, a, input, textarea, select, [contenteditable="true"], [role="button"], [role="option"], [role="listbox"]';
    const excluded = '[data-calendar-day-sheet], [data-calendar-sheet-gesture-ignore], [data-calendar-month-picker], [role="menu"], [role="dialog"]';
    const clearMotion = () => {
      sheet.removeAttribute('data-sheet-dragging');
      sheet.removeAttribute('data-sheet-closing');
      sheet.style.removeProperty('--calendar-drag-y');
      sheet.style.removeProperty('--calendar-drag-height');
      overlay.style.removeProperty('--calendar-backdrop-opacity');
    };
    const releaseCapture = finished => {
      if (finished?.source === 'pointer' && overlay.hasPointerCapture?.(finished.id)) overlay.releasePointerCapture(finished.id);
    };
    const cancelGesture = () => {
      const finished = gesture;
      gesture = null;
      if (finished?.claimed) suppressClickUntil = Date.now() + 350;
      releaseCapture(finished);
      if (!closing) clearMotion();
    };
    const visibleHeight = (active, dy) => Math.max(0, Math.min(active.viewportHeight, active.startVisible - dy));
    const paintMotion = (active, dy) => {
      const visible = visibleHeight(active, dy);
      const height = Math.max(active.baseHeight, visible);
      sheet.setAttribute('data-sheet-dragging', 'true');
      sheet.style.setProperty('--calendar-drag-height', `${height}px`);
      sheet.style.setProperty('--calendar-drag-y', `${height - visible}px`);
      overlay.style.setProperty('--calendar-backdrop-opacity', String(Math.min(1, visible / active.baseHeight)));
    };
    const finishClose = () => {
      if (closeNotified) return;
      closeNotified = true;
      window.clearTimeout(closeTimer);
      requestClose(() => {
        // The save can fail after a swipe has already moved the sheet out.
        // Restore a usable panel, including its gesture locks, for retry.
        closing = false;
        closeNotified = false;
        closeTimer = null;
        clearMotion();
      });
    };
    const animateClose = active => {
      closing = true;
      sheet.removeAttribute('data-sheet-dragging');
      sheet.setAttribute('data-sheet-closing', 'true');
      sheet.style.setProperty('--calendar-drag-height', `${active.baseHeight}px`);
      sheet.style.setProperty('--calendar-drag-y', `${active.baseHeight}px`);
      overlay.style.setProperty('--calendar-backdrop-opacity', '0');
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) finishClose();
      else closeTimer = window.setTimeout(finishClose, 240);
    };
    const start = (target, x, y, id, source) => {
      if (closing || closeRequestRef.current) return;
      // Take the visible geometry before interrupting a snap-back transition.
      // This keeps a second drag attached to the sheet's current position.
      const rect = sheet.getBoundingClientRect();
      cancelGesture();
      if (document.querySelector('[data-calendar-day-sheet], [data-calendar-month-menu]') || !sheetRef.current?.contains(target)) return;
      // Date cells can initiate vertical touch drags, but a short tap still
      // selects the date. Forms, menus and independently scrolling lists stay native.
      if (target.closest(excluded)?.closest('[data-calendar-mobile-sheet]')) return;
      const ownHandle = target.closest('[data-calendar-mobile-drag-handle]');
      const dateCell = target.closest('[data-calendar-date]');
      if (!ownHandle && !dateCell && target.closest(interactive)) return;
      const handle = !!target.closest('[data-calendar-sheet-handle], [data-calendar-mobile-header]');
      if (!handle && contentRef.current?.scrollTop > 1) return;
      if (!handle) {
        for (let node = target; node && node !== contentRef.current; node = node.parentElement) {
          const overflow = window.getComputedStyle(node).overflowY;
          if (/(auto|scroll)/.test(overflow)) return;
        }
      }
      const viewportHeight = window.visualViewport?.height || window.innerHeight;
      const wasExpanded = expandedRef.current;
      const baseHeight = viewportHeight * (wasExpanded ? 1 : .8);
      const startVisible = rect.height > 0
        ? Math.max(0, Math.min(viewportHeight, viewportHeight - (rect.top - (window.visualViewport?.offsetTop || 0))))
        : baseHeight;
      gesture = { x, y, lastY: y, id, source, handle, horizontal: false, claimed: false, wasExpanded, viewportHeight, baseHeight, startVisible };
      // Catch a settling sheet immediately under the finger. Waiting for the
      // drag threshold would let it keep moving, then jump back on the first move.
      paintMotion(gesture, 0);
    };
    const move = (x, y, event) => {
      if (!gesture) return;
      const dx = x - gesture.x;
      const dy = y - gesture.y;
      gesture.lastY = y;
      if (!gesture.claimed) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) gesture.horizontal = true;
        if (gesture.horizontal || Math.abs(dy) < 2 || Math.abs(dy) < Math.abs(dx) * 1.35) return;
        const canExpand = dy < 0 && !gesture.wasExpanded;
        const canClose = dy > 0 && (gesture.handle || contentRef.current?.scrollTop <= 1);
        if (!canExpand && !canClose) return;
        if (event.cancelable) event.preventDefault();
        if (Math.abs(dy) < 6) return;
        gesture.claimed = true;
        // Capture only an actual drag: capturing a plain click at the overlay
        // would retarget mouse/pen clicks away from the handle button.
        if (gesture.source === 'pointer') overlay.setPointerCapture?.(gesture.id);
      }
      if (event.cancelable) event.preventDefault();
      paintMotion(gesture, dy);
    };
    const end = event => {
      if (!gesture) return;
      const finished = gesture;
      gesture = null;
      releaseCapture(finished);
      if (!finished.claimed || finished.horizontal) { clearMotion(); return; }
      // Suppress the synthetic click after a swipe, not the next real tap.
      suppressClickUntil = Date.now() + 350;
      if (event.cancelable) event.preventDefault();
      const visible = visibleHeight(finished, finished.lastY - finished.y);
      const downward = finished.baseHeight - visible;
      const closeThreshold = finished.baseHeight * (finished.wasExpanded ? .5 : .3);
      if (downward > closeThreshold) animateClose(finished);
      else {
        // No speed shortcut: the release position determines the outcome.
        if (!finished.wasExpanded && visible - finished.baseHeight >= (finished.viewportHeight - finished.baseHeight) / 2) setExpanded(true);
        clearMotion();
      }
    };
    const onTouchStart = event => {
      suppressClickUntil = 0;
      if (event.touches.length !== 1) { cancelGesture(); return; }
      const touch = event.touches[0];
      start(event.target, touch.clientX, touch.clientY, touch.identifier, 'touch');
    };
    const onTouchMove = event => {
      if (event.touches.length !== 1) { cancelGesture(); return; }
      const touch = [...event.touches].find(item => item.identifier === gesture?.id);
      if (touch) move(touch.clientX, touch.clientY, event);
    };
    const onTouchEnd = event => {
      if (gesture?.source !== 'touch') return;
      const touch = [...event.changedTouches].find(item => item.identifier === gesture.id);
      if (!touch) return;
      gesture.lastY = touch.clientY;
      end(event);
    };
    // Touch has one native, non-passive path for iOS. Pointer events only
    // handle a mouse/pen on the header, so touch is never processed twice.
    const onPointerDown = event => {
      suppressClickUntil = 0;
      if (event.pointerType === 'touch' || event.button !== 0 || !event.target.closest('[data-calendar-sheet-handle], [data-calendar-mobile-header]')) return;
      start(event.target, event.clientX, event.clientY, event.pointerId, 'pointer');
    };
    const onPointerMove = event => {
      if (gesture?.source === 'pointer' && gesture.id === event.pointerId) move(event.clientX, event.clientY, event);
    };
    const onPointerUp = event => {
      if (gesture?.source !== 'pointer' || gesture.id !== event.pointerId) return;
      gesture.lastY = event.clientY;
      end(event);
    };
    const onTransitionEnd = event => {
      if (closing && event.target === sheet && event.propertyName === 'transform') finishClose();
    };
    const onLostPointerCapture = event => {
      if (gesture?.source === 'pointer' && gesture.id === event.pointerId) cancelGesture();
    };
    const onVisibility = () => { if (document.hidden) cancelGesture(); };
    const onClick = event => {
      if (Date.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const listeners = [
      ['touchstart', onTouchStart, { passive: true }], ['touchmove', onTouchMove, { passive: false }],
      ['touchend', onTouchEnd, { passive: false }], ['touchcancel', cancelGesture],
      ['pointerdown', onPointerDown], ['pointermove', onPointerMove], ['pointerup', onPointerUp], ['pointercancel', cancelGesture], ['lostpointercapture', onLostPointerCapture],
      ['click', onClick, true],
    ];
    clearMotion();
    listeners.forEach(([name, handler, options]) => overlay.addEventListener(name, handler, options));
    sheet.addEventListener('transitionend', onTransitionEnd);
    window.addEventListener('resize', cancelGesture);
    window.addEventListener('blur', cancelGesture);
    window.visualViewport?.addEventListener('resize', cancelGesture);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(closeTimer);
      listeners.forEach(([name, handler, options]) => overlay.removeEventListener(name, handler, options));
      sheet.removeEventListener('transitionend', onTransitionEnd);
      window.removeEventListener('resize', cancelGesture);
      window.removeEventListener('blur', cancelGesture);
      window.visualViewport?.removeEventListener('resize', cancelGesture);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseCapture(gesture);
      gesture = null;
      clearMotion();
    };
  }, [open, requestClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <section ref={overlayRef} className={`${styles.overlay}${open ? " cr-cal-open" : ""}`}
      data-calendar-mobile-overlay data-disable-drawer-swipe="true"
      role="dialog" aria-modal={open ? "true" : undefined} aria-label="排程"
      aria-hidden={open ? undefined : "true"} inert={open ? undefined : ""}
      hidden={!open}>
      <div className={styles.backdrop} data-calendar-mobile-backdrop aria-hidden="true"
        onClick={() => { if (!document.querySelector('[data-calendar-day-sheet], [data-calendar-month-menu]')) requestClose(); }} />
      <div ref={sheetRef} data-calendar-mobile-sheet data-sheet-state={expanded ? 'full' : 'compact'}
        className={`${styles.sheet}${expanded ? ` ${styles.expanded}` : ''}`}>
        {unifiedHeader ? (
          <button ref={dragHandleRef} type="button" className={styles.dragHandle}
            data-calendar-mobile-drag-handle data-calendar-sheet-handle
            aria-label={expanded ? '縮小排程' : '展開排程'} aria-expanded={expanded}
            onClick={() => setExpanded(value => !value)}><span aria-hidden="true" /></button>
        ) : (
          <header className={styles.header} data-calendar-mobile-header data-calendar-sheet-handle>
            <span>排程</span>
            <button ref={closeButtonRef} type="button" onClick={() => requestClose()} aria-label="關閉排程">✕ 關閉</button>
          </header>
        )}
        <div ref={contentRef} data-calendar-scroll className={styles.content} style={{ overflowY: "auto" }}>
          <CalendarCloseContext.Provider value={beforeCloseRef}>{children}</CalendarCloseContext.Provider>
        </div>
      </div>
    </section>, document.body,
  );
}
