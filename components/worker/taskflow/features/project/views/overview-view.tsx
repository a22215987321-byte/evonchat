"use client";

import { useT } from "@worker/lib/i18n";

import type { ID } from "@worker/types";
import { PageBody } from "@worker/components/layout/page-header";
import { EmptyState } from "@worker/components/ui/misc";

/** PLACEHOLDER: replaced by the real Overview view. */
export function ProjectOverviewView({ projectId }: { projectId: ID }) {
  const tr = useT();
  return (
    <PageBody>
      <EmptyState title={tr("Overview view is being built")} description={`Project ${projectId}`} />
    </PageBody>
  );
}
