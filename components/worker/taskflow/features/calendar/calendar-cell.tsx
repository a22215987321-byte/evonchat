"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import type { DragEvent, MouseEvent } from "react";
import { Plus } from "lucide-react";
import type { ID, ISODate, Task } from "@worker/types";

import { IconButton } from "@worker/components/ui/button";
import { Popover } from "@worker/components/ui/popover";
import { TASK_MIME, getDragData, hasDragType } from "@worker/features/project/shared/dnd";
import { TaskChip } from "@worker/features/calendar/task-chip";
import { cn } from "@worker/lib/utils";

const MAX_VISIBLE = 3;

export interface CalendarCellProps {
  date: ISODate;
  inMonth: boolean;
  isToday: boolean;
  weekend: boolean;
  tasks: Task[];
  showProject?: boolean;
  showAssignee?: boolean;
  onTaskClick: (task: Task) => void;
  onDayClick?: (date: ISODate) => void;
  /** Drops enabled (an `onTaskDrop` handler exists). */
  droppable: boolean;
  dragOver: boolean;
  draggingId: string | null;
  onDragStartTask: (taskId: ID) => void;
  onDragEndTask: () => void;
  onDragOverDate: (date: ISODate | null) => void;
  onDropTask: (taskId: ID, date: ISODate) => void;
}

/** One day of the month grid: day number, up to three chips, "+N more" and drop target. */
export function CalendarCell({
  date,
  inMonth,
  isToday,
  weekend,
  tasks,
  showProject,
  showAssignee,
  onTaskClick,
  onDayClick,
  droppable,
  dragOver,
  draggingId,
  onDragStartTask,
  onDragEndTask,
  onDragOverDate,
  onDropTask,
}: CalendarCellProps) {
  const dates = useDateFormat();
  const tr = useT();
  const dayNumber = Number(date.slice(8, 10));
  const dayLabel = dayNumber === 1 ? dates.formatDate(date, { withYear: false }) : String(dayNumber);
  const visible = tasks.slice(0, MAX_VISIBLE);
  const hidden = tasks.length - visible.length;
  const stop = (event: MouseEvent) => event.stopPropagation();

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!hasDragType(event, TASK_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (!dragOver) onDragOverDate(date);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (dragOver) onDragOverDate(null);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const taskId = getDragData(event, TASK_MIME);
    if (!taskId) return;
    event.preventDefault();
    onDropTask(taskId, date);
  };

  const renderChip = (task: Task, extraClassName?: string, afterClick?: () => void) => (
    <TaskChip
      key={task.id}
      task={task}
      showProject={showProject}
      showAssignee={showAssignee}
      draggable={droppable}
      dragging={draggingId === task.id}
      onDragStart={onDragStartTask}
      onDragEnd={onDragEndTask}
      onClick={(t) => {
        afterClick?.();
        onTaskClick(t);
      }}
      className={extraClassName}
    />
  );

  return (
    <div
      role="gridcell"
      aria-label={dates.formatDate(date, { withYear: true })}
      data-date={date}
      onClick={onDayClick ? () => onDayClick(date) : undefined}
      onDragOver={droppable ? onDragOver : undefined}
      onDragLeave={droppable ? onDragLeave : undefined}
      onDrop={droppable ? onDrop : undefined}
      className={cn(
        "group/cell relative flex min-h-[110px] min-w-0 flex-col gap-0.5 border-b border-r border-line p-1 transition-colors",
        weekend && "bg-surface-muted/50",
        !inMonth && "text-fg-faint",
        onDayClick && "cursor-pointer hover:bg-surface-hover/60",
        dragOver && "drag-over",
      )}
    >
      <div className="flex h-6 shrink-0 items-center justify-between px-0.5">
        <span
          className={cn(
            "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs tabular-nums",
            isToday ? "bg-primary font-semibold text-primary-fg" : inMonth ? "font-medium text-fg-secondary" : "text-fg-faint",
          )}
        >
          {dayLabel}
        </span>
        {onDayClick ? (
          <IconButton
            label={`Add task on ${dates.formatDate(date)}`}
            size="xs"
            className="opacity-0 transition-opacity group-hover/cell:opacity-100 focus-visible:opacity-100"
            onClick={(event) => {
              event.stopPropagation();
              onDayClick(date);
            }}
          >
            <Plus />
          </IconButton>
        ) : null}
      </div>
      {visible.map((task) => renderChip(task))}
      {hidden > 0 ? (
        <Popover
          placement="bottom-start"
          className="w-72"
          trigger={
            <button
              type="button"
              onClick={stop}
              className="mt-0.5 h-4 self-start rounded-sm px-1 text-2xs font-medium text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-ring"
            >
              +{hidden} {tr("more")}</button>
          }
        >
          {(close) => (
            <div onClick={stop} className="flex flex-col gap-1 p-2">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="text-sm font-semibold text-fg">{dates.formatDate(date, { withYear: true })}</span>
                <span className="text-xs tabular-nums text-fg-muted">
                  {tasks.length} {tr("task")}{tasks.length === 1 ? "" : "s"}
                </span>
              </div>
              {tasks.map((task) => renderChip(task, undefined, close))}
            </div>
          )}
        </Popover>
      ) : null}
    </div>
  );
}
