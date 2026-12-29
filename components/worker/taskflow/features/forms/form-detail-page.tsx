"use client";

import { useT } from "@worker/lib/i18n";

import { ClipboardList } from "lucide-react";
import type { ID } from "@worker/types";
import { PlaceholderPage } from "@worker/features/placeholder-page";

/** PLACEHOLDER: replaced by the form builder + submission page. */
export function FormDetailPage({ formId }: { formId: ID }) {
  const tr = useT();
  return <PlaceholderPage title={tr("Form")} description={formId} icon={<ClipboardList />} />;
}
