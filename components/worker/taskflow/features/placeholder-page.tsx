"use client";

import { useT } from "@worker/lib/i18n";

import type { ReactNode } from "react";
import { Construction } from "lucide-react";
import { PageBody, PageHeader } from "@worker/components/layout/page-header";
import { EmptyState } from "@worker/components/ui/misc";

/** Temporary page body used while a feature is being built. */
export function PlaceholderPage({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  const tr = useT();
  return (
    <>
      <PageHeader title={title} description={description} icon={icon} />
      <PageBody>
        <EmptyState icon={<Construction />} title={`${title} is being built`} description={tr("This view will be available shortly.")} />
      </PageBody>
    </>
  );
}
