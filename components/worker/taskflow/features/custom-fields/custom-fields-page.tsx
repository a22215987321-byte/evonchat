"use client";

import { useT } from "@worker/lib/i18n";

import { SlidersHorizontal } from "lucide-react";
import { PlaceholderPage } from "@worker/features/placeholder-page";

export function CustomFieldsPage() {
  const tr = useT();
  return <PlaceholderPage title={tr("Custom Fields")} icon={<SlidersHorizontal />} />;
}
