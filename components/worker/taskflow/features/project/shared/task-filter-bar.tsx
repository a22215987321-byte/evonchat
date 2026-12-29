"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ListFilter, Rows3, X } from "lucide-react";
import type { TaskPriority, TaskStatus, TaskType } from "@worker/types";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from "@worker/types";
import { TASK_PRIORITY_META, TASK_STATUS_META, TASK_TYPE_META } from "@worker/lib/constants";
import { selectUsers } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { Avatar } from "@worker/components/ui/avatar";
import { CountBadge } from "@worker/components/ui/badge";
import { Button } from "@worker/components/ui/button";
import { Checkbox, Switch } from "@worker/components/ui/checkbox";
import { SearchInput } from "@worker/components/ui/input";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@worker/components/ui/menu";
import { Popover } from "@worker/components/ui/popover";
import { TaskTypeIcon } from "@worker/components/task/task-primitives";
import { Toolbar } from "@worker/components/layout/page-header";
import { cn } from "@worker/lib/utils";
import {
  GROUP_LABELS,
  SORT_LABELS,
  UNASSIGNED_FILTER_ID,
  type TaskFilterState,
  type TaskGroupKey,
  type TaskSortKey,
} from "@worker/features/project/shared/use-task-filters";

export interface TaskFilterBarProps {
  state: TaskFilterState;
  groupOptions?: TaskGroupKey[];
  sortOptions?: TaskSortKey[];
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
  searchPlaceholder?: string;
}

const DEFAULT_SORTS: TaskSortKey[] = ["manual", "dueDate", "priority", "createdAt", "title", "status", "assignee"];

/** Search + Filter + Sort + Group toolbar for any task list. */
export function TaskFilterBar({ state, groupOptions = [], sortOptions = DEFAULT_SORTS, left, right, className, searchPlaceholder = "Search tasks…" }: TaskFilterBarProps) {
  const tr = useT();
  const { filters, setFilters, sort, setSort, group, setGroup, activeFilterCount, reset } = state;
  const data = useWorkspaceData();
  const users = useMemo(() => selectUsers(data), [data]);

  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  for (const id of filters.assigneeIds) {
    chips.push({
      key: `a:${id}`,
      label: id === UNASSIGNED_FILTER_ID ? tr("Unassigned") : (data.users[id]?.name ?? tr("Unknown")),
      onRemove: () => setFilters({ assigneeIds: filters.assigneeIds.filter((v) => v !== id) }),
    });
  }
  for (const s of filters.statuses) chips.push({ key: `s:${s}`, label: tr(TASK_STATUS_META[s].label), onRemove: () => setFilters({ statuses: filters.statuses.filter((v) => v !== s) }) });
  for (const p of filters.priorities) chips.push({ key: `p:${p}`, label: tr(TASK_PRIORITY_META[p].label), onRemove: () => setFilters({ priorities: filters.priorities.filter((v) => v !== p) }) });
  for (const t of filters.types) chips.push({ key: `t:${t}`, label: tr(TASK_TYPE_META[t].label), onRemove: () => setFilters({ types: filters.types.filter((v) => v !== t) }) });
  if (!filters.showCompleted) chips.push({ key: "completed", label: tr("Hide completed"), onRemove: () => setFilters({ showCompleted: true }) });

  return (
    <div className={cn("sticky top-0 z-10 bg-surface", className)}>
      <Toolbar right={right}>
        {left}
        <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder={tr(searchPlaceholder)} className="w-52" aria-label={tr("Search tasks")} />
        <Popover
          placement="bottom-start"
          trigger={
            <Button variant={activeFilterCount ? "secondary" : "ghost"} size="sm" icon={<ListFilter />} aria-label={tr("Filter tasks")}>
              {tr("Filter")}{activeFilterCount ? <CountBadge count={activeFilterCount} active /> : null}
            </Button>
          }
          className="w-72"
        >
          <div className="max-h-[70vh] overflow-y-auto p-3">
            <FilterGroup title={tr("Assignee")}>
              <FilterCheck
                checked={filters.assigneeIds.includes(UNASSIGNED_FILTER_ID)}
                onChange={() => setFilters({ assigneeIds: toggle(filters.assigneeIds, UNASSIGNED_FILTER_ID) })}
                label={
                  <span className="inline-flex items-center gap-2">
                    <Avatar user={null} size="sm" /> {tr("Unassigned")}</span>
                }
              />
              {users.map((user) => (
                <FilterCheck
                  key={user.id}
                  checked={filters.assigneeIds.includes(user.id)}
                  onChange={() => setFilters({ assigneeIds: toggle(filters.assigneeIds, user.id) })}
                  label={
                    <span className="inline-flex items-center gap-2">
                      <Avatar user={user} size="sm" /> {user.name}
                    </span>
                  }
                />
              ))}
            </FilterGroup>
            <FilterGroup title={tr("Status")}>
              {TASK_STATUSES.map((status: TaskStatus) => (
                <FilterCheck
                  key={status}
                  checked={filters.statuses.includes(status)}
                  onChange={() => setFilters({ statuses: toggle(filters.statuses, status) })}
                  label={
                    <span className="inline-flex items-center gap-2">
                      <span className={cn("size-2 rounded-full", TASK_STATUS_META[status].dot)} /> {tr(TASK_STATUS_META[status].label)}
                    </span>
                  }
                />
              ))}
            </FilterGroup>
            <FilterGroup title={tr("Priority")}>
              {[...TASK_PRIORITIES].reverse().map((priority: TaskPriority) => (
                <FilterCheck
                  key={priority}
                  checked={filters.priorities.includes(priority)}
                  onChange={() => setFilters({ priorities: toggle(filters.priorities, priority) })}
                  label={
                    <span className="inline-flex items-center gap-2">
                      <span className={cn("size-2 rounded-full", TASK_PRIORITY_META[priority].dot)} /> {tr(TASK_PRIORITY_META[priority].label)}
                    </span>
                  }
                />
              ))}
            </FilterGroup>
            <FilterGroup title={tr("Type")}>
              {TASK_TYPES.map((type: TaskType) => (
                <FilterCheck
                  key={type}
                  checked={filters.types.includes(type)}
                  onChange={() => setFilters({ types: toggle(filters.types, type) })}
                  label={
                    <span className="inline-flex items-center gap-2">
                      <TaskTypeIcon type={type} /> {tr(TASK_TYPE_META[type].label)}
                    </span>
                  }
                />
              ))}
            </FilterGroup>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
              <span className="text-sm text-fg">{tr("Show completed tasks")}</span>
              <Switch size="sm" checked={filters.showCompleted} onChange={(showCompleted) => setFilters({ showCompleted })} label={tr("Show completed tasks")} />
            </div>
            <div className="mt-3 flex justify-end">
              <Button variant="ghost" size="xs" onClick={reset} disabled={!activeFilterCount && !filters.search}>
                {tr("Clear filters")}</Button>
            </div>
          </div>
        </Popover>
        <Menu
          trigger={
            <Button variant={sort.key !== "manual" ? "secondary" : "ghost"} size="sm" icon={<ArrowUpDown />} aria-label={tr("Sort tasks")}>
              {tr(sort.key === "manual" ? "Sort" : SORT_LABELS[sort.key])}
              {sort.key !== "manual" ? (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : null}
            </Button>
          }
        >
          <MenuLabel>{tr("Sort by")}</MenuLabel>
          {sortOptions.map((key) => (
            <MenuItem key={key} selected={sort.key === key} onSelect={() => setSort(key, sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : "asc")}>
              {tr(SORT_LABELS[key])}
              {sort.key === key ? <span className="ml-1 text-xs text-fg-muted">({sort.dir === "asc" ? tr("ascending") : tr("descending")})</span> : null}
            </MenuItem>
          ))}
          {sort.key !== "manual" ? (
            <>
              <MenuSeparator />
              <MenuItem icon={sort.dir === "asc" ? <ArrowDown /> : <ArrowUp />} onSelect={() => setSort(sort.key, sort.dir === "asc" ? "desc" : "asc")}>
                {sort.dir === "asc" ? tr("Sort descending") : tr("Sort ascending")}
              </MenuItem>
            </>
          ) : null}
        </Menu>
        {groupOptions.length > 1 ? (
          <Menu
            trigger={
              <Button variant="ghost" size="sm" icon={<Rows3 />} aria-label={tr("Group tasks")}>
                {tr("Group:")}{" "}{tr(GROUP_LABELS[group])}
              </Button>
            }
          >
            <MenuLabel>{tr("Group by")}</MenuLabel>
            {groupOptions.map((key) => (
              <MenuItem key={key} selected={group === key} onSelect={() => setGroup(key)}>
                {tr(GROUP_LABELS[key])}
              </MenuItem>
            ))}
          </Menu>
        ) : null}
      </Toolbar>
      {chips.length ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-6 py-1.5">
          {chips.map((chip) => (
            <span key={chip.key} className="inline-flex h-6 items-center gap-1 rounded-sm bg-primary-soft pl-2 pr-1 text-xs font-medium text-primary">
              {chip.label}
              <button type="button" aria-label={tr("Remove filter {name}", { name: chip.label })} onClick={chip.onRemove} className="rounded-xs p-0.5 hover:bg-primary/10">
                <X className="size-3" />
              </button>
            </span>
          ))}
          <button type="button" onClick={reset} className="ml-1 text-xs text-fg-muted hover:text-fg hover:underline">
            {tr("Clear all")}</button>
        </div>
      ) : null}
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <p className="mb-1 text-2xs font-semibold uppercase tracking-wide text-fg-faint">{title}</p>
      <div className="flex flex-col">{children}</div>
    </div>
  );
}

function FilterCheck({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: ReactNode }) {
  return (
    <label className="flex h-7 cursor-pointer items-center gap-2 rounded-sm px-1 text-sm text-fg hover:bg-surface-hover">
      <Checkbox size="sm" checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}
