import type { Locale } from "./locale-store";
import { zhTW } from "./zh-TW";

/** Exact UI messages only. Task names, descriptions and user content are not passed here. */
export function translate(locale: Locale, message: string, values?: Record<string, string | number>): string {
  const template = locale === "zh-TW" ? (zhTW[message] ?? message) : message;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values && key in values ? String(values[key]) : match);
}
