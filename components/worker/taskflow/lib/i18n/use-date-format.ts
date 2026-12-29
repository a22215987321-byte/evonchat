"use client";

import { useMemo } from "react";
import { useLocaleStore } from "./locale-store";
import { translate } from "./translate";
import * as original from "@worker/lib/dates";
import type { ISODate, ISODateTime } from "@worker/types";

/** Localized presentation only; ISO values and domain formatting stay unchanged. */
export function useDateFormat() {
  const locale = useLocaleStore((state) => state.locale);
  return useMemo(() => {
    const tr = (message: string, values?: Record<string, string | number>) => translate(locale, message, values);
    const formatDate = (value: ISODate | null | undefined, options?: { withYear?: boolean }) => {
      if (locale === "en") return original.formatDate(value, options);
      const date = original.parseISODate(value);
      if (!date) return "";
      const withYear = options?.withYear ?? date.getFullYear() !== new Date().getFullYear();
      return new Intl.DateTimeFormat(locale, { year: withYear ? "numeric" : undefined, month: "long", day: "numeric" }).format(date);
    };
    const formatRelativeDate = (value: ISODate | null | undefined) => {
      if (!value) return "";
      const today = original.todayISO();
      if (value === today) return tr("Today");
      if (value === original.addDays(today, 1)) return tr("Tomorrow");
      if (value === original.addDays(today, -1)) return tr("Yesterday");
      return formatDate(value);
    };
    const formatMonthYear = (value: ISODate) => {
      const date = original.parseISODate(value);
      return date ? new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, {year:"numeric",month:"long"}).format(date) : "";
    };
    const formatMonthShort = (value: ISODate) => locale === "en" ? original.formatMonthShort(value) : formatMonthYear(value);
    const formatDateTime = (value: ISODateTime) => {
      if (locale === "en") return original.formatDateTime(value);
      const date = new Date(value);
      return Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat(locale, {month:"long",day:"numeric",hour:"numeric",minute:"2-digit"}).format(date);
    };
    const formatTimeAgo = (value: ISODateTime, now = new Date()) => {
      const then = new Date(value);
      if (Number.isNaN(then.valueOf())) return "";
      const minutes = Math.floor(Math.max(0, now.valueOf() - then.valueOf()) / 60000);
      if (minutes < 1) return tr("just now");
      if (minutes < 60) return tr("{count}m ago", {count:minutes});
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return tr("{count}h ago", {count:hours});
      const days = Math.floor(hours / 24);
      return days < 7 ? tr("{count}d ago", {count:days}) : formatDate(original.toISODate(then));
    };
    const formatDateRange = (start: ISODate | null, end: ISODate | null) => {
      if (start && end) return `${formatDate(start)} – ${formatDate(end)}`;
      if (end) return formatDate(end);
      return start ? tr("From {date}", {date:formatDate(start)}) : "";
    };
    return { formatDate, formatRelativeDate, formatMonthYear, formatMonthShort, formatDateTime, formatTimeAgo, formatDateRange };
  }, [locale]);
}
