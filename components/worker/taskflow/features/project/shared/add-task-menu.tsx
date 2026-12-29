"use client";

import { useT } from "@worker/lib/i18n";

import { ChevronDown, Diamond, ListPlus, Plus, Rows3, ShieldCheck } from "lucide-react";
import type { ID, TaskType } from "@worker/types";
import { TASK_TYPE_META } from "@worker/lib/constants";
import { useUIStore } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Menu, MenuItem, MenuSeparator } from "@worker/components/ui/menu";

export interface AddTaskMenuProps {
  projectId: ID;
  sectionId?: ID | null;
  onAddSection?: () => void;
  size?: "sm" | "md";
  variant?: "primary" | "outline";
}

/**
 * Split "Add task ▾" control: the main button opens the create dialog for a
 * task; the chevron offers Task / Approval / Milestone / Section.
 */
export function AddTaskMenu({ projectId, sectionId = null, onAddSection, size = "sm", variant = "primary" }: AddTaskMenuProps) {
  const tr = useT();
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const open = (type: TaskType) => openCreateTask({ projectId, sectionId, type });

  return (
    <div className="inline-flex items-stretch">
      <Button variant={variant} size={size} icon={<Plus />} onClick={() => open("task")} className="rounded-r-none border-r-0">
        {tr("Add task")}</Button>
      <Menu
        placement="bottom-end"
        trigger={
          <Button variant={variant} size={size} aria-label={tr("More task types")} className="rounded-l-none px-1.5 border-l border-l-white/20">
            <ChevronDown className="size-3.5" />
          </Button>
        }
      >
        <MenuItem icon={<ListPlus />} description={TASK_TYPE_META.task.hint} onSelect={() => open("task")}>
          {tr("Task")}</MenuItem>
        <MenuItem icon={<ShieldCheck className="text-indigo-600" />} description={TASK_TYPE_META.approval.hint} onSelect={() => open("approval")}>
          {tr("Approval")}</MenuItem>
        <MenuItem icon={<Diamond className="text-emerald-600" />} description={TASK_TYPE_META.milestone.hint} onSelect={() => open("milestone")}>
          {tr("Milestone")}</MenuItem>
        {onAddSection ? (
          <>
            <MenuSeparator />
            <MenuItem icon={<Rows3 />} description={tr("Group tasks under a new heading")} onSelect={onAddSection}>
              {tr("Section")}</MenuItem>
          </>
        ) : null}
      </Menu>
    </div>
  );
}
