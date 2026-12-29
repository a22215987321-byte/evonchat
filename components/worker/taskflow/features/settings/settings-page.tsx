"use client";

import { useT } from "@worker/lib/i18n";

import { Settings } from "lucide-react";
import { PageBody, PageHeader } from "@worker/components/layout/page-header";
import { SettingsNav } from "@worker/features/settings/settings-nav";
import { ShortcutsCard } from "@worker/features/settings/shortcuts-card";
import { AboutCard } from "@worker/features/settings/about-card";
import { LanguageCard } from "@worker/features/settings/language-card";

export function SettingsPage() {
  const tr = useT();
  return (
    <div className="flex min-h-full flex-col">
      <PageHeader title={tr("Settings")} icon={<Settings />} description={tr("Personal workspace preferences and keyboard shortcuts.")} />
      <PageBody>
        <div className="flex items-start gap-8">
          <SettingsNav />
          <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-4">
            <LanguageCard />
            <ShortcutsCard />
            <AboutCard />
          </div>
        </div>
      </PageBody>
    </div>
  );
}
