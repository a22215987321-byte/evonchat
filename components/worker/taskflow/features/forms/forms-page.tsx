"use client";

import { useT } from "@worker/lib/i18n";

import { ClipboardList } from "lucide-react";
import { PlaceholderPage } from "@worker/features/placeholder-page";

export function FormsPage() {
  const tr = useT();
  return <PlaceholderPage title={tr("Forms")} icon={<ClipboardList />} />;
}
