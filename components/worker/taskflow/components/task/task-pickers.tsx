"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import type { ID, TaskPriority, TaskStatus, TaskType } from "@worker/types";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from "@worker/types";
import { TASK_PRIORITY_META, TASK_STATUS_META, TASK_TYPE_META } from "@worker/lib/constants";
import { selectProjects, selectSectionsForProject, selectUsers } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { Avatar } from "@worker/components/ui/avatar";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { TaskTypeIcon } from "@worker/components/task/task-primitives";
import { cn } from "@worker/lib/utils";

/**
 * Pickers used in list rows, board cards, the task panel and create dialogs.
 * All are controlled: they render the current value and call `onChange`.
 */

type PickerSize = "xs" | "sm" | "md";
type PickerVariant = "outline" | "ghost";

interface CommonPickerProps {
  size?: PickerSize;
  variant?: PickerVariant;
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

function Dot({ className }: { className: string }) {
  return <span aria-hidden className={cn("size-2 rounded-full", className)} />;
}

export function PriorityPicker({ value, onChange, ...rest }: CommonPickerProps & { value: TaskPriority; onChange: (value: TaskPriority) => void }) {
  const tr = useT();
  const options: DropdownOption<TaskPriority>[] = TASK_PRIORITIES.map((p) => ({
    value: p,
    label: tr(TASK_PRIORITY_META[p].label),
    icon: <Dot className={TASK_PRIORITY_META[p].dot} />,
  }));
  return <DropdownSelect value={value} options={options} onChange={onChange} label={tr("Priority")} {...rest} />;
}

export function StatusPicker({ value, onChange, ...rest }: CommonPickerProps & { value: TaskStatus; onChange: (value: TaskStatus) => void }) {
  const tr = useT();
  const options: DropdownOption<TaskStatus>[] = TASK_STATUSES.map((s) => ({
    value: s,
    label: tr(TASK_STATUS_META[s].label),
    icon: <Dot className={TASK_STATUS_META[s].dot} />,
  }));
  return <DropdownSelect value={value} options={options} onChange={onChange} label={tr("Status")} {...rest} />;
}

export function TaskTypePicker({ value, onChange, ...rest }: CommonPickerProps & { value: TaskType; onChange: (value: TaskType) => void }) {
  const tr = useT();
  const options: DropdownOption<TaskType>[] = TASK_TYPES.map((t) => ({
    value: t,
    label: tr(TASK_TYPE_META[t].label),
    icon: <TaskTypeIcon type={t} />,
    description: TASK_TYPE_META[t].hint ? tr(TASK_TYPE_META[t].hint) : undefined,
  }));
  return <DropdownSelect value={value} options={options} onChange={onChange} label={tr("Type")} {...rest} />;
}

const UNASSIGNED = "__unassigned__";

export function AssigneePicker({
  value,
  onChange,
  placeholder = "Unassigned",
  showName = true,
  ...rest
}: CommonPickerProps & { value: ID | null; onChange: (value: ID | null) => void; placeholder?: string; showName?: boolean }) {
  const tr = useT();
  const data = useWorkspaceData();
  const users = useMemo(() => selectUsers(data), [data]);
  const options: DropdownOption<string>[] = [
    { value: UNASSIGNED, label: tr(placeholder), icon: <Avatar user={null} size="sm" /> },
    ...users.map((user) => ({ value: user.id, label: user.name, icon: <Avatar user={user} size="sm" />, description: tr(user.title) })),
  ];
  const user = value ? data.users[value] : undefined;
  return (
    <DropdownSelect
      value={value ?? UNASSIGNED}
      options={options}
      onChange={(next) => onChange(next === UNASSIGNED ? null : next)}
      label={tr("Assignee")}
      renderValue={() => (
        <>
          <Avatar user={user ?? null} size="sm" />
          {showName ? <span className={cn("truncate", !user && "text-fg-muted font-normal")}>{user ? user.name : tr(placeholder)}</span> : null}
        </>
      )}
      {...rest}
    />
  );
}

const NO_PROJECT = "__none__";

export function ProjectPicker({
  value,
  onChange,
  allowNone = true,
  ...rest
}: CommonPickerProps & { value: ID | null; onChange: (value: ID | null) => void; allowNone?: boolean }) {
  const tr = useT();
  const data = useWorkspaceData();
  const projects = useMemo(() => selectProjects(data), [data]);
  const options: DropdownOption<string>[] = [
    ...(allowNone ? [{ value: NO_PROJECT, label: tr("No project") }] : []),
    ...projects.map((project) => ({
      value: project.id,
      label: project.name,
      icon: <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: project.color }} />,
    })),
  ];
  return (
    <DropdownSelect
      value={value ?? (allowNone ? NO_PROJECT : null)}
      options={options}
      onChange={(next) => onChange(next === NO_PROJECT ? null : next)}
      placeholder={tr("Select project")}
      label={tr("Project")}
      {...rest}
    />
  );
}

export function SectionPicker({
  projectId,
  value,
  onChange,
  ...rest
}: CommonPickerProps & { projectId: ID | null; value: ID | null; onChange: (value: ID) => void }) {
  const tr = useT();
  const data = useWorkspaceData();
  const sections = useMemo(() => (projectId ? selectSectionsForProject(data, projectId) : []), [data, projectId]);
  const options: DropdownOption<string>[] = sections.map((section) => ({ value: section.id, label: section.name }));
  return <DropdownSelect value={value} options={options} onChange={onChange} placeholder={tr("Select section")} label={tr("Section")} disabled={!projectId || rest.disabled} {...rest} />;
}
