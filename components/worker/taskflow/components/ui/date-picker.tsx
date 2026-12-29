"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type ReactNode } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { ISODate } from "@worker/types";
import { Popover } from "@worker/components/ui/popover";
import { WEEKDAYS_SHORT, addDays, addMonths, eachDay, endOfMonth, endOfWeek, isBeforeToday, startOfMonth, startOfWeek, todayISO } from "@worker/lib/dates";
import { cn } from "@worker/lib/utils";
import { useMediaQuery } from "@worker/hooks";

export interface CalendarGridProps {
  value: ISODate | null;
  onChange: (value: ISODate | null) => void;
  /** Optional second date for range highlighting (e.g. start date). */
  rangeStart?: ISODate | null;
  month?: ISODate;
  onMonthChange?: (month: ISODate) => void;
  className?: string;
}

/** Month grid used by the date picker; can be embedded directly. */
export function CalendarGrid({ value, onChange, rangeStart, month: controlledMonth, onMonthChange, className }: CalendarGridProps) {
  const dates = useDateFormat();
  const tr = useT();
  const today = todayISO();
  const [internalMonth, setInternalMonth] = useState<ISODate>(startOfMonth(value ?? today));
  const month = controlledMonth ?? internalMonth;
  const setMonth = (next: ISODate) => {
    setInternalMonth(next);
    onMonthChange?.(next);
  };
  const days = useMemo(() => eachDay(startOfWeek(startOfMonth(month)), endOfWeek(endOfMonth(month))), [month]);
  const monthPrefix = month.slice(0, 7);

  return (
    <div className={cn("w-64 select-none p-2", className)}>
      <div className="mb-1 flex items-center justify-between px-1">
        <button type="button" aria-label={tr("Previous month")} onClick={() => setMonth(addMonths(month, -1))} className="rounded-sm p-1 text-fg-muted hover:bg-surface-hover hover:text-fg">
          <ChevronLeft className="size-4" />
        </button>
        <span className="text-sm font-semibold text-fg">{dates.formatMonthYear(month)}</span>
        <button type="button" aria-label={tr("Next month")} onClick={() => setMonth(addMonths(month, 1))} className="rounded-sm p-1 text-fg-muted hover:bg-surface-hover hover:text-fg">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-2xs font-medium uppercase text-fg-faint">
        {WEEKDAYS_SHORT.map((d) => (
          <span key={d} className="py-1">
            {tr(d).slice(0, 2)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const inMonth = day.startsWith(monthPrefix);
          const selected = day === value;
          const isToday = day === today;
          const inRange = rangeStart && value && day > rangeStart && day < value;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onChange(day)}
              aria-pressed={selected}
              aria-label={day}
              className={cn(
                "mx-auto my-0.5 flex size-7 items-center justify-center rounded-md text-sm tabular-nums transition-colors",
                inMonth ? "text-fg" : "text-fg-faint",
                inRange && "bg-primary-soft",
                isToday && !selected && "font-semibold text-primary",
                selected ? "bg-primary text-white" : "hover:bg-surface-hover",
              )}
            >
              {Number(day.slice(8, 10))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface DatePickerProps {
  value: ISODate | null;
  onChange: (value: ISODate | null) => void;
  placeholder?: string;
  /** Show quick "Today / Tomorrow / Next week" choices. */
  quickOptions?: boolean;
  /** Red styling when the date is in the past and `overdue` is true. */
  overdue?: boolean;
  size?: "xs" | "sm" | "md";
  variant?: "outline" | "ghost";
  className?: string;
  disabled?: boolean;
  clearable?: boolean;
  label?: string;
  renderTrigger?: (props: { label: string; hasValue: boolean }) => ReactNode;
  rangeStart?: ISODate | null;
}

const TRIGGER_SIZE = { xs: "h-6 px-1.5 text-xs gap-1 rounded-sm", sm: "h-7 px-2 text-sm gap-1.5 rounded-md", md: "h-8 px-2.5 text-base gap-2 rounded-md" };

/** Date input with a popover calendar. Values are `YYYY-MM-DD` strings. */
export function DatePicker({
  value,
  onChange,
  placeholder = "No date",
  quickOptions = true,
  overdue,
  size = "sm",
  variant = "outline",
  className,
  disabled,
  clearable = true,
  label,
  renderTrigger,
  rangeStart,
}: DatePickerProps) {
  const dates = useDateFormat();
  const tr = useT();
  const [open, setOpen] = useState(false);
  const mobile = useMediaQuery("(max-width: 639px)");
  const today = todayISO();
  const text = value ? dates.formatRelativeDate(value) : tr(placeholder);
  const isPast = overdue && value !== null && isBeforeToday(value);
  const quick: Array<{ label: string; value: ISODate }> = [
    { label: "Today", value: today },
    { label: "Tomorrow", value: addDays(today, 1) },
    { label: "Next week", value: addDays(startOfWeek(today), 7) },
  ];

  if (mobile) return <span className={cn("worker-native-date inline-flex min-w-0 max-w-full items-center gap-1", className)}>
    <input type="date" value={value ?? ""} min={rangeStart ?? undefined} disabled={disabled} aria-label={label ?? tr("Pick a date")} onChange={(event) => onChange(event.target.value || null)} className={cn("min-w-0 max-w-full rounded-md border border-line bg-surface px-2 input-ring", isPast && "text-danger")} />
    {clearable && value ? <button type="button" aria-label={tr("Clear date")} disabled={disabled} onClick={() => onChange(null)} className="shrink-0 rounded-md text-fg-muted hover:bg-surface-hover"><X className="mx-auto size-4" /></button> : null}
  </span>;

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          disabled={disabled}
          aria-label={label ?? tr("Pick a date")}
          className={cn(
            "inline-flex items-center whitespace-nowrap font-medium transition-colors focus-ring disabled:opacity-50 disabled:pointer-events-none",
            variant === "outline" ? "border border-line bg-surface hover:bg-surface-hover shadow-xs" : "border border-transparent hover:bg-surface-hover",
            TRIGGER_SIZE[size],
            !value && "text-fg-muted font-normal",
            isPast && "text-danger",
            className,
          )}
        >
          {renderTrigger ? (
            renderTrigger({ label: text, hasValue: value !== null })
          ) : (
            <>
              <Calendar className="size-3.5 shrink-0" aria-hidden />
              <span>{text}</span>
            </>
          )}
        </button>
      }
    >
      {(close) => (
        <div>
          {quickOptions ? (
            <div className="flex items-center gap-1 border-b border-line p-2">
              {quick.map((q) => (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => {
                    onChange(q.value);
                    close();
                  }}
                  className="rounded-sm border border-line px-2 py-0.5 text-xs text-fg-secondary hover:bg-surface-hover"
                >
                  {tr(q.label)}
                </button>
              ))}
              {clearable && value ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange(null);
                    close();
                  }}
                  className="ml-auto inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs text-fg-muted hover:bg-surface-hover hover:text-danger"
                >
                  <X className="size-3" /> {tr("Clear")}</button>
              ) : null}
            </div>
          ) : null}
          <CalendarGrid
            value={value}
            rangeStart={rangeStart}
            onChange={(next) => {
              onChange(next);
              close();
            }}
          />
        </div>
      )}
    </Popover>
  );
}
