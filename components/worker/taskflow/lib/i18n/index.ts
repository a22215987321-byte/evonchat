"use client";

import { useCallback } from "react";
import { useLocaleStore } from "./locale-store";
import { translate } from "./translate";

/** Subscribe only at presentation boundaries; switching language preserves drafts. */
export function useT() {
  const locale = useLocaleStore((state) => state.locale);
  return useCallback((message: string, values?: Record<string, string | number>) => translate(locale, message, values), [locale]);
}

export { useLocaleStore } from "./locale-store";
