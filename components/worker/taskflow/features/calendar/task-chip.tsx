"use client";

import type { DragEvent, KeyboardEvent, MouseEvent } from "react";
import type { ID, Task } from "@worker/types";
import { isOverdue } from "@worker/lib/dates";
import { selectProject, selectUser } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { Avatar } from "@worker/components/ui/avatar";
import { TaskCheckbox, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { TASK_MIME, setDragData } from "@worker/features/project/shared/dnd";
import { cn } from "@worker/lib/utils";

export interface TaskChipProps {
  task: Task;
  /** 3px project color bar at the left. */
  showProject?: boolean;
  /** Assignee avatar at the right. */
  showAssignee?: boolean;
  onClick: (task: Task) => void;
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: (taskId: ID) => void;
  onDragEnd?: () => void;
  className?: string;
}

/**
 * 22px task chip used inside calendar cells and the "+N more" popover.
 * Milestones get an emerald tint, overdue incomplete tasks a red left border.
 */
export function TaskChip({ task, showProject, showAssignee, onClick, draggable, dragging, onDragStart, onDragEnd, className }: TaskChipProps) {
  const data = useWorkspaceData();
  const toggleTaskCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  const project = showProject ? selectProject(data, task.projectId) : undefined;
  const assignee = showAssignee ? selectUser(data, task.assigneeId) : undefined;
  const overdue = isOverdue(task.dueDate, task.completed);
  const milestone = task.type === "milestone";

  const activate = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
    onClick(task);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate(event);
    }
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    setDragData(event, TASK_MIME, task.id);
    onDragStart?.(task.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      title={project ? `${task.title} · ${project.name}` : task.title}
      aria-label={`${task.title}${task.completed ? " (completed)" : ""}`}
      draggable={draggable || undefined}
      data-dragging={dragging ? "" : undefined}
      onClick={activate}
      onKeyDown={onKeyDown}
      onDragStart={draggable ? handleDragStart : undefined}
      onDragEnd={draggable ? () => onDragEnd?.() : undefined}
      className={cn(
        "worker-task-chip flex h-[22px] w-full min-w-0 select-none items-center gap-1 rounded-sm border border-line-subtle bg-surface px-1 text-xs text-fg transition-colors focus-ring",
        "hover:border-line-strong hover:bg-surface-hover",
        milestone && "border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100",
        task.completed && "opacity-60",
        overdue && "border-l-2 border-l-danger",
        draggable && "cursor-grab active:cursor-grabbing",
        dragging && "opacity-40",
        className,
      )}
    >
      {project ? <span aria-hidden className="h-3.5 w-[3px] shrink-0 rounded-full" style={{ backgroundColor: project.color }} /> : null}
      <TaskCheckbox size="sm" completed={task.completed} type={task.type} onToggle={() => toggleTaskCompleted(task.id)} />
      {task.type !== "task" ? <TaskTypeIcon type={task.type} completed={task.completed} className="size-3" /> : null}
      <span className={cn("min-w-0 flex-1 truncate", task.completed ? "text-fg-muted line-through" : milestone ? "font-medium" : undefined)}>{task.title}</span>
      {assignee ? <Avatar user={assignee} size="xs" /> : null}
    </div>
  );
}
