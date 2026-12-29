"use client";

import { useT } from "@worker/lib/i18n";
import { APP } from "@worker/lib/app-config";
import { Card, CardHeader } from "@worker/components/ui/misc";
import { SettingsChip, SettingsRow, SettingsValue } from "@worker/features/settings/settings-row";


export function AboutCard() {
  const tr = useT();
  return (
    <Card id="about" className="scroll-mt-20">
      <CardHeader title={tr("About")} description={tr(APP.description)} />
      <div className="divide-y divide-line">
        <SettingsRow label={tr("Product")}>
          <SettingsValue>
            <span className="font-medium">{APP.name}</span>
            <SettingsChip>v{APP.version}</SettingsChip>
          </SettingsValue>
        </SettingsRow>

        <SettingsRow label={tr("Tagline")}>
          <SettingsValue>{tr(APP.tagline)}</SettingsValue>
        </SettingsRow>

        <SettingsRow label={tr("Storage")}>
          <SettingsValue className="text-fg-secondary">{tr("Your EVON account owns this private workspace. Sync and backups are managed in the workspace toolbar.")}</SettingsValue>
        </SettingsRow>
      </div>
    </Card>
  );
}
