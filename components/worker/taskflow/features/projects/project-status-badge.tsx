"use client";

import { useT } from "@worker/lib/i18n";
import type { ProjectStatus } from "@worker/types";
import { PROJECT_STATUS_META } from "@worker/lib/constants";
import { Badge } from "@worker/components/ui/badge";

/** Dot + label chip for a project's status (On track, At risk, …). */
export function ProjectStatusBadge({ status, size = "xs", className }: { status: ProjectStatus; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const meta = PROJECT_STATUS_META[status];
  return (
    <Badge tone={meta.badge} dot={meta.dot} size={size} className={className}>
      {tr(meta.label)}
    </Badge>
  );
}
