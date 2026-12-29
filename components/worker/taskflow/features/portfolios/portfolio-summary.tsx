"use client";

import { useT } from "@worker/lib/i18n";
import type { ReactNode } from "react";
import type { ProjectStatus } from "@worker/types";
import { PROJECT_STATUS_META } from "@worker/lib/constants";
import { cn } from "@worker/lib/utils";
import { Card, Dot, ProgressBar } from "@worker/components/ui/misc";
import type { PortfolioSummary } from "@worker/features/portfolios/portfolio-model";

const HEALTH_STATUSES: ProjectStatus[] = ["on_track", "at_risk", "off_track"];

/** The `text-*` class of a status badge tone, so numbers read in the status color. */
function toneText(status: ProjectStatus): string {
  return PROJECT_STATUS_META[status].badge.split(" ").find((token) => token.startsWith("text-")) ?? "text-fg";
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{label}</p>
      <div className="mt-1.5">{children}</div>
    </Card>
  );
}

export function PortfolioSummaryTiles({ summary }: { summary: PortfolioSummary }) {
  const tr = useT();
  const complete = summary.completion === 100 && summary.totalTasks > 0;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Tile label={tr("Projects")}>
        <p className="text-xl font-semibold tabular-nums text-fg">{summary.projects}</p>
        <p className="mt-0.5 text-xs text-fg-muted">
          {summary.byStatus.complete} {tr("complete ·")}{" "}{summary.byStatus.on_hold} {tr("on hold")}</p>
      </Tile>

      <Tile label={tr("Health")}>
        <div className="flex items-end gap-5">
          {HEALTH_STATUSES.map((status) => {
            const meta = PROJECT_STATUS_META[status];
            return (
              <div key={status} className="min-w-0">
                <p className={cn("text-xl font-semibold tabular-nums", toneText(status))}>{summary.byStatus[status]}</p>
                <p className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-xs text-fg-muted">
                  <Dot className={meta.dot} />
                  {meta.label}
                </p>
              </div>
            );
          })}
        </div>
      </Tile>

      <Tile label={tr("Overdue tasks")}>
        <p className={cn("text-xl font-semibold tabular-nums", summary.overdue > 0 ? "text-danger" : "text-fg")}>{summary.overdue}</p>
        <p className="mt-0.5 text-xs text-fg-muted">{summary.overdue > 0 ? "Past due and not complete" : "Nothing past due"}</p>
      </Tile>

      <Tile label={tr("Overall completion")}>
        <p className={cn("text-xl font-semibold tabular-nums", complete ? "text-success" : "text-fg")}>{summary.completion}%</p>
        <ProgressBar value={summary.completion} size="sm" className="mt-2" tone={complete ? "bg-success" : "bg-primary"} />
        <p className="mt-1.5 text-xs text-fg-muted">
          {summary.completedTasks} {tr("of")}{" "}{summary.totalTasks} {tr("tasks done")}</p>
      </Tile>
    </div>
  );
}
