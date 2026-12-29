"use client";

import { useT } from "@worker/lib/i18n";

import { useRef, type DragEvent, type KeyboardEvent, type SyntheticEvent } from "react";
import { GripVertical } from "lucide-react";
import type { ID, Task } from "@worker/types";
import { selectProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { DatePicker } from "@worker/components/ui/date-picker";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { ProjectChip, TaskCheckbox, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { PriorityPicker, StatusPicker } from "@worker/components/task/task-pickers";
import { TaskRowMenu } from "@worker/features/project/shared/task-row-menu";
import { TASK_MIME, setDragData } from "@worker/features/project/shared/dnd";
import { cn } from "@worker/lib/utils";

/** Name | Due date | Project | Priority | Status | actions */
export const MY_TASKS_GRID = "grid-cols-[minmax(360px,1fr)_120px_180px_120px_140px_36px]";
/** Total of the fixed columns + the name column minimum; keeps the grid scrollable instead of squashed. */
export const MY_TASKS_MIN_WIDTH = "min-w-[956px]";

export interface MyTaskRowProps {
  task: Task;
  /** Show the grip and allow dragging (manual sort inside buckets only). */
  draggable?: boolean;
  dragging?: boolean;
  /** Draw the drop line above this row. */
  dropIndicator?: boolean;
  onDragStart?: (taskId: ID) => void;
  onDragEnd?: () => void;
}

const stop = (event: SyntheticEvent) => event.stopPropagation();

/** 36px My Tasks list row. Clicking the non-interactive area opens the task panel. */
export function MyTaskRow({ task, draggable, dragging, dropIndicator, onDragStart, onDragEnd }: MyTaskRowProps) {
  const tr = useT();
  const data = useWorkspaceData();
  const project = selectProject(data, task.projectId);
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const toggleTaskCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  const openTask = useUIStore((s) => s.openTask);
  const rowRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openTask(task.id);
    }
  };

  const onGripDragStart = (event: DragEvent<HTMLSpanElement>) => {
    setDragData(event, TASK_MIME, task.id);
    if (rowRef.current) event.dataTransfer.setDragImage(rowRef.current, 16, 18);
    onDragStart?.(task.id);
  };

  return (
    <div
      ref={rowRef}
      data-task-row=""
      data-dragging={dragging ? "" : undefined}
      tabIndex={0}
      onClick={() => openTask(task.id)}
      onKeyDown={onKeyDown}
      className={cn(
        "worker-my-task-row group/row relative grid h-9 cursor-pointer items-center border-b border-line-subtle bg-surface text-base transition-colors hover:bg-surface-hover focus-ring",
        MY_TASKS_GRID,
        task.completed && "text-fg-muted",
        dragging && "opacity-40",
        dropIndicator && "drop-indicator",
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5 pl-2 pr-2">
        <span
          aria-hidden
          draggable={draggable || undefined}
          onDragStart={draggable ? onGripDragStart : undefined}
          onDragEnd={draggable ? () => onDragEnd?.() : undefined}
          onClick={stop}
          title={draggable ? tr("Drag to reorder") : undefined}
          className={cn(
            "inline-flex size-4 shrink-0 items-center justify-center text-fg-faint opacity-0 transition-opacity group-hover/row:opacity-100",
            draggable ? "cursor-grab active:cursor-grabbing" : "invisible",
          )}
        >
          <GripVertical className="size-3.5" />
        </span>
        <TaskCheckbox size="sm" completed={task.completed} type={task.type} onToggle={() => toggleTaskCompleted(task.id)} />
        {task.type !== "task" ? <TaskTypeIcon type={task.type} completed={task.completed} /> : null}
        <span className="min-w-0 flex-1" onClick={stop}>
          <InlineEdit
            value={task.title}
            onCommit={(title) => updateTask(task.id, { title })}
            placeholder={tr("Task name")}
            className={cn("truncate whitespace-nowrap", task.completed && "text-fg-muted line-through")}
          />
        </span>
      </div>
      <div className="min-w-0 px-1" onClick={stop}>
        <DatePicker value={task.dueDate} onChange={(dueDate) => updateTask(task.id, { dueDate })} size="xs" variant="ghost" overdue={!task.completed} label={tr("Due date")} />
      </div>
      <div className="min-w-0 px-2">
        <ProjectChip project={project} size="xs" />
      </div>
      <div className="min-w-0 px-1" onClick={stop}>
        <PriorityPicker value={task.priority} onChange={(priority) => updateTask(task.id, { priority })} size="xs" variant="ghost" />
      </div>
      <div className="min-w-0 px-1" onClick={stop}>
        <StatusPicker value={task.status} onChange={(status) => updateTask(task.id, { status })} size="xs" variant="ghost" />
      </div>
      <div className="flex items-center justify-center opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100" onClick={stop}>
        <TaskRowMenu task={task} />
      </div>
    </div>
  );
}
