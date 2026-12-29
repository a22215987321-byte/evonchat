"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type DragEvent } from "react";
import { ChevronRight, CircleCheck, Ellipsis, Inbox, ListPlus, Plus } from "lucide-react";
import type { MyTasksSection } from "@worker/types";
import { useLocalPreference } from "@worker/hooks";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Menu, MenuItem } from "@worker/components/ui/menu";
import { EmptyState } from "@worker/components/ui/misc";
import { useTaskFilters, type TaskGroupKey, type TaskSortKey } from "@worker/features/project/shared/use-task-filters";
import { groupTasks, type TaskGroup } from "@worker/features/project/shared/group-tasks";
import { TaskFilterBar } from "@worker/features/project/shared/task-filter-bar";
import { QuickAddTask } from "@worker/features/project/shared/quick-add-task";
import { TASK_MIME, computeInsertIndex, getDragData, hasDragType, useDragState } from "@worker/features/project/shared/dnd";
import { MY_TASKS_GRID, MY_TASKS_MIN_WIDTH, MyTaskRow } from "@worker/features/my-tasks/task-row";
import { sortByMyTasksOrder, useMyTasks } from "@worker/features/my-tasks/use-my-tasks";
import { cn } from "@worker/lib/utils";

const GROUP_OPTIONS: TaskGroupKey[] = ["bucket", "project", "status", "priority", "none"];
const SORT_OPTIONS: TaskSortKey[] = ["manual", "dueDate", "priority", "createdAt", "title", "status"];
const NO_COLLAPSED: Record<string, boolean> = {};
/** Left inset so the quick-add input starts near the task titles. */
const QUICK_ADD_INDENT = 30;

/** My Tasks list: filterable, groupable table with drag-and-drop between buckets. */
export function MyTasksListView() {
  const tr = useT();
  const { data, tasks, currentUserId } = useMyTasks();
  const filters = useTaskFilters("my-tasks:list", { defaultGroup: "bucket" });
  const [collapsed, setCollapsed] = useLocalPreference<Record<string, boolean>>("my-tasks:list:collapsed", NO_COLLAPSED);
  const moveTaskInMyTasks = useWorkspaceStore((s) => s.moveTaskInMyTasks);
  const setTaskCompleted = useWorkspaceStore((s) => s.setTaskCompleted);
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const drag = useDragState();
  /** Bucket whose quick-add row is open (via the header actions); the nonce remounts it. */
  const [quickAdd, setQuickAdd] = useState<{ bucket: MyTasksSection; nonce: number } | null>(null);

  const { apply, group, sort } = filters;
  const { groups, matchCount } = useMemo(() => {
    const applied = apply(tasks);
    const grouped = groupTasks(applied, group, data);
    if (sort.key !== "manual") return { groups: grouped, matchCount: applied.length };
    const direction = sort.dir === "asc" ? 1 : -1;
    return { groups: grouped.map((g) => ({ ...g, tasks: sortByMyTasksOrder(g.tasks, direction) })), matchCount: applied.length };
  }, [apply, group, sort.key, sort.dir, tasks, data]);

  const dndEnabled = group === "bucket" && sort.key === "manual";
  const filtersActive = filters.activeFilterCount > 0 || filters.filters.search.trim().length > 0;

  const toggleCollapsed = (key: string) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  const completeAll = (target: TaskGroup) => {
    const incomplete = target.tasks.filter((task) => !task.completed);
    for (const task of incomplete) setTaskCompleted(task.id, true);
    if (incomplete.length) toast.success(`${incomplete.length} task${incomplete.length === 1 ? "" : "s"} completed`, target.label);
  };

  const openQuickAdd = (bucket: MyTasksSection) => {
    setCollapsed((prev) => (prev[`bucket:${bucket}`] ? { ...prev, [`bucket:${bucket}`]: false } : prev));
    setQuickAdd((prev) => ({ bucket, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const onGroupDragOver = (event: DragEvent<HTMLDivElement>, target: TaskGroup) => {
    if (!dndEnabled || !target.bucket || !hasDragType(event, TASK_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const index = collapsed[target.key] ? target.tasks.length : computeInsertIndex(event.currentTarget, event.clientY, "[data-task-row]");
    if (drag.overKey !== target.key || drag.insertIndex !== index) drag.setOver(target.key, index);
  };

  const onGroupDragLeave = (event: DragEvent<HTMLDivElement>, target: TaskGroup) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (drag.overKey === target.key) drag.setOver(null, null);
  };

  const onGroupDrop = (event: DragEvent<HTMLDivElement>, target: TaskGroup) => {
    if (!dndEnabled || !target.bucket) return;
    const taskId = getDragData(event, TASK_MIME);
    if (!taskId) return;
    event.preventDefault();
    const index = drag.overKey === target.key && drag.insertIndex !== null ? drag.insertIndex : target.tasks.length;
    drag.clear();
    moveTaskInMyTasks(taskId, target.bucket, index);
  };

  let body: React.ReactNode;
  if (tasks.length === 0 && group !== "bucket") {
    body = (
      <EmptyState
        icon={<Inbox />}
        title={tr("No tasks assigned to you")}
        description={tr("Tasks assigned to you from any project show up here.")}
        action={
          <Button variant="primary" size="sm" icon={<Plus />} onClick={() => openCreateTask({ assigneeId: currentUserId })}>
            {tr("Add task")}</Button>
        }
      />
    );
  } else if (matchCount === 0 && filtersActive) {
    body = (
      <EmptyState
        icon={<Inbox />}
        title={tr("No tasks match your filters")}
        description={tr("Try a different search or clear the active filters.")}
        action={
          <Button variant="outline" size="sm" onClick={filters.reset}>
            {tr("Clear filters")}</Button>
        }
      />
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <div className={cn("worker-my-tasks-table", MY_TASKS_MIN_WIDTH)}>
          <div className={cn("worker-my-tasks-columns grid h-8 items-center border-b border-line bg-surface text-xs font-medium text-fg-muted", MY_TASKS_GRID)} role="row">
            <div className="pl-[52px]">{tr("Name")}</div>
            <div className="px-2">{tr("Due date")}</div>
            <div className="px-2">{tr("Project")}</div>
            <div className="px-2">{tr("Priority")}</div>
            <div className="px-2">{tr("Status")}</div>
            <div />
          </div>
          {groups.map((g) => {
            const bucket = g.bucket;
            const isCollapsed = Boolean(collapsed[g.key]);
            const isOver = dndEnabled && drag.overKey === g.key;
            return (
              <div
                key={g.key}
                data-group={g.key}
                onDragOver={(event) => onGroupDragOver(event, g)}
                onDragLeave={(event) => onGroupDragLeave(event, g)}
                onDrop={(event) => onGroupDrop(event, g)}
                className={cn("transition-colors", isOver && "drag-over")}
              >
                {group !== "none" ? (
                  <GroupHeader
                    group={g}
                    collapsed={isCollapsed}
                    onToggle={() => toggleCollapsed(g.key)}
                    onAddTask={bucket ? () => openQuickAdd(bucket) : undefined}
                    onCompleteAll={bucket ? () => completeAll(g) : undefined}
                  />
                ) : null}
                {!isCollapsed ? (
                  <div>
                    {g.tasks.map((task, index) => (
                      <MyTaskRow
                        key={task.id}
                        task={task}
                        draggable={dndEnabled}
                        dragging={drag.draggingId === task.id}
                        dropIndicator={isOver && drag.insertIndex === index}
                        onDragStart={drag.setDragging}
                        onDragEnd={drag.clear}
                      />
                    ))}
                    {g.tasks.length === 0 && !bucket ? <p className="flex h-9 items-center px-6 text-sm text-fg-faint">{tr("No tasks")}</p> : null}
                    {bucket ? (
                      <QuickAddTask
                        key={quickAdd?.bucket === bucket ? quickAdd.nonce : 0}
                        projectId={null}
                        sectionId={null}
                        variant="row"
                        assigneeId={currentUserId}
                        myTasksSection={bucket}
                        autoFocus={quickAdd?.bucket === bucket}
                        onCancel={() => setQuickAdd((prev) => (prev?.bucket === bucket ? null : prev))}
                        indent={QUICK_ADD_INDENT}
                        className={cn(isOver && drag.insertIndex === g.tasks.length && "drop-indicator")}
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TaskFilterBar
        state={filters}
        groupOptions={GROUP_OPTIONS}
        sortOptions={SORT_OPTIONS}
        searchPlaceholder={tr("Search my tasks…")}
        right={
          <span className="text-xs tabular-nums text-fg-muted">
            {matchCount} {tr("of")}{" "}{tasks.length}
          </span>
        }
      />
      {body}
    </div>
  );
}

interface GroupHeaderProps {
  group: TaskGroup;
  collapsed: boolean;
  onToggle: () => void;
  onAddTask?: () => void;
  onCompleteAll?: () => void;
}

/** 36px collapsible group heading (bucket / project / status / priority). */
function GroupHeader({ group, collapsed, onToggle, onAddTask, onCompleteAll }: GroupHeaderProps) {
  const tr = useT();
  const groupLabel = /^(bucket|status|priority):/.test(group.key) || group.key === "project:none" || group.key === "all" ? tr(group.label) : group.label;
  const incomplete = group.tasks.filter((task) => !task.completed).length;
  return (
    <div className="group/section flex h-9 items-center gap-1 border-b border-line bg-surface-muted/60 pl-2 pr-2 text-base">
      <button
        type="button"
        aria-label={tr(collapsed ? "Expand {name}" : "Collapse {name}", { name: groupLabel })}
        aria-expanded={!collapsed}
        onClick={onToggle}
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-ring"
      >
        <ChevronRight className={cn("size-3.5 transition-transform", !collapsed && "rotate-90")} />
      </button>
      {group.color ? <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: group.color }} /> : null}
      {group.dot ? <span aria-hidden className={cn("size-2 shrink-0 rounded-full", group.dot)} /> : null}
      <span className="truncate font-semibold text-fg">{groupLabel}</span>
      <span className="ml-1 text-xs tabular-nums text-fg-muted" title={tr("{count} incomplete", { count: incomplete })}>
        {group.tasks.length}
      </span>
      {onAddTask || onCompleteAll ? (
        <span className="ml-auto flex items-center gap-0.5 opacity-0 transition-opacity group-hover/section:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100">
          {onAddTask ? (
            <IconButton label={tr("Add task")} size="xs" onClick={onAddTask}>
              <Plus />
            </IconButton>
          ) : null}
          <Menu
            placement="bottom-end"
            trigger={
              <IconButton label={tr("{name} actions", { name: groupLabel })} size="xs">
                <Ellipsis />
              </IconButton>
            }
          >
            {onAddTask ? (
              <MenuItem icon={<ListPlus />} onSelect={onAddTask}>
                {tr("Add task")}</MenuItem>
            ) : null}
            {onCompleteAll ? (
              <MenuItem icon={<CircleCheck />} disabled={incomplete === 0} onSelect={onCompleteAll}>
                {tr("Mark all complete")}</MenuItem>
            ) : null}
          </Menu>
        </span>
      ) : null}
    </div>
  );
}
