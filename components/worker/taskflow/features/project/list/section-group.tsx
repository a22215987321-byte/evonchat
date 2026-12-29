"use client";

import { useT } from "@worker/lib/i18n";

import type { HTMLAttributes, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { CustomField, ID, Section, Task } from "@worker/types";
import { useUIStore } from "@worker/store/ui-store";
import { cn } from "@worker/lib/utils";
import type { TaskGroup } from "@worker/features/project/shared/group-tasks";
import { QuickAddTask } from "@worker/features/project/shared/quick-add-task";
import { SectionHeader } from "@worker/features/project/shared/section-header";
import { TITLE_INDENT, TITLE_TEXT_INDENT } from "@worker/features/project/list/list-header";
import { TaskRow, rowIndicators, type RowMeta } from "@worker/features/project/list/task-row";
import { sectionKey, type ListDnd } from "@worker/features/project/list/use-list-dnd";

interface RowsProps {
  fields: CustomField[];
  columns: string;
  rowMeta: RowMeta;
  tasksById: Record<ID, Task>;
}

// ---------------------------------------------------------------------------
// Plain group header (status / priority / assignee / none groupings)
// ---------------------------------------------------------------------------

export interface GroupHeaderProps {
  label: string;
  /** Incomplete tasks; shown as the number. */
  count: number;
  /** All tasks; shown as "/total" when it differs from `count`. */
  total: number;
  leading?: ReactNode;
  collapsed: boolean;
  onToggle: () => void;
}

/** 36px heading with a collapse toggle, optional dot/avatar, label and count. */
export function GroupHeader({ label, count, total, leading, collapsed, onToggle }: GroupHeaderProps) {
  const tr = useT();
  return (
    <div className="flex h-9 items-center gap-1 border-b border-line bg-surface-muted/60 pl-1 pr-2 text-base">
      <span aria-hidden className="size-5 shrink-0" />
      <button
        type="button"
        aria-label={tr(collapsed ? "Expand {name}" : "Collapse {name}", { name: label })}
        aria-expanded={!collapsed}
        onClick={onToggle}
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-muted hover:bg-surface-hover hover:text-fg focus-ring"
      >
        <ChevronRight className={cn("size-3.5 transition-transform", !collapsed && "rotate-90")} />
      </button>
      {leading ? <span className="inline-flex shrink-0 items-center px-0.5">{leading}</span> : null}
      <span className="min-w-0 truncate px-1 font-semibold text-fg">{label}</span>
      <span className="text-xs tabular-nums text-fg-muted" title={`${count} incomplete of ${total} task${total === 1 ? "" : "s"}`}>
        {count}
        {total !== count ? <span className="text-fg-faint">/{total}</span> : null}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Non-section grouping: header + rows, no DnD, no quick add
// ---------------------------------------------------------------------------

export interface PlainGroupProps extends RowsProps {
  group: TaskGroup;
  leading?: ReactNode;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function PlainGroup({ group, leading, collapsed, onToggleCollapse, fields, columns, rowMeta, tasksById }: PlainGroupProps) {
  const incomplete = group.tasks.reduce((sum, task) => (task.completed ? sum : sum + 1), 0);
  return (
    <section aria-label={group.label}>
      <div className="sticky top-8 z-[5] bg-surface">
        <GroupHeader label={group.label} count={incomplete} total={group.tasks.length} leading={leading} collapsed={collapsed} onToggle={onToggleCollapse} />
      </div>
      {!collapsed ? (
        <div role="rowgroup">
          {group.tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              fields={fields}
              columns={columns}
              {...rowIndicators(task, rowMeta, tasksById)}
              draggable={false}
              dragging={false}
              dropIndicator={false}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section grouping: SectionHeader + droppable body + quick add
// ---------------------------------------------------------------------------

export interface SectionGroupProps extends RowsProps {
  projectId: ID;
  group: TaskGroup;
  /** `null` for the synthetic "No section" group. */
  section: Section | null;
  /** Position among the project's sections (drop target for section reordering). */
  sectionIndex: number;
  /** Counts over every task in the section, not just the visible ones. */
  counts: { incomplete: number; total: number };
  /** True when search/filters may be hiding tasks. */
  filtered: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  autoRename?: boolean;
  dnd: ListDnd;
}

export function SectionGroup({
  projectId,
  group,
  section,
  sectionIndex,
  counts,
  filtered,
  collapsed,
  onToggleCollapse,
  autoRename,
  dnd,
  fields,
  columns,
  rowMeta,
  tasksById,
}: SectionGroupProps) {
  const tr = useT();
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const sectionId = section?.id ?? null;
  const key = sectionKey(sectionId);
  const label = section?.name ?? tr("No section");

  const dragHandleProps: HTMLAttributes<HTMLElement> | undefined =
    dnd.enabled && section
      ? {
          draggable: true,
          onDragStart: (event) => dnd.section.onDragStart(event, section.id),
          onDragEnd: dnd.section.onDragEnd,
        }
      : undefined;

  const rows = dnd.draggingTaskId ? group.tasks.filter((task) => task.id !== dnd.draggingTaskId) : group.tasks;
  const bodyOver = dnd.overBodyKey === key && dnd.insertIndex !== null;
  const indicatorTaskId = bodyOver && dnd.insertIndex !== null && dnd.insertIndex < rows.length ? rows[dnd.insertIndex].id : null;
  const indicatorAtEnd = bodyOver && dnd.insertIndex !== null && dnd.insertIndex >= rows.length && rows.length > 0;
  const bodyEmpty = rows.length === 0;
  const headerOver = dnd.overHeaderKey === key;

  const emptyText = tr(filtered && counts.total > 0 ? "No tasks match the current filters" : "No tasks yet — add one or drop a task here");

  return (
    <section id={section ? `list-section-${section.id}` : undefined} aria-label={label}>
      <div
        data-section-header
        data-section-key={key}
        data-section-index={sectionIndex}
        onDragOver={dnd.enabled ? dnd.header.onDragOver : undefined}
        onDrop={dnd.enabled ? dnd.header.onDrop : undefined}
        onDragLeave={dnd.enabled ? dnd.header.onDragLeave : undefined}
        className={cn("sticky top-8 z-[5] bg-surface transition-opacity", dnd.draggingSectionId === sectionId && "opacity-40", headerOver && "drag-over")}
      >
        {section ? (
          <SectionHeader
            section={section}
            count={counts.incomplete}
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            dragHandleProps={dragHandleProps}
            onAddTask={(type) => openCreateTask({ projectId, sectionId: section.id, type })}
            autoRename={autoRename}
            extra={
              counts.total !== counts.incomplete ? (
                <span className="text-xs tabular-nums text-fg-faint" title={`${counts.incomplete} incomplete of ${counts.total} tasks`}>
                  /{counts.total}
                </span>
              ) : null
            }
          />
        ) : (
          <GroupHeader label={label} count={counts.incomplete} total={counts.total} collapsed={collapsed} onToggle={onToggleCollapse} />
        )}
      </div>
      {!collapsed ? (
        <div
          role="rowgroup"
          data-section-key={key}
          onDragOver={dnd.enabled ? dnd.body.onDragOver : undefined}
          onDrop={dnd.enabled ? dnd.body.onDrop : undefined}
          onDragLeave={dnd.enabled ? dnd.body.onDragLeave : undefined}
          className={cn(bodyOver && bodyEmpty && "drag-over")}
        >
          {group.tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              fields={fields}
              columns={columns}
              {...rowIndicators(task, rowMeta, tasksById)}
              draggable={dnd.enabled}
              dragging={dnd.draggingTaskId === task.id}
              dropIndicator={indicatorTaskId === task.id}
              onDragStart={dnd.task.onDragStart}
              onDragEnd={dnd.task.onDragEnd}
            />
          ))}
          {group.tasks.length === 0 ? (
            <div role="row" className="flex h-9 items-center border-b border-line-subtle text-sm text-fg-faint" style={{ paddingLeft: TITLE_TEXT_INDENT }}>
              <span role="gridcell">{emptyText}</span>
            </div>
          ) : null}
          <div className={cn(indicatorAtEnd && "drop-indicator")}>
            <QuickAddTask projectId={projectId} sectionId={sectionId} variant="row" indent={TITLE_INDENT} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
