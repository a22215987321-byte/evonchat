import { create } from "zustand";

export type Locale = "en" | "zh-TW";
export const LANGUAGE_STORAGE_KEY = "evon-worker:language";
export const isLocale = (value: unknown): value is Locale => value === "en" || value === "zh-TW";

/** Display preference only. Never included in workspace exports or task data. */
export const useLocaleStore = create<{
  locale: Locale;
  hydrated: boolean;
  hydrate: () => void;
  setLocale: (locale: Locale) => boolean;
  syncLocale: (locale: Locale) => void;
}>()((set, get) => ({
  locale: "zh-TW",
  hydrated: false,
  hydrate: () => {
    if (get().hydrated) return;
    let locale: Locale = "zh-TW";
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLocale(saved)) locale = saved;
    } catch { /* Private browsing: keep the in-memory preference usable. */ }
    set({ locale, hydrated: true });
  },
  setLocale: (locale) => {
    if (!isLocale(locale)) return false;
    set({ locale });
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
      return true;
    } catch {
      return false;
    }
  },
  syncLocale: (locale) => set({ locale }),
}));
