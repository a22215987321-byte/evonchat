"use client";

import { Languages } from "lucide-react";
import { useT, useLocaleStore } from "@worker/lib/i18n";
import { isLocale } from "@worker/lib/i18n/locale-store";
import { toast } from "@worker/store/ui-store";
import { Card, CardHeader } from "@worker/components/ui/misc";
import { SettingsRow } from "./settings-row";

export function LanguageCard() {
  const tr = useT();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  return (
    <Card id="language" className="scroll-mt-20">
      <CardHeader title={<span className="inline-flex items-center gap-2"><Languages className="size-4" />{tr("Language / 語言")}</span>} description={tr("Choose the language you read most comfortably.")} />
      <SettingsRow label={tr("Display language")} htmlFor="display-language" hint={tr("Changes apply immediately and are saved in this browser.")}>
        <select id="display-language" value={locale} onChange={(event) => {
          const next = event.target.value;
          if (!isLocale(next)) return;
          const saved = setLocale(next);
          if (!saved) toast.info(next === "zh-TW" ? "已切換語言，但瀏覽器無法儲存偏好設定。" : "Language changed, but this browser could not save the preference.");
        }} className="h-10 w-full max-w-xs rounded-md border border-line bg-surface px-3 text-md focus-ring">
          <option value="zh-TW" lang="zh-TW">繁體中文</option>
          <option value="en" lang="en">English</option>
        </select>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">{tr("Only interface text changes. Your task names, project names, comments and other content stay as written.")}</p>
      </SettingsRow>
    </Card>
  );
}
