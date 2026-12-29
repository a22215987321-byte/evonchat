"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { Zap } from "lucide-react";
import { useState } from "react";
import type { Activity, WorkspaceData } from "@worker/types";

import { cn } from "@worker/lib/utils";
import { Avatar } from "@worker/components/ui/avatar";
import { Card, EmptyState } from "@worker/components/ui/misc";
import { CardList, HomeCardHeader, rowKeyHandler } from "@worker/features/home/home-card-parts";
import { useOpenTaskAnywhere } from "@worker/features/home/open-task";
import styles from "./home.module.css";

const ACTIVITY_ROW = "relative flex items-start gap-3 border-b border-line-subtle px-4 py-3 text-base outline-none transition-colors last:border-b-0";
const CLICKABLE_ROW =
  "cursor-pointer hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

/** Workspace activity feed. Rows tied to an existing task open that task. */
export function ActivityCard({ activities, data, now }: { activities: Activity[]; data: WorkspaceData; now: Date }) {
  const dates = useDateFormat();
  const tr = useT();
  const open = useOpenTaskAnywhere();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? activities : activities.slice(0, 4);
  return (
    <Card className={styles.card}>
      <HomeCardHeader title={tr("Activity")} description={tr("Updates from your team and automations")} />
      <CardList>
        {activities.length === 0 ? (
          <EmptyState size="sm" icon={<Zap />} title={tr("No activity yet")} description={tr("Changes to tasks and projects will show up here.")} />
        ) : (
          shown.map((activity) => {
            const actor = activity.actorId ? data.users[activity.actorId] : undefined;
            const task = activity.taskId ? data.tasks[activity.taskId] : undefined;
            const project = activity.projectId ? data.projects[activity.projectId] : undefined;
            const activate = task ? () => open(task) : undefined;
            return (
              <div
                key={activity.id}
                role={activate ? "button" : undefined}
                tabIndex={activate ? 0 : undefined}
                className={cn(ACTIVITY_ROW, activate && CLICKABLE_ROW)}
                onClick={activate}
                onKeyDown={activate ? rowKeyHandler(activate) : undefined}
                title={activity.message}
              >
                {actor ? (
                  <Avatar user={actor} size="md" className="mt-0.5" />
                ) : (
                  <span
                    className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg-muted"
                    title={tr("Automation")}
                    aria-label={tr("Automation")}
                  >
                    <Zap className="size-3" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <p className="truncate-2 text-fg">{activity.message}</p>
                  <span className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
                    {project ? (
                      <>
                        <span className="truncate">{project.name}</span>
                        <span aria-hidden>·</span>
                      </>
                    ) : null}
                    <span className="shrink-0 tabular-nums">{dates.formatTimeAgo(activity.createdAt, now)}</span>
                  </span>
                </span>
              </div>
            );
          })
        )}
        {activities.length > 4 ? <button className="min-h-10 border-t border-line-subtle text-sm font-medium text-fg-secondary hover:bg-surface-hover focus-ring" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? tr("Show less activity") : tr("Show all {count} activities", { count: activities.length })}</button> : null}
      </CardList>
    </Card>
  );
}
