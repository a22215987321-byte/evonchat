"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useMemo } from "react";
import type { ID, ISODate, Task } from "@worker/types";
import { useLocalPreference } from "@worker/hooks";

import { useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { SegmentedControl } from "@worker/components/ui/tabs";
import { TaskCalendar } from "@worker/features/calendar/task-calendar";
import { useMyTasks } from "@worker/features/my-tasks/use-my-tasks";

type Scope = "all" | "incomplete";

interface CalendarPrefs {
  scope: Scope;
}

const DEFAULT_PREFS: CalendarPrefs = { scope: "all" };
const SCOPE_ITEMS: Array<{ value: Scope; label: string }> = [
  { value: "all", label: "All" },
  { value: "incomplete", label: "Incomplete" },
];

/** My Tasks calendar: the current user's tasks by due date, across projects. */
export function MyTasksCalendarView() {
  const dates = useDateFormat();
  const { data, tasks, currentUserId } = useMyTasks();
  const [prefs, setPrefs] = useLocalPreference<CalendarPrefs>("my-tasks:calendar", DEFAULT_PREFS);
  const scope: Scope = prefs.scope ?? "all";
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const openTask = useUIStore((s) => s.openTask);
  const openCreateTask = useUIStore((s) => s.openCreateTask);

  const visible = useMemo(() => (scope === "incomplete" ? tasks.filter((task) => !task.completed) : tasks), [tasks, scope]);

  const onTaskDrop = (taskId: ID, date: ISODate) => {
    const task = data.tasks[taskId];
    if (!task || task.dueDate === date) return;
    if (updateTask(taskId, { dueDate: date }).error) return;
    toast.success("Due date updated", dates.formatRelativeDate(date));
  };

  return (
    <TaskCalendar
      tasks={visible}
      className="flex-1"
      showProject
      onTaskClick={(task: Task) => openTask(task.id)}
      onDayClick={(date) => openCreateTask({ assigneeId: currentUserId, dueDate: date })}
      onTaskDrop={onTaskDrop}
      toolbarLeft={<SegmentedControl<Scope> items={SCOPE_ITEMS} value={scope} onChange={(next) => setPrefs({ scope: next })} size="sm" />}
      emptyHint={
        scope === "incomplete"
          ? "No open tasks are due this month. Click a day to add one."
          : "Nothing is due this month. Click a day to add a task, or drag tasks here from another month."
      }
    />
  );
}
