"use client";

import { useT } from "@worker/lib/i18n";

import { memo, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { GripVertical, ListChecks, MessageSquare, PanelRight, TriangleAlert } from "lucide-react";
import type { CustomField, ID, Task, WorkspaceData } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Badge } from "@worker/components/ui/badge";
import { IconButton } from "@worker/components/ui/button";
import { DatePicker } from "@worker/components/ui/date-picker";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { ApprovalBadge, TaskCheckbox, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { AssigneePicker, PriorityPicker, StatusPicker } from "@worker/components/task/task-pickers";
import { TaskRowMenu } from "@worker/features/project/shared/task-row-menu";
import { cn } from "@worker/lib/utils";
import { CustomFieldCell } from "@worker/features/project/list/custom-field-cell";

// ---------------------------------------------------------------------------
// Per-row derived data (computed once per workspace snapshot in the view)
// ---------------------------------------------------------------------------

export interface RowMeta {
  subtasks: Map<ID, { done: number; total: number }>;
  comments: Map<ID, number>;
}

export function buildRowMeta(data: WorkspaceData): RowMeta {
  const subtasks = new Map<ID, { done: number; total: number }>();
  for (const subtask of Object.values(data.subtasks)) {
    const entry = subtasks.get(subtask.taskId) ?? { done: 0, total: 0 };
    entry.total += 1;
    if (subtask.completed) entry.done += 1;
    subtasks.set(subtask.taskId, entry);
  }
  const comments = new Map<ID, number>();
  for (const comment of Object.values(data.comments)) {
    comments.set(comment.taskId, (comments.get(comment.taskId) ?? 0) + 1);
  }
  return { subtasks, comments };
}

export interface RowIndicators {
  subtasksDone: number;
  subtasksTotal: number;
  commentCount: number;
  /** True when any dependency is still incomplete. */
  blocked: boolean;
}

export function rowIndicators(task: Task, meta: RowMeta, tasksById: Record<ID, Task>): RowIndicators {
  const subtasks = meta.subtasks.get(task.id);
  return {
    subtasksDone: subtasks?.done ?? 0,
    subtasksTotal: subtasks?.total ?? 0,
    commentCount: meta.comments.get(task.id) ?? 0,
    blocked: task.dependencyIds.some((id) => {
      const dependency = tasksById[id];
      return dependency ? !dependency.completed : false;
    }),
  };
}

// ---------------------------------------------------------------------------
// Row
// ---------------------------------------------------------------------------

export interface TaskRowProps extends RowIndicators {
  task: Task;
  fields: CustomField[];
  /** CSS grid template shared with the header row. */
  columns: string;
  draggable: boolean;
  dragging: boolean;
  /** Paints the insertion line above this row while dragging. */
  dropIndicator: boolean;
  onDragStart?: (event: DragEvent<HTMLElement>, taskId: ID) => void;
  onDragEnd?: () => void;
}

const stop = (event: MouseEvent) => event.stopPropagation();

const CELL = "flex h-full min-w-0 items-center overflow-hidden border-r border-line-subtle px-1";
const INDICATOR = "inline-flex shrink-0 items-center gap-0.5 text-xs tabular-nums text-fg-muted";

/**
 * One 36px task row. Memoised: the parent passes primitives plus the task
 * object, so a commit only re-renders rows whose task actually changed.
 */
export const TaskRow = memo(function TaskRow({
  task,
  fields,
  columns,
  subtasksDone,
  subtasksTotal,
  commentCount,
  blocked,
  draggable,
  dragging,
  dropIndicator,
  onDragStart,
  onDragEnd,
}: TaskRowProps) {
  const tr = useT();
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const toggleTaskCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  const openTask = useUIStore((s) => s.openTask);
  const selected = useUIStore((s) => s.taskPanelId === task.id);

  const toggle = () => {
    if (toggleTaskCompleted(task.id).error) return;
    toast.success(task.completed ? "Task reopened" : "Task completed");
  };

  const onRowClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    openTask(task.id);
  };

  const onRowKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") {
      event.preventDefault();
      openTask(task.id);
    } else if (event.key === " ") {
      event.preventDefault();
      toggle();
    }
  };

  const onGripDragStart = (event: DragEvent<HTMLElement>) => {
    const row = event.currentTarget.closest<HTMLElement>("[data-task-row]");
    if (row) {
      const rect = row.getBoundingClientRect();
      event.dataTransfer.setDragImage(row, event.clientX - rect.left, event.clientY - rect.top);
    }
    onDragStart?.(event, task.id);
  };

  return (
    <div
      role="row"
      aria-selected={selected}
      tabIndex={0}
      data-task-row={task.id}
      data-dragging={dragging ? "true" : undefined}
      onClick={onRowClick}
      onKeyDown={onRowKeyDown}
      style={{ gridTemplateColumns: columns }}
      className={cn(
        "group relative grid h-9 cursor-default items-stretch border-b border-line-subtle bg-surface text-base transition-colors hover:bg-surface-hover focus-ring",
        selected && "bg-primary-soft/40 shadow-[inset_2px_0_0_0_var(--color-primary)]",
        dragging && "opacity-40",
        dropIndicator && "drop-indicator",
      )}
    >
      {/* Name */}
      <div role="gridcell" className="flex h-full min-w-0 items-center gap-1.5 border-r border-line-subtle pl-1 pr-1.5">
        <span
          aria-hidden
          draggable={draggable || undefined}
          onDragStart={draggable ? onGripDragStart : undefined}
          onDragEnd={draggable ? onDragEnd : undefined}
          onClick={stop}
          title={draggable ? "Drag to reorder" : undefined}
          className={cn(
            "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-faint opacity-0 transition-opacity",
            draggable ? "cursor-grab group-hover:opacity-100 active:cursor-grabbing" : "cursor-default",
          )}
        >
          <GripVertical className="size-3.5" />
        </span>
        <TaskCheckbox completed={task.completed} type={task.type} onToggle={toggle} size="sm" />
        {task.type !== "task" ? <TaskTypeIcon type={task.type} completed={task.completed} /> : null}
        <span
          onClick={stop}
          className={cn(
            "min-w-0 max-w-full leading-5 focus-within:flex-1 [&>input]:box-content [&>span]:box-content [&>span]:overflow-hidden [&>span]:text-ellipsis [&>span]:whitespace-nowrap",
            task.completed ? "text-fg-muted line-through" : "text-fg",
          )}
        >
          <InlineEdit value={task.title} onCommit={(title) => updateTask(task.id, { title })} placeholder={tr("Untitled task")} />
        </span>
        {subtasksTotal > 0 ? (
          <span className={INDICATOR} title={`${subtasksDone} of ${subtasksTotal} subtasks complete`}>
            <ListChecks className="size-3" />
            {subtasksDone}/{subtasksTotal}
          </span>
        ) : null}
        {commentCount > 0 ? (
          <span className={INDICATOR} title={`${commentCount} comment${commentCount === 1 ? "" : "s"}`}>
            <MessageSquare className="size-3" />
            {commentCount}
          </span>
        ) : null}
        {blocked ? (
          <Badge size="xs" tone="bg-danger-soft text-danger ring-danger/30" icon={<TriangleAlert />} className="shrink-0" title={tr("Waiting on an incomplete dependency")}>
            {tr("Blocked")}</Badge>
        ) : null}
        <IconButton
          label={tr("Open details")}
          size="xs"
          onClick={(event) => {
            event.stopPropagation();
            openTask(task.id);
          }}
          className="ml-auto shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        >
          <PanelRight />
        </IconButton>
      </div>

      {/* Assignee */}
      <div role="gridcell" className={CELL}>
        <span onClick={stop} className="flex w-full min-w-0">
          <AssigneePicker value={task.assigneeId} onChange={(assigneeId) => updateTask(task.id, { assigneeId })} variant="ghost" size="xs" fullWidth />
        </span>
      </div>

      {/* Due date */}
      <div role="gridcell" className={CELL}>
        <span onClick={stop} className="inline-flex min-w-0 max-w-full">
          <DatePicker
            value={task.dueDate}
            onChange={(dueDate) => updateTask(task.id, { dueDate })}
            variant="ghost"
            size="xs"
            overdue={!task.completed}
            clearable
            label={tr("Due date")}
          />
        </span>
      </div>

      {/* Priority */}
      <div role="gridcell" className={CELL}>
        <span onClick={stop} className="inline-flex min-w-0 max-w-full">
          <PriorityPicker value={task.priority} onChange={(priority) => updateTask(task.id, { priority })} variant="ghost" size="xs" />
        </span>
      </div>

      {/* Status */}
      <div role="gridcell" className={cn(CELL, "gap-1")}>
        <span onClick={stop} className="inline-flex min-w-0 max-w-full">
          <StatusPicker value={task.status} onChange={(status) => updateTask(task.id, { status })} variant="ghost" size="xs" />
        </span>
        {task.type === "approval" && task.approvalStatus ? <ApprovalBadge status={task.approvalStatus} size="xs" className="min-w-0 shrink overflow-hidden" /> : null}
      </div>

      {/* Custom fields */}
      {fields.map((field) => (
        <div key={field.id} role="gridcell" className={CELL}>
          <CustomFieldCell taskId={task.id} field={field} value={task.customFieldValues[field.id]} />
        </div>
      ))}

      {/* Actions */}
      <div role="gridcell" className="flex h-full items-center justify-center">
        <span onClick={stop} className="inline-flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [&:has([aria-expanded=true])]:opacity-100">
          <TaskRowMenu task={task} />
        </span>
      </div>
    </div>
  );
});
