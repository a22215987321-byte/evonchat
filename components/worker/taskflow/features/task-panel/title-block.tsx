"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import { TriangleAlert } from "lucide-react";
import type { Task } from "@worker/types";

import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { TaskTypeBadge } from "@worker/components/task/task-primitives";

/** Editable title plus the type badge, milestone due line and blocked chip. */
export function TitleBlock({ task }: { task: Task }) {
  const dates = useDateFormat();
  const tr = useT();
  const data = useWorkspaceData();
  const updateTask = useWorkspaceStore((s) => s.updateTask);

  const blockedBy = useMemo(
    () =>
      task.dependencyIds.filter((id) => {
        const dependency = data.tasks[id];
        return dependency !== undefined && !dependency.completed;
      }).length,
    [data, task.dependencyIds],
  );

  return (
    <div className="px-5 pt-4 pb-3">
      <InlineEdit
        value={task.title}
        onCommit={(title) => updateTask(task.id, { title })}
        as="h2"
        multiline
        placeholder={tr("Task name")}
        selectOnFocus={false}
        className="text-xl font-semibold leading-snug text-fg"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <TaskTypeBadge type={task.type} size="sm" />
        {task.type === "milestone" ? (
          <span className="text-sm text-fg-muted">{tr("Milestone ·")}{" "}{task.dueDate ? `due ${dates.formatRelativeDate(task.dueDate)}` : "no due date"}</span>
        ) : null}
        {blockedBy > 0 && !task.completed ? (
          <span
            className="inline-flex h-5 items-center gap-1 rounded-sm bg-warning-soft px-1.5 text-xs font-medium text-warning"
            title={tr("Complete the dependencies below before starting this task")}
          >
            <TriangleAlert className="size-3 shrink-0" aria-hidden />
            {tr("Blocked by")}{" "}{blockedBy} {tr("task")}{blockedBy === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>
    </div>
  );
}
