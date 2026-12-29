"use client";

import { useMemo } from "react";
import type { ID, MyTasksSection, Task, User, WorkspaceData } from "@worker/types";
import { MY_TASKS_SECTIONS } from "@worker/types";
import { selectMyTasks } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";

export interface MyTasksData {
  data: WorkspaceData;
  /** The current user (undefined only for a corrupt snapshot). */
  me: User | undefined;
  currentUserId: ID;
  /** Every task assigned to the current user, sorted by My Tasks order. */
  tasks: Task[];
  openCount: number;
}

/** Shared derived data for every My Tasks view. */
export function useMyTasks(): MyTasksData {
  const data = useWorkspaceData();
  const tasks = useMemo(() => selectMyTasks(data), [data]);
  const openCount = useMemo(() => tasks.filter((task) => !task.completed).length, [tasks]);
  return { data, me: data.users[data.currentUserId], currentUserId: data.currentUserId, tasks, openCount };
}

/** Stable sort by `myTasksOrder` (the manual order of the My Tasks views). */
export function sortByMyTasksOrder(tasks: Task[], direction: 1 | -1 = 1): Task[] {
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => (a.task.myTasksOrder - b.task.myTasksOrder) * direction || a.index - b.index)
    .map((entry) => entry.task);
}

/** Splits tasks into the five My Tasks buckets (keeps the incoming order). */
export function bucketTasks(tasks: Task[]): Record<MyTasksSection, Task[]> {
  const buckets = Object.fromEntries(MY_TASKS_SECTIONS.map((bucket) => [bucket, [] as Task[]])) as Record<MyTasksSection, Task[]>;
  for (const task of tasks) buckets[task.myTasksSection].push(task);
  return buckets;
}
