"use client";

import { useEffect } from "react";
import { usePathname } from "@worker/navigation";
import { isLocale, LANGUAGE_STORAGE_KEY, useLocaleStore } from "@worker/lib/i18n/locale-store";
import { translate } from "@worker/lib/i18n/translate";
import { APP } from "@worker/lib/app-config";

const PAGE_NAMES: Record<string, string> = {
  home: "Home", settings: "Settings", "my-tasks": "My Tasks", projects: "Projects",
  inbox: "Inbox", portfolios: "Portfolios", automations: "Automations", templates: "Project Templates",
  forms: "Forms", "custom-fields": "Custom Fields",
};

export function LanguageSync() {
  const locale = useLocaleStore((state) => state.locale);
  const pathname = usePathname();
  useEffect(() => {
    useLocaleStore.getState().hydrate();
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LANGUAGE_STORAGE_KEY && event.key !== null) return;
      useLocaleStore.getState().syncLocale(isLocale(event.newValue) ? event.newValue : "zh-TW");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    const page = PAGE_NAMES[pathname.split("/")[1]];
    if (page) document.title = `${translate(locale, page)} · ${APP.name}`;
  }, [locale, pathname]);
  return null;
}
