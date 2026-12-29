"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import { useRouter } from "@worker/navigation";
import { Zap } from "lucide-react";
import type { AutomationRun, ID } from "@worker/types";

import { sortBy } from "@worker/lib/utils";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Card, CardHeader } from "@worker/components/ui/misc";

const LIMIT = 20;

/** The last 20 automation runs for rules in the project, newest first. */
export function RecentRuns({ projectId }: { projectId: ID }) {
  const dates = useDateFormat();
  const tr = useT();
  const data = useWorkspaceData();
  const router = useRouter();
  const openTask = useUIStore((s) => s.openTask);

  const runs = useMemo<AutomationRun[]>(() => {
    const ruleIds = new Set(
      Object.values(data.automations)
        .filter((rule) => rule.projectId === projectId)
        .map((rule) => rule.id),
    );
    return sortBy(
      Object.values(data.automationRuns).filter((run) => ruleIds.has(run.automationId)),
      (run) => run.createdAt,
    )
      .reverse()
      .slice(0, LIMIT);
  }, [data, projectId]);

  const open = (taskId: ID) => {
    const task = data.tasks[taskId];
    if (!task) return;
    router.push(`/projects/${task.projectId ?? projectId}/list`);
    openTask(task.id);
  };

  return (
    <Card>
      <CardHeader title={tr("Recent runs")} description={`The last ${LIMIT} times a rule in this project fired.`} />
      {runs.length ? (
        <div>
          {runs.map((run) => {
            const task = data.tasks[run.taskId];
            const rule = data.automations[run.automationId];
            return (
              <div
                key={run.id}
                className="grid h-9 grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,2fr)_auto] items-center gap-3 border-b border-line px-4 text-sm last:border-b-0 hover:bg-surface-hover"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Zap className="size-3.5 shrink-0 text-fg-faint" aria-hidden />
                  {task ? (
                    <button
                      type="button"
                      onClick={() => open(task.id)}
                      className="min-w-0 truncate rounded-sm text-left font-medium text-fg hover:underline focus-ring"
                      title={tr("Open task")}
                    >
                      {task.title}
                    </button>
                  ) : (
                    <span className="truncate text-fg-faint">{tr("Deleted task")}</span>
                  )}
                </div>
                <span className="truncate text-fg-secondary" title={rule?.name}>
                  {rule?.name ?? "Deleted rule"}
                </span>
                <span className="truncate text-fg-muted" title={run.summary}>
                  {run.summary}
                </span>
                <span className="whitespace-nowrap text-xs tabular-nums text-fg-muted">{dates.formatTimeAgo(run.createdAt)}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-fg-muted">{tr("No runs yet — rules record a run here each time they fire.")}</p>
      )}
    </Card>
  );
}
