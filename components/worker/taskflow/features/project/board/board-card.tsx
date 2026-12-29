"use client";

import { useT } from "@worker/lib/i18n";

import type { KeyboardEvent, MouseEvent } from "react";
import { ListChecks, MessageSquare } from "lucide-react";
import type { Task } from "@worker/types";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { ApprovalBadge, DueDateLabel, PriorityBadge, TaskCheckbox, TaskTypeBadge } from "@worker/components/task/task-primitives";
import { TaskRowMenu } from "@worker/features/project/shared";
import type { DragSourceProps } from "@worker/features/project/board/use-board-dnd";
import { cn } from "@worker/lib/utils";

/** Per-card counters precomputed once by the view (avoids a scan per card). */
export interface CardMeta {
  subtasksDone: number;
  subtasksTotal: number;
  comments: number;
}

export interface BoardCardProps {
  task: Task;
  meta?: CardMeta;
  /** The task currently open in the details panel. */
  selected: boolean;
  dragging: boolean;
  /** Draw the drop indicator line above this card. */
  dropBefore: boolean;
  dragProps: DragSourceProps & { draggable: true };
}

export function BoardCard({ task, meta, selected, dragging, dropBefore, dragProps }: BoardCardProps) {
  const tr = useT();
  const data = useWorkspaceData();
  const openTask = useUIStore((s) => s.openTask);
  const toggleTaskCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  const assignee = task.assigneeId ? (data.users[task.assigneeId] ?? null) : null;

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    // Clicks inside portalled menus bubble through the React tree; only react to clicks on the card itself.
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    openTask(task.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openTask(task.id);
    }
  };

  const showSubtasks = Boolean(meta && meta.subtasksTotal > 0);
  const showComments = Boolean(meta && meta.comments > 0);

  return (
    <div
      role="button"
      tabIndex={0}
      data-board-card=""
      data-dragging={dragging ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      aria-label={task.title}
      {...dragProps}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        "group/card relative flex shrink-0 cursor-pointer flex-col gap-2 rounded-md border border-line bg-surface p-2.5 shadow-xs transition-[box-shadow,opacity] hover:shadow-sm focus-ring",
        selected && "border-primary ring-2 ring-primary",
        dragging ? "opacity-50" : task.completed && "opacity-70",
        dropBefore && "drop-indicator",
      )}
    >
      <div className="flex items-start gap-2">
        <TaskCheckbox size="sm" completed={task.completed} type={task.type} onToggle={() => toggleTaskCompleted(task.id)} className="mt-0.5" />
        <span className={cn("min-w-0 flex-1 text-base leading-5 text-fg truncate-2", task.completed && "text-fg-muted line-through")}>{task.title}</span>
        <span
          className="-mr-1.5 -mt-1 shrink-0 opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100"
          onClick={(event) => event.stopPropagation()}
        >
          <TaskRowMenu task={task} />
        </span>
      </div>
      <div className="flex items-end gap-1.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <PriorityBadge priority={task.priority} size="xs" />
          {task.dueDate ? <DueDateLabel dueDate={task.dueDate} completed={task.completed} size="xs" /> : null}
          {task.type !== "task" ? <TaskTypeBadge type={task.type} size="xs" /> : null}
          {task.approvalStatus ? <ApprovalBadge status={task.approvalStatus} size="xs" /> : null}
          {showSubtasks && meta ? (
            <span className="inline-flex items-center gap-0.5 text-xs tabular-nums text-fg-muted" title={tr("Subtasks")}>
              <ListChecks className="size-3" aria-hidden />
              {meta.subtasksDone}/{meta.subtasksTotal}
            </span>
          ) : null}
          {showComments && meta ? (
            <span className="inline-flex items-center gap-0.5 text-xs tabular-nums text-fg-muted" title={tr("Comments")}>
              <MessageSquare className="size-3" aria-hidden />
              {meta.comments}
            </span>
          ) : null}
        </div>
        <Avatar user={assignee} size="sm" className="shrink-0" />
      </div>
    </div>
  );
}
