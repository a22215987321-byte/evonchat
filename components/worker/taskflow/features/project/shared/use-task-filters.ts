"use client";

import { useCallback, useMemo, useState } from "react";
import type { ID, Task, TaskPriority, TaskStatus, TaskType } from "@worker/types";
import { useLocalPreference } from "@worker/hooks";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { matchesQuery } from "@worker/lib/utils";

/** Special assignee id meaning "no assignee" inside `TaskFilters.assigneeIds`. */
export const UNASSIGNED_FILTER_ID = "__unassigned__";

export interface TaskFilters {
  search: string;
  assigneeIds: ID[];
  statuses: TaskStatus[];
  priorities: TaskPriority[];
  types: TaskType[];
  showCompleted: boolean;
}

export type TaskSortKey = "manual" | "dueDate" | "priority" | "createdAt" | "title" | "status" | "assignee";
export type TaskGroupKey = "section" | "status" | "priority" | "assignee" | "none" | "bucket" | "project";
export type SortDirection = "asc" | "desc";

export interface TaskFilterState {
  filters: TaskFilters;
  setFilters: (patch: Partial<TaskFilters>) => void;
  sort: { key: TaskSortKey; dir: SortDirection };
  setSort: (key: TaskSortKey, dir?: SortDirection) => void;
  group: TaskGroupKey;
  setGroup: (group: TaskGroupKey) => void;
  /** Applies search, filters and sort. Returns a new array. */
  apply: (tasks: Task[]) => Task[];
  /** Number of active filter facets (search excluded). */
  activeFilterCount: number;
  reset: () => void;
  isDefault: boolean;
}

interface PersistedPrefs {
  assigneeIds: ID[];
  statuses: TaskStatus[];
  priorities: TaskPriority[];
  types: TaskType[];
  showCompleted: boolean;
  sortKey: TaskSortKey;
  sortDir: SortDirection;
  group: TaskGroupKey;
}

export const SORT_LABELS: Record<TaskSortKey, string> = {
  manual: "Manual",
  dueDate: "Due date",
  priority: "Priority",
  createdAt: "Created",
  title: "Name",
  status: "Status",
  assignee: "Assignee",
};

export const GROUP_LABELS: Record<TaskGroupKey, string> = {
  section: "Section",
  status: "Status",
  priority: "Priority",
  assignee: "Assignee",
  none: "None",
  bucket: "My Tasks section",
  project: "Project",
};

const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
const STATUS_RANK: Record<TaskStatus, number> = { not_started: 0, in_progress: 1, blocked: 2, review: 3, done: 4 };

function compareNullable(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

/**
 * Filter / sort / group state for a task list, persisted per `scopeKey`
 * (search text is intentionally not persisted).
 */
export function useTaskFilters(
  scopeKey: string,
  options?: { defaultGroup?: TaskGroupKey; defaultSort?: TaskSortKey },
): TaskFilterState {
  const data = useWorkspaceData();
  const defaultGroup = options?.defaultGroup ?? "section";
  const defaultSort = options?.defaultSort ?? "manual";
  const defaults = useMemo<PersistedPrefs>(
    () => ({
      assigneeIds: [],
      statuses: [],
      priorities: [],
      types: [],
      showCompleted: true,
      sortKey: defaultSort,
      sortDir: "asc",
      group: defaultGroup,
    }),
    [defaultGroup, defaultSort],
  );
  const [prefs, setPrefs] = useLocalPreference<PersistedPrefs>(`taskview:${scopeKey}`, defaults);
  const [search, setSearch] = useState("");

  const filters = useMemo<TaskFilters>(
    () => ({
      search,
      assigneeIds: prefs.assigneeIds ?? [],
      statuses: prefs.statuses ?? [],
      priorities: prefs.priorities ?? [],
      types: prefs.types ?? [],
      showCompleted: prefs.showCompleted ?? true,
    }),
    [search, prefs],
  );

  const setFilters = useCallback(
    (patch: Partial<TaskFilters>) => {
      if (patch.search !== undefined) setSearch(patch.search);
      const { search: _ignored, ...rest } = patch;
      void _ignored;
      if (Object.keys(rest).length) setPrefs((prev) => ({ ...defaults, ...prev, ...rest }));
    },
    [setPrefs, defaults],
  );

  const setSort = useCallback(
    (key: TaskSortKey, dir?: SortDirection) => {
      setPrefs((prev) => ({ ...defaults, ...prev, sortKey: key, sortDir: dir ?? (prev.sortKey === key ? (prev.sortDir === "asc" ? "desc" : "asc") : "asc") }));
    },
    [setPrefs, defaults],
  );

  const setGroup = useCallback((group: TaskGroupKey) => setPrefs((prev) => ({ ...defaults, ...prev, group })), [setPrefs, defaults]);

  const reset = useCallback(() => {
    setSearch("");
    setPrefs(defaults);
  }, [setPrefs, defaults]);

  const sortKey = prefs.sortKey ?? defaultSort;
  const sortDir = prefs.sortDir ?? "asc";
  const group = prefs.group ?? defaultGroup;
  const users = data.users;

  const apply = useCallback(
    (tasks: Task[]): Task[] => {
      const { assigneeIds, statuses, priorities, types, showCompleted } = filters;
      const q = filters.search.trim();
      const filtered = tasks.filter((task) => {
        if (!showCompleted && task.completed) return false;
        if (q && !matchesQuery(task.title, q) && !matchesQuery(task.description, q)) return false;
        if (assigneeIds.length) {
          const key = task.assigneeId ?? UNASSIGNED_FILTER_ID;
          if (!assigneeIds.includes(key)) return false;
        }
        if (statuses.length && !statuses.includes(task.status)) return false;
        if (priorities.length && !priorities.includes(task.priority)) return false;
        if (types.length && !types.includes(task.type)) return false;
        return true;
      });
      const direction = sortDir === "asc" ? 1 : -1;
      const compare = (a: Task, b: Task): number => {
        switch (sortKey) {
          case "dueDate":
            return compareNullable(a.dueDate, b.dueDate);
          case "priority":
            return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          case "createdAt":
            return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
          case "title":
            return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
          case "status":
            return STATUS_RANK[a.status] - STATUS_RANK[b.status];
          case "assignee":
            return compareNullable(a.assigneeId ? (users[a.assigneeId]?.name ?? "") : null, b.assigneeId ? (users[b.assigneeId]?.name ?? "") : null);
          case "manual":
          default:
            return a.order - b.order;
        }
      };
      // Stable sort: fall back to the original index.
      return filtered
        .map((task, index) => ({ task, index }))
        .sort((x, y) => {
          const c = compare(x.task, y.task) * direction;
          return c !== 0 ? c : x.index - y.index;
        })
        .map((x) => x.task);
    },
    [filters, sortKey, sortDir, users],
  );

  const activeFilterCount =
    (filters.assigneeIds.length ? 1 : 0) +
    (filters.statuses.length ? 1 : 0) +
    (filters.priorities.length ? 1 : 0) +
    (filters.types.length ? 1 : 0) +
    (filters.showCompleted ? 0 : 1);

  const isDefault = activeFilterCount === 0 && !search && sortKey === defaultSort && sortDir === "asc" && group === defaultGroup;

  return {
    filters,
    setFilters,
    sort: { key: sortKey, dir: sortDir },
    setSort,
    group,
    setGroup,
    apply,
    activeFilterCount,
    reset,
    isDefault,
  };
}
