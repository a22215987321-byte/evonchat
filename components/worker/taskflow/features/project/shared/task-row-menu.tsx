"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, type ReactElement, type Ref } from "react";
import { ArrowDown, ArrowUp, CircleCheck, Copy, Ellipsis, Link2, MoveRight, PanelRight, RotateCcw, Trash } from "lucide-react";
import type { Task } from "@worker/types";
import { MY_TASKS_SECTIONS } from "@worker/types";
import { MY_TASKS_SECTION_META } from "@worker/lib/constants";
import { selectSectionsForProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { IconButton } from "@worker/components/ui/button";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@worker/components/ui/menu";
import type { Placement } from "@worker/hooks/use-floating";
import { usePathname, workerHref } from "@worker/navigation";

export interface TaskRowMenuProps {
  task: Task;
  trigger?: ReactElement<{ ref?: Ref<HTMLElement>; onClick?: (e: React.MouseEvent) => void }>;
  placement?: Placement;
  /** Extra items rendered before the delete item. */
  children?: React.ReactNode;
}

/** The ⋯ menu shared by task rows and board cards. */
export function TaskRowMenu({ task, trigger, placement = "bottom-end", children }: TaskRowMenuProps) {
  const tr = useT();
  const pathname = usePathname();
  const data = useWorkspaceData();
  const openTask = useUIStore((s) => s.openTask);
  const confirm = useUIStore((s) => s.confirm);
  const setTaskCompleted = useWorkspaceStore((s) => s.setTaskCompleted);
  const moveTaskToSection = useWorkspaceStore((s) => s.moveTaskToSection);
  const moveTaskInMyTasks = useWorkspaceStore((s) => s.moveTaskInMyTasks);
  const createTask = useWorkspaceStore((s) => s.createTask);
  const deleteTask = useWorkspaceStore((s) => s.deleteTask);
  const sections = useMemo(() => (task.projectId ? selectSectionsForProject(data, task.projectId) : []), [data, task.projectId]);
  const personal = pathname.startsWith("/my-tasks");
  const siblings = useMemo(() => Object.values(data.tasks).filter((item) => personal ? item.assigneeId === task.assigneeId && item.myTasksSection === task.myTasksSection : item.projectId === task.projectId && item.sectionId === task.sectionId).sort((a, b) => personal ? a.myTasksOrder - b.myTasksOrder : a.order - b.order), [data.tasks, personal, task.assigneeId, task.myTasksSection, task.projectId, task.sectionId]);
  const position = siblings.findIndex((item) => item.id === task.id);
  const reorder = (offset: number) => {
    if (personal) moveTaskInMyTasks(task.id, task.myTasksSection, position + offset);
    else moveTaskToSection(task.id, task.sectionId, position + offset);
  };

  const copyLink = async () => {
    const url = workerHref(`${task.projectId ? `/projects/${task.projectId}/list` : "/my-tasks/list"}?task=${encodeURIComponent(task.id)}`);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.info("Task link", url);
    }
  };

  const duplicate = () => {
    const action = createTask({
      title: `${task.title} (copy)`,
      description: task.description,
      type: task.type,
      projectId: task.projectId,
      sectionId: task.sectionId,
      assigneeId: task.assigneeId,
      approverId: task.approverId,
      priority: task.priority,
      status: task.completed ? "not_started" : task.status,
      startDate: task.startDate,
      dueDate: task.dueDate,
      customFieldValues: task.customFieldValues,
    });
    if (!action.result) return;
    toast.success("Task duplicated");
  };

  const remove = async () => {
    const ok = await confirm({
      title: tr('Delete "{name}"?', { name: task.title }),
      description: "The task, its subtasks and comments are permanently removed.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    if (deleteTask(task.id).error) return;
    toast.success("Task deleted");
  };

  return (
    <Menu
      placement={placement}
      trigger={
        trigger ?? (
          <IconButton label={tr("Task actions")} size="xs" onClick={(e) => e.stopPropagation()}>
            <Ellipsis />
          </IconButton>
        )
      }
    >
      <MenuItem icon={<PanelRight />} onSelect={() => openTask(task.id)}>
        {tr("Open details")}</MenuItem>
      <MenuItem
        icon={task.completed ? <RotateCcw /> : <CircleCheck />}
        onSelect={() => {
          if (setTaskCompleted(task.id, !task.completed).error) return;
          toast.success(task.completed ? "Task reopened" : "Task completed");
        }}
      >
        {task.completed ? tr("Mark incomplete") : tr("Mark complete")}
      </MenuItem>
      <MenuItem icon={<Copy />} onSelect={duplicate}>
        {tr("Duplicate")}</MenuItem>
      <MenuItem icon={<Link2 />} onSelect={copyLink}>
        {tr("Copy private link")}</MenuItem>
      <MenuItem icon={<ArrowUp />} disabled={position <= 0} onSelect={() => reorder(-1)}>{tr("Move up")}</MenuItem>
      <MenuItem icon={<ArrowDown />} disabled={position < 0 || position >= siblings.length - 1} onSelect={() => reorder(1)}>{tr("Move down")}</MenuItem>
      {sections.length > 1 ? (
        <>
          <MenuSeparator />
          <MenuLabel>{tr("Move to")}</MenuLabel>
          {sections.map((section) => (
            <MenuItem
              key={section.id}
              icon={<MoveRight />}
              selected={section.id === task.sectionId}
              disabled={section.id === task.sectionId}
              onSelect={() => {
                if (moveTaskToSection(task.id, section.id).error) return;
                toast.info(`Moved to ${section.name}`);
              }}
            >
              {section.name}
            </MenuItem>
          ))}
        </>
      ) : null}
      {task.assigneeId ? <>
        <MenuSeparator />
        <MenuLabel>{tr("My Tasks section")}</MenuLabel>
        {MY_TASKS_SECTIONS.map((bucket) => <MenuItem key={bucket} icon={<MoveRight />} selected={task.myTasksSection === bucket} disabled={task.myTasksSection === bucket} onSelect={() => moveTaskInMyTasks(task.id, bucket)}>{tr(MY_TASKS_SECTION_META[bucket].label)}</MenuItem>)}
      </> : null}
      {children}
      <MenuSeparator />
      <MenuItem icon={<Trash />} danger onSelect={remove}>
        {tr("Delete task")}</MenuItem>
    </Menu>
  );
}
