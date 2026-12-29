"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import {
  ChevronRight,
  CircleCheck,
  CirclePlus,
  CircleX,
  Clock,
  Link2,
  ListChecks,
  MessageSquare,
  MoveRight,
  Paperclip,
  Pencil,
  RotateCcw,
  ThumbsUp,
  Trash,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Task } from "@worker/types";
import { ACTIVITY_TYPE_META } from "@worker/lib/constants";

import { selectActivitiesForTask } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useLocalPreference } from "@worker/hooks";
import { PanelSection } from "@worker/features/task-panel/panel-primitives";
import { cn } from "@worker/lib/utils";

/** Lucide components for the icon names listed in ACTIVITY_TYPE_META. */
const ICONS: Record<string, LucideIcon> = {
  CirclePlus,
  Pencil,
  CircleCheck,
  RotateCcw,
  MoveRight,
  UserPlus,
  MessageSquare,
  ThumbsUp,
  CircleX,
  ListChecks,
  Link2,
  Paperclip,
  Zap,
  Trash,
};

/** Collapsible activity log; the open/closed state persists per browser. */
export function ActivitySection({ task }: { task: Task }) {
  const dates = useDateFormat();
  const tr = useT();
  const data = useWorkspaceData();
  const activities = useMemo(() => selectActivitiesForTask(data, task.id), [data, task.id]);
  const [open, setOpen] = useLocalPreference("task-panel:activity", false);

  return (
    <PanelSection className="py-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="task-activity"
        className="flex h-6 w-full items-center gap-1 rounded-sm text-xs font-semibold uppercase tracking-wide text-fg-faint transition-colors hover:text-fg-muted focus-ring"
      >
        <ChevronRight className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-90")} aria-hidden />
        {tr("Activity")}<span className="font-normal tabular-nums">({activities.length})</span>
      </button>
      {open ? (
        <div id="task-activity" className="mt-2">
          {activities.length === 0 ? (
            <p className="text-sm text-fg-faint">{tr("No activity yet.")}</p>
          ) : (
            <ol className="flex flex-col gap-2.5">
              {activities.map((activity) => {
                const Icon = ICONS[ACTIVITY_TYPE_META[activity.type].icon] ?? Clock;
                const actor = activity.actorId ? data.users[activity.actorId] : undefined;
                const automated = activity.type === "automation" || !actor;
                return (
                  <li key={activity.id} className="flex gap-2">
                    <span
                      className={cn(
                        "mt-px flex size-5 shrink-0 items-center justify-center rounded-full",
                        automated ? "bg-primary-soft text-primary" : "bg-surface-muted text-fg-muted",
                      )}
                      aria-hidden
                    >
                      <Icon className="size-3" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm text-fg-secondary">{activity.message}</p>
                      <p className="text-xs text-fg-faint">
                        {automated ? tr("Automation") : actor.name} · {dates.formatDateTime(activity.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ) : null}
    </PanelSection>
  );
}
