"use client";

import type { DragEvent, KeyboardEvent, SyntheticEvent } from "react";
import type { ID, Task } from "@worker/types";
import { selectProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { DueDateLabel, PriorityBadge, ProjectChip, TaskCheckbox, TaskTypeBadge } from "@worker/components/task/task-primitives";
import { TaskRowMenu } from "@worker/features/project/shared/task-row-menu";
import { TASK_MIME, setDragData } from "@worker/features/project/shared/dnd";
import { cn } from "@worker/lib/utils";

export interface MyTaskCardProps {
  task: Task;
  dragging?: boolean;
  /** Draw the drop line above this card. */
  dropIndicator?: boolean;
  onClick: (task: Task) => void;
  onDragStart: (taskId: ID) => void;
  onDragEnd: () => void;
}

const stop = (event: SyntheticEvent) => event.stopPropagation();

/** Board card for the My Tasks board: checkbox + title, project, due date, priority and type. */
export function MyTaskCard({ task, dragging, dropIndicator, onClick, onDragStart, onDragEnd }: MyTaskCardProps) {
  const data = useWorkspaceData();
  const project = selectProject(data, task.projectId);
  const toggleTaskCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task);
    }
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    setDragData(event, TASK_MIME, task.id);
    onDragStart(task.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      data-task-card=""
      data-dragging={dragging ? "" : undefined}
      onClick={() => onClick(task)}
      onKeyDown={onKeyDown}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group/card flex cursor-grab flex-col gap-1.5 rounded-md border border-line bg-surface p-2 text-base shadow-xs transition-[border-color,box-shadow,opacity] active:cursor-grabbing focus-ring",
        "hover:border-line-strong hover:shadow-sm",
        task.completed && "opacity-60",
        dragging && "opacity-40",
        dropIndicator && "drop-indicator",
      )}
    >
      <div className="flex items-start gap-1.5">
        <TaskCheckbox size="sm" completed={task.completed} type={task.type} onToggle={() => toggleTaskCompleted(task.id)} className="mt-0.5" />
        <span className={cn("min-w-0 flex-1 leading-5 truncate-2", task.completed ? "text-fg-muted line-through" : "text-fg")}>{task.title}</span>
        <span className="-my-1 -mr-1 opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100" onClick={stop}>
          <TaskRowMenu task={task} />
        </span>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <ProjectChip project={project} size="xs" className="max-w-full" />
        <DueDateLabel dueDate={task.dueDate} completed={task.completed} size="xs" />
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <PriorityBadge priority={task.priority} size="xs" />
        {task.type !== "task" ? <TaskTypeBadge type={task.type} size="xs" /> : null}
      </div>
    </div>
  );
}
