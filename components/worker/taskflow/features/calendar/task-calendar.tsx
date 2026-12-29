"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ID, ISODate, Task } from "@worker/types";
import { WEEKDAYS_SHORT, addMonths, eachDay, endOfMonth, endOfWeek, isWeekend, startOfMonth, startOfWeek, todayISO } from "@worker/lib/dates";
import { Button, IconButton } from "@worker/components/ui/button";
import { useDragState } from "@worker/features/project/shared/dnd";
import { CalendarCell } from "@worker/features/calendar/calendar-cell";
import { cn } from "@worker/lib/utils";
import { useMediaQuery } from "@worker/hooks";
import { TaskChip } from "@worker/features/calendar/task-chip";

export interface TaskCalendarProps {
  tasks: Task[];
  /** Controlled month (`YYYY-MM-01`); internal state when omitted. */
  month?: ISODate;
  onMonthChange?(month: ISODate): void;
  onTaskClick(task: Task): void;
  /** Click on the empty area of a day (or its "+" button). */
  onDayClick?(date: ISODate): void;
  /** Enables chip dragging between days. */
  onTaskDrop?(taskId: ID, date: ISODate): void;
  showProject?: boolean;
  showAssignee?: boolean;
  toolbarLeft?: ReactNode;
  toolbarRight?: ReactNode;
  className?: string;
  /** Shown under the grid when the visible month has no tasks. */
  emptyHint?: string;
}

const NO_TASKS: Task[] = [];

/**
 * Reusable month calendar of tasks (Monday-first). Renders the visible
 * weeks as a grid that stretches to fill the available height; every task
 * with a due date inside the visible range appears as a chip in its day.
 */
export function TaskCalendar({
  tasks,
  month: controlledMonth,
  onMonthChange,
  onTaskClick,
  onDayClick,
  onTaskDrop,
  showProject,
  showAssignee,
  toolbarLeft,
  toolbarRight,
  className,
  emptyHint,
}: TaskCalendarProps) {
  const dates = useDateFormat();
  const tr = useT();
  const mobile = useMediaQuery("(max-width: 639px)");
  const today = todayISO();
  const [internalMonth, setInternalMonth] = useState<ISODate>(() => startOfMonth(today));
  const month = controlledMonth ?? internalMonth;
  const setMonth = (next: ISODate) => {
    setInternalMonth(next);
    onMonthChange?.(next);
  };

  const days = useMemo(() => eachDay(startOfWeek(startOfMonth(month)), endOfWeek(endOfMonth(month))), [month]);
  const weeks = Math.max(1, Math.round(days.length / 7));
  const rangeStart = days[0];
  const rangeEnd = days[days.length - 1];
  const monthPrefix = month.slice(0, 7);
  const isCurrentMonth = monthPrefix === today.slice(0, 7);

  const tasksByDay = useMemo(() => {
    const map = new Map<ISODate, Task[]>();
    for (const task of tasks) {
      if (!task.dueDate || task.dueDate < rangeStart || task.dueDate > rangeEnd) continue;
      const list = map.get(task.dueDate);
      if (list) list.push(task);
      else map.set(task.dueDate, [task]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(a.completed) - Number(b.completed) || a.order - b.order);
    }
    return map;
  }, [tasks, rangeStart, rangeEnd]);

  const visibleCount = useMemo(() => {
    let count = 0;
    for (const list of tasksByDay.values()) count += list.length;
    return count;
  }, [tasksByDay]);

  const drag = useDragState();
  const droppable = Boolean(onTaskDrop);

  const onDropTask = (taskId: ID, date: ISODate) => {
    drag.clear();
    onTaskDrop?.(taskId, date);
  };

  return (
    <div className={cn("worker-calendar flex min-h-0 flex-col bg-surface", className)}>
      <div className="worker-calendar-toolbar flex h-10 shrink-0 items-center gap-2 border-b border-line px-3">
        <div className="flex items-center gap-0.5">
          <IconButton label={tr("Previous month")} size="xs" onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft />
          </IconButton>
          <IconButton label={tr("Next month")} size="xs" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight />
          </IconButton>
        </div>
        <h2 className="min-w-32 text-md font-semibold leading-none text-fg" aria-live="polite">
          {dates.formatMonthYear(month)}
        </h2>
        <Button variant="outline" size="xs" onClick={() => setMonth(startOfMonth(today))} disabled={isCurrentMonth} title={tr("Jump to the current month")}>
          {tr("Today")}</Button>
        {toolbarLeft ? <div className="flex items-center gap-1.5">{toolbarLeft}</div> : null}
        {toolbarRight ? <div className="ml-auto flex items-center gap-1.5">{toolbarRight}</div> : null}
      </div>
      {mobile ? <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label={dates.formatMonthYear(month)}>
        {days.filter((day) => day.startsWith(monthPrefix)).map((day) => {
          const dayTasks = tasksByDay.get(day) ?? NO_TASKS;
          return <section key={day} className={cn("border-b border-line-subtle px-3 py-2", day === today && "bg-primary-soft/40")}>
            <div className="flex items-center gap-2"><h3 className="min-w-0 flex-1 text-sm font-medium">{dates.formatDate(day)}{day === today ? ` · ${tr("Today")}` : ""}<span className="ml-2 text-fg-muted">{dayTasks.length ? tr("{count} tasks", { count: dayTasks.length }) : ""}</span></h3>{onDayClick ? <IconButton label={tr("Add task on {date}", { date: dates.formatDate(day) })} onClick={() => onDayClick(day)}><span aria-hidden>+</span></IconButton> : null}</div>
            <div className="flex flex-col gap-1">{dayTasks.map((task) => <TaskChip key={task.id} task={task} onClick={onTaskClick} showProject={showProject} showAssignee={showAssignee} />)}</div>
          </section>;
        })}
      </div> : <><div className="grid shrink-0 grid-cols-7 border-b border-line" role="row">
        {WEEKDAYS_SHORT.map((day, index) => (
          <div
            key={day}
            role="columnheader"
            className={cn("flex h-7 items-center px-2 text-2xs font-semibold uppercase tracking-wide text-fg-faint", index >= 5 && "bg-surface-muted/50")}
          >
            {tr(day)}
          </div>
        ))}
      </div>
      <div
        role="grid"
        aria-label={dates.formatMonthYear(month)}
        className="grid min-h-0 flex-1 grid-cols-7 border-l border-line"
        style={{ gridTemplateRows: `repeat(${weeks}, minmax(110px, 1fr))` }}
      >
        {days.map((day) => (
          <CalendarCell
            key={day}
            date={day}
            inMonth={day.startsWith(monthPrefix)}
            isToday={day === today}
            weekend={isWeekend(day)}
            tasks={tasksByDay.get(day) ?? NO_TASKS}
            showProject={showProject}
            showAssignee={showAssignee}
            onTaskClick={onTaskClick}
            onDayClick={onDayClick}
            droppable={droppable}
            dragOver={drag.overKey === day}
            draggingId={drag.draggingId}
            onDragStartTask={drag.setDragging}
            onDragEndTask={drag.clear}
            onDragOverDate={(date) => drag.setOver(date, null)}
            onDropTask={onDropTask}
          />
        ))}
      </div>
      </>}
      {visibleCount === 0 && emptyHint ? (
        <p className="shrink-0 border-t border-line px-3 py-2 text-center text-sm text-fg-muted">{tr(emptyHint)}</p>
      ) : null}
    </div>
  );
}
