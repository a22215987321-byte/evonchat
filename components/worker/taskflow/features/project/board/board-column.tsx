"use client";

import { useT } from "@worker/lib/i18n";

import { useState, type FocusEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Diamond, Ellipsis, ListPlus, Pencil, Plus, ShieldCheck, Trash } from "lucide-react";
import type { ID, Section, Task, TaskType } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { CountBadge } from "@worker/components/ui/badge";
import { IconButton } from "@worker/components/ui/button";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { Menu, MenuItem, MenuSeparator } from "@worker/components/ui/menu";
import { DeleteSectionDialog, QuickAddTask } from "@worker/features/project/shared";
import { BoardCard, type CardMeta } from "@worker/features/project/board/board-card";
import type { BoardDnd } from "@worker/features/project/board/use-board-dnd";
import { cn } from "@worker/lib/utils";

export const COLUMN_WIDTH = 280;
export const COLLAPSED_COLUMN_WIDTH = 40;

export interface BoardColumnProps {
  section: Section;
  /** Position among the project's sections. */
  index: number;
  /** Number of sections in the project. */
  total: number;
  /** Tasks after filters/sort, in display order. */
  tasks: Task[];
  cardMeta: Map<ID, CardMeta>;
  collapsed: boolean;
  onToggleCollapse: () => void;
  openTaskId: ID | null;
  dnd: BoardDnd;
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** One Kanban column: header with inline rename + menu, scrolling card list, quick add. */
export function BoardColumn({ section, index, total, tasks, cardMeta, collapsed, onToggleCollapse, openTaskId, dnd }: BoardColumnProps) {
  const tr = useT();
  const renameSection = useWorkspaceStore((s) => s.renameSection);
  const moveSection = useWorkspaceStore((s) => s.moveSection);
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const [renameKey, setRenameKey] = useState(0);
  const [editingName, setEditingName] = useState(false);
  const [quickAddTop, setQuickAddTop] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const incomplete = tasks.reduce((n, t) => n + (t.completed ? 0 : 1), 0);
  const draggingSection = dnd.draggingSectionId === section.id;
  const over = dnd.overSectionId === section.id;
  const addTask = (type: TaskType) => openCreateTask({ projectId: section.projectId, sectionId: section.id, type });

  if (collapsed) {
    return (
      <div
        data-board-column=""
        data-dragging={draggingSection ? "true" : undefined}
        draggable
        {...dnd.columnHandleProps(section.id)}
        {...dnd.columnProps(section.id, { append: true })}
        className={cn(
          "flex h-full shrink-0 flex-col items-center rounded-lg border border-line bg-surface-muted/60 py-1.5 transition-[opacity,box-shadow]",
          over && "drag-over",
          draggingSection && "opacity-50",
        )}
        style={{ width: COLLAPSED_COLUMN_WIDTH }}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={`Expand ${section.name}`}
          title={tr("Expand column")}
          className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 rounded-md px-1 py-1 text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg focus-ring"
        >
          <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          <span className="min-h-0 flex-1 truncate text-xs font-semibold [writing-mode:vertical-rl]">{section.name}</span>
          <CountBadge count={incomplete} />
        </button>
      </div>
    );
  }

  // Track focus inside the inline rename so the header stops being draggable while typing
  // (a draggable ancestor swallows mouse text selection).
  const onHeaderFocus = (event: FocusEvent<HTMLElement>) => {
    if (isTextField(event.target)) setEditingName(true);
  };
  const onHeaderBlur = (event: FocusEvent<HTMLElement>) => {
    if (isTextField(event.target)) setEditingName(false);
  };

  // Insertion indexes ignore the card being dragged, so count "slots" the same way.
  const cards: ReactNode[] = [];
  let slot = 0;
  for (const task of tasks) {
    const dragging = dnd.draggingTaskId === task.id;
    const dropBefore = over && !dragging && dnd.insertIndex === slot;
    if (!dragging) slot += 1;
    cards.push(
      <BoardCard
        key={task.id}
        task={task}
        meta={cardMeta.get(task.id)}
        selected={openTaskId === task.id}
        dragging={dragging}
        dropBefore={dropBefore}
        dragProps={dnd.cardProps(task.id)}
      />,
    );
  }
  const dropAtEnd = over && slot > 0 && dnd.insertIndex !== null && dnd.insertIndex >= slot;
  const emptyTarget = over && slot === 0;

  return (
    <section
      data-board-column=""
      data-dragging={draggingSection ? "true" : undefined}
      aria-label={section.name}
      {...dnd.columnProps(section.id)}
      className={cn(
        "flex max-h-full shrink-0 flex-col rounded-lg border border-line bg-surface-muted/60 transition-opacity",
        draggingSection && "opacity-50",
      )}
      style={{ width: COLUMN_WIDTH }}
    >
      <header
        draggable={!editingName}
        {...dnd.columnHandleProps(section.id)}
        onFocus={onHeaderFocus}
        onBlur={onHeaderBlur}
        className={cn("flex h-10 shrink-0 items-center gap-1 pl-3 pr-1.5", !editingName && "cursor-grab active:cursor-grabbing")}
      >
        <InlineEdit
          key={renameKey}
          value={section.name}
          onCommit={(name) => renameSection(section.id, name)}
          autoEdit={renameKey > 0}
          placeholder={tr("Section name")}
          className="min-w-0 flex-1 truncate text-base font-semibold text-fg"
        />
        <CountBadge count={incomplete} className="mr-0.5" />
        <IconButton label={tr("Add task")} size="xs" onClick={() => setQuickAddTop(true)}>
          <Plus />
        </IconButton>
        <Menu
          placement="bottom-end"
          trigger={
            <IconButton label={tr("Section actions")} size="xs">
              <Ellipsis />
            </IconButton>
          }
        >
          <MenuItem icon={<Pencil />} onSelect={() => setRenameKey((k) => k + 1)}>
            {tr("Rename")}</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<ListPlus />} onSelect={() => addTask("task")}>
            {tr("Add task")}</MenuItem>
          <MenuItem icon={<ShieldCheck className="text-indigo-600" />} onSelect={() => addTask("approval")}>
            {tr("Add approval")}</MenuItem>
          <MenuItem icon={<Diamond className="text-emerald-600" />} onSelect={() => addTask("milestone")}>
            {tr("Add milestone")}</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<ArrowLeft />} disabled={index <= 0} onSelect={() => moveSection(section.id, index - 1)}>
            {tr("Move left")}</MenuItem>
          <MenuItem icon={<ArrowRight />} disabled={index >= total - 1} onSelect={() => moveSection(section.id, index + 1)}>
            {tr("Move right")}</MenuItem>
          <MenuItem icon={<ChevronLeft />} onSelect={onToggleCollapse}>
            {tr("Collapse column")}</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<Trash />} danger onSelect={() => setDeleting(true)}>
            {tr("Delete section")}</MenuItem>
        </Menu>
      </header>

      {quickAddTop ? (
        <div className="px-2 pb-2">
          <QuickAddTask variant="card" autoFocus projectId={section.projectId} sectionId={section.id} onCancel={() => setQuickAddTop(false)} />
        </div>
      ) : null}

      <div
        className={cn(
          "flex min-h-[88px] min-w-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden rounded-b-lg px-2 pb-2 transition-[background-color,box-shadow]",
          emptyTarget && "drag-over",
        )}
      >
        {cards}
        <div aria-hidden className={cn("h-0 shrink-0 -mb-2", dropAtEnd && "drop-indicator")} />
        {tasks.length === 0 ? (
          <p className={cn("rounded-md border border-dashed border-line py-4 text-center text-xs text-fg-faint", emptyTarget && "border-transparent text-primary")}>
            {emptyTarget ? "Drop here" : "No tasks"}
          </p>
        ) : null}
        <QuickAddTask variant="card" projectId={section.projectId} sectionId={section.id} className="shrink-0" />
      </div>

      {deleting ? <DeleteSectionDialog section={section} onClose={() => setDeleting(false)} /> : null}
    </section>
  );
}
