"use client";

import { useT } from "@worker/lib/i18n";
import { Card, CardHeader } from "@worker/components/ui/misc";

/** The authenticated host owns account-scoped backup and synchronization. */
export function DataCard() {
  const tr = useT();
  return <Card id="data"><CardHeader title={tr("Data & storage")} description={tr("Sync and backups are managed in the workspace toolbar.")} /></Card>;
}
