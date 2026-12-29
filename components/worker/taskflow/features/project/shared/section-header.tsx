"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Diamond, Ellipsis, GripVertical, ListPlus, Pencil, Plus, ShieldCheck, Trash } from "lucide-react";
import type { ID, Section, TaskType } from "@worker/types";
import { selectSectionsForProject, selectTasksForSection } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { DropdownSelect, Menu, MenuItem, MenuSeparator } from "@worker/components/ui/menu";
import { cn } from "@worker/lib/utils";

export interface SectionHeaderProps {
  section: Section;
  /** Displayed count (e.g. incomplete tasks). */
  count: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  /** Spread onto the drag handle (draggable, onDragStart, …). */
  dragHandleProps?: HTMLAttributes<HTMLElement>;
  onAddTask?: (type: TaskType) => void;
  extra?: ReactNode;
  className?: string;
  /** Start in rename mode (right after creating the section). */
  autoRename?: boolean;
}

/**
 * 36px section heading used by the list view (and reusable elsewhere):
 * collapse toggle, drag handle, inline rename, count, hover actions and a
 * menu with add/move/delete.
 */
export function SectionHeader({ section, count, collapsed, onToggleCollapse, dragHandleProps, onAddTask, extra, className, autoRename }: SectionHeaderProps) {
  const tr = useT();
  const renameSection = useWorkspaceStore((s) => s.renameSection);
  const moveSection = useWorkspaceStore((s) => s.moveSection);
  const data = useWorkspaceData();
  const siblings = useMemo(() => selectSectionsForProject(data, section.projectId), [data, section.projectId]);
  const index = siblings.findIndex((s) => s.id === section.id);
  const [renameKey, setRenameKey] = useState(0);
  const [deleting, setDeleting] = useState(false);

  return (
    <div
      className={cn(
        "group/section flex h-9 items-center gap-1 border-b border-line bg-surface-muted/60 pl-1 pr-2 text-base",
        className,
      )}
    >
      <span
        {...dragHandleProps}
        className={cn("inline-flex size-5 shrink-0 cursor-grab items-center justify-center text-fg-faint opacity-0 transition-opacity group-hover/section:opacity-100 active:cursor-grabbing", !dragHandleProps && "invisible")}
        aria-label={tr("Drag section")}
        title={tr("Drag to reorder")}
      >
        <GripVertical className="size-3.5" />
      </span>
      <button
        type="button"
        aria-label={collapsed ? "Expand section" : "Collapse section"}
        aria-expanded={!collapsed}
        onClick={onToggleCollapse}
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-fg-muted hover:bg-surface-hover hover:text-fg focus-ring"
      >
        <ChevronRight className={cn("size-3.5 transition-transform", !collapsed && "rotate-90")} />
      </button>
      <InlineEdit
        key={renameKey}
        value={section.name}
        onCommit={(name) => renameSection(section.id, name)}
        autoEdit={autoRename || renameKey > 0}
        className="min-w-0 max-w-xs truncate font-semibold text-fg"
        placeholder={tr("Section name")}
      />
      <span className="ml-1 text-xs tabular-nums text-fg-muted">{count}</span>
      {extra}
      <span className="ml-auto flex items-center gap-0.5 opacity-0 transition-opacity group-hover/section:opacity-100 focus-within:opacity-100">
        {onAddTask ? (
          <IconButton label={tr("Add task")} size="xs" onClick={() => onAddTask("task")}>
            <Plus />
          </IconButton>
        ) : null}
        <Menu
          placement="bottom-end"
          trigger={
            <IconButton label={tr("Section actions")} size="xs">
              <Ellipsis />
            </IconButton>
          }
        >
          <MenuItem icon={<Pencil />} onSelect={() => setRenameKey((k) => k + 1)}>
            {tr("Rename section")}</MenuItem>
          {onAddTask ? (
            <>
              <MenuSeparator />
              <MenuItem icon={<ListPlus />} onSelect={() => onAddTask("task")}>
                {tr("Add task")}</MenuItem>
              <MenuItem icon={<ShieldCheck className="text-indigo-600" />} onSelect={() => onAddTask("approval")}>
                {tr("Add approval")}</MenuItem>
              <MenuItem icon={<Diamond className="text-emerald-600" />} onSelect={() => onAddTask("milestone")}>
                {tr("Add milestone")}</MenuItem>
            </>
          ) : null}
          <MenuSeparator />
          <MenuItem icon={<ArrowUp />} disabled={index <= 0} onSelect={() => moveSection(section.id, index - 1)}>
            {tr("Move section up")}</MenuItem>
          <MenuItem icon={<ArrowDown />} disabled={index < 0 || index >= siblings.length - 1} onSelect={() => moveSection(section.id, index + 1)}>
            {tr("Move section down")}</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<Trash />} danger onSelect={() => setDeleting(true)}>
            {tr("Delete section")}</MenuItem>
        </Menu>
      </span>
      {deleting ? <DeleteSectionDialog section={section} onClose={() => setDeleting(false)} /> : null}
    </div>
  );
}

/** Confirmation dialog: move the section's tasks elsewhere or delete them too. */
export function DeleteSectionDialog({ section, onClose }: { section: Section; onClose: () => void }) {
  const tr = useT();
  const data = useWorkspaceData();
  const deleteSection = useWorkspaceStore((s) => s.deleteSection);
  const others = useMemo(() => selectSectionsForProject(data, section.projectId).filter((s) => s.id !== section.id), [data, section]);
  const taskCount = useMemo(() => selectTasksForSection(data, section.id).length, [data, section.id]);
  const currentIndex = useMemo(() => selectSectionsForProject(data, section.projectId).findIndex((s) => s.id === section.id), [data, section]);
  const defaultTarget = others[Math.max(0, currentIndex - 1)]?.id ?? others[0]?.id ?? null;
  const [mode, setMode] = useState<"move" | "delete">(others.length && taskCount ? "move" : "delete");
  const [target, setTarget] = useState<ID | null>(defaultTarget);

  const confirm = () => {
    const action = taskCount && mode === "move" && target ? deleteSection(section.id, { moveTasksTo: target }) : deleteSection(section.id, { deleteTasks: true });
    if (action.error) return;
    toast.success("Section deleted", taskCount && mode === "move" ? `${taskCount} task${taskCount === 1 ? "" : "s"} moved` : taskCount ? `${taskCount} task${taskCount === 1 ? "" : "s"} deleted` : undefined);
    onClose();
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      title={tr('Delete "{name}"?', { name: section.name })}
      description={taskCount ? `This section contains ${taskCount} task${taskCount === 1 ? "" : "s"}.` : "This section is empty."}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="danger" onClick={confirm} disabled={taskCount > 0 && mode === "move" && !target}>
            {tr("Delete section")}</Button>
        </>
      }
    >
      {taskCount > 0 ? (
        <div className="flex flex-col gap-2">
          <label className={cn("flex cursor-pointer items-start gap-2 rounded-md border p-2.5", mode === "move" ? "border-primary bg-primary-soft/50" : "border-line", !others.length && "opacity-50")}>
            <input type="radio" name="delete-mode" className="mt-0.5" checked={mode === "move"} disabled={!others.length} onChange={() => setMode("move")} />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-base font-medium text-fg">{tr("Move tasks to another section")}</span>
              <DropdownSelect
                value={target}
                options={others.map((s) => ({ value: s.id, label: s.name }))}
                onChange={setTarget}
                placeholder={tr("Choose a section")}
                disabled={mode !== "move"}
                fullWidth
              />
            </span>
          </label>
          <label className={cn("flex cursor-pointer items-start gap-2 rounded-md border p-2.5", mode === "delete" ? "border-danger bg-danger-soft/60" : "border-line")}>
            <input type="radio" name="delete-mode" className="mt-0.5" checked={mode === "delete"} onChange={() => setMode("delete")} />
            <span className="text-base font-medium text-fg">
              {tr("Delete the")}{" "}{taskCount} {tr("task")}{taskCount === 1 ? "" : "s"} {tr("too")}<span className="block text-xs font-normal text-fg-muted">{tr("This cannot be undone.")}</span>
            </span>
          </label>
        </div>
      ) : null}
    </Dialog>
  );
}
