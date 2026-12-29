import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import styles from "./CalendarMonthPicker.module.css";

const FIRST_YEAR = 2000;
const LAST_YEAR = 2100;
const WINDOW_YEARS = 5;
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const monthLabel = (year, month) => `${year} 年 ${month + 1} 月`;
const initialYear = year => Math.max(FIRST_YEAR, Math.min(LAST_YEAR - WINDOW_YEARS + 1, year - 2));

export default function CalendarMonthPicker({ value, onChange, disabled = false }) {
  const year = value.getFullYear();
  const month = value.getMonth();
  const [open, setOpen] = useState(false);
  const [startYear, setStartYear] = useState(() => initialYear(year));
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listRef = useRef(null);
  const focusPosition = useRef("selected");
  const id = useId();
  const endYear = Math.min(LAST_YEAR, startYear + WINDOW_YEARS - 1);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useBrowserLayoutEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const options = [...list.querySelectorAll("[data-calendar-month-option]")];
    const selected = options.find(option => option.getAttribute("aria-pressed") === "true");
    const target = focusPosition.current === "last" ? options[options.length - 1]
      : focusPosition.current === "first" ? options[0] : selected || options[0];
    target?.focus({ preventScroll: true });
    if (target) {
      // Scroll this list only: scrollIntoView can move the enclosing mobile sheet.
      list.scrollTop = Math.max(0, target.offsetTop - (list.clientHeight - target.offsetHeight) / 2);
    }
  }, [open, startYear]);

  useBrowserLayoutEffect(() => {
    if (!open) return undefined;
    const wrapper = wrapperRef.current;
    const calendar = wrapper.closest('[data-calendar]') || wrapper.parentElement;
    const position = () => {
      const menu = menuRef.current;
      if (!menu || !wrapper) return;
      const viewport = window.visualViewport;
      const viewportLeft = viewport?.offsetLeft || 0;
      const viewportRight = viewportLeft + (viewport?.width || window.innerWidth);
      const bounds = calendar?.getBoundingClientRect();
      const trigger = wrapper.getBoundingClientRect();
      const leftEdge = Math.max(viewportLeft + 12, bounds?.width > 0 ? bounds.left + 12 : viewportLeft + 12);
      const rightEdge = Math.min(viewportRight - 12, bounds?.width > 0 ? bounds.right - 12 : viewportRight - 12);
      const width = Math.max(0, Math.min(280, rightEdge - leftEdge));
      const left = Math.max(leftEdge, Math.min(rightEdge - width, trigger.left + trigger.width / 2 - width / 2));
      menu.style.width = `${width}px`;
      menu.style.left = `${left - trigger.left}px`;
      menu.style.transform = 'none';
    };
    position();
    const observer = typeof window.ResizeObserver === 'function' ? new window.ResizeObserver(position) : null;
    if (calendar) observer?.observe(calendar);
    window.addEventListener('resize', position);
    window.visualViewport?.addEventListener('resize', position);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', position);
      window.visualViewport?.removeEventListener('resize', position);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const mobileHost = wrapperRef.current?.closest('[data-calendar-mobile-overlay]');
    const hostHidden = () => mobileHost?.hidden || mobileHost?.getAttribute('aria-hidden') === 'true';
    // The host preserves mounted drafts. Close without focusing the hidden
    // trigger so the host can restore focus to its own visible opening button.
    const hostObserver = mobileHost && window.MutationObserver ? new window.MutationObserver(() => {
      if (hostHidden()) setOpen(false);
    }) : null;
    hostObserver?.observe(mobileHost, { attributes: true, attributeFilter: ['hidden', 'aria-hidden'] });
    if (hostHidden()) setOpen(false);
    const outside = event => {
      if (hostHidden()) { setOpen(false); return; }
      if (!wrapperRef.current?.contains(event.target)) close();
    };
    const keyboard = event => {
      if (hostHidden()) { setOpen(false); return; }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === "Tab") {
        const controls = [...(menuRef.current?.querySelectorAll("button:not([disabled])") || [])];
        const first = controls[0], last = controls[controls.length - 1];
        if (!first) return;
        if (!menuRef.current.contains(document.activeElement) || (!event.shiftKey && document.activeElement === last) || (event.shiftKey && document.activeElement === first)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus({ preventScroll: true });
        }
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard, true);
    return () => {
      hostObserver?.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard, true);
    };
  }, [open]);

  const moveWindow = direction => {
    focusPosition.current = direction < 0 ? "last" : "first";
    setStartYear(current => Math.max(FIRST_YEAR, Math.min(LAST_YEAR - WINDOW_YEARS + 1, current + direction * WINDOW_YEARS)));
  };

  return <div ref={wrapperRef} className={styles.picker} data-calendar-month-picker>
    <button ref={triggerRef} type="button" className={styles.trigger} disabled={disabled}
      aria-label="選擇月份" aria-haspopup="dialog"
      aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => {
        if (open) { close(); return; }
        focusPosition.current = "selected";
        setStartYear(initialYear(year));
        setOpen(true);
      }}>
      <span>{monthLabel(year, month)}</span>
      <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4" /></svg>
    </button>
    {open && <div ref={menuRef} id={id} className={styles.menu} role="dialog" aria-modal="true"
      aria-label="選擇月份" data-calendar-month-menu>
      <button type="button" className={styles.rangeButton} disabled={startYear === FIRST_YEAR}
        onClick={() => moveWindow(-1)}>較早月份</button>
      <div ref={listRef} className={styles.list} data-calendar-month-list>
        {Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index).map(optionYear =>
          <section className={styles.year} key={optionYear} aria-label={`${optionYear} 年`}>
            <h3 className={styles.yearLabel}>{optionYear}</h3>
            {Array.from({ length: 12 }, (_, optionMonth) => <button type="button"
              key={optionMonth} className={styles.month} data-calendar-month-option={`${optionYear}-${String(optionMonth + 1).padStart(2, "0")}`}
              data-calendar-month={`${optionYear}-${String(optionMonth + 1).padStart(2, "0")}`} aria-label={monthLabel(optionYear, optionMonth)}
              aria-pressed={year === optionYear && month === optionMonth}
              onClick={() => {
                onChange(new Date(optionYear, optionMonth, 1));
                close();
              }}>{monthLabel(optionYear, optionMonth)}</button>)}
          </section>)}
      </div>
      <button type="button" className={styles.rangeButton} disabled={endYear === LAST_YEAR}
        onClick={() => moveWindow(1)}>較新月份</button>
    </div>}
  </div>;
}
