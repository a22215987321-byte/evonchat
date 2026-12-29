"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { Check, Diamond, ShieldCheck, Circle } from "lucide-react";
import Link from "@worker/navigation";
import type { ApprovalStatus, ISODate, Project, Task, TaskPriority, TaskStatus, TaskType } from "@worker/types";
import { APPROVAL_STATUS_META, TASK_PRIORITY_META, TASK_STATUS_META, TASK_TYPE_META } from "@worker/lib/constants";
import { isBeforeToday, isToday } from "@worker/lib/dates";
import { Badge } from "@worker/components/ui/badge";
import { cn } from "@worker/lib/utils";

/**
 * Small, shared task visuals. Every list row, board card and panel header
 * uses these so tasks look identical everywhere.
 */

export function TaskTypeIcon({ type, className, completed }: { type: TaskType; className?: string; completed?: boolean }) {
  const tr = useT();
  if (type === "milestone") {
    return (
      <Diamond
        className={cn("size-3.5 shrink-0", completed ? "fill-emerald-500 text-emerald-500" : "fill-emerald-100 text-emerald-600", className)}
        aria-label={tr("Milestone")}
      />
    );
  }
  if (type === "approval") {
    return <ShieldCheck className={cn("size-3.5 shrink-0 text-indigo-600", className)} aria-label={tr("Approval")} />;
  }
  return <Circle className={cn("size-3.5 shrink-0 text-fg-faint", className)} aria-label={tr("Task")} />;
}

export interface TaskCheckboxProps {
  completed: boolean;
  type?: TaskType;
  onToggle: () => void;
  size?: "sm" | "md" | "lg";
  className?: string;
  disabled?: boolean;
}

/**
 * Round "complete" control. Milestones render as a diamond so they stand out
 * from ordinary tasks (matches the type icon).
 */
export function TaskCheckbox({ completed, type = "task", onToggle, size = "md", className, disabled }: TaskCheckboxProps) {
  const tr = useT();
  const dim = size === "sm" ? "size-4 [&>svg]:size-2.5" : size === "lg" ? "size-6 [&>svg]:size-4" : "size-[18px] [&>svg]:size-3";
  const isMilestone = type === "milestone";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={completed}
      aria-label={completed ? tr("Mark incomplete") : tr("Mark complete")}
      title={completed ? tr("Mark incomplete") : tr("Mark complete")}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className={cn(
        "group inline-flex shrink-0 items-center justify-center border transition-colors focus-ring disabled:opacity-50",
        isMilestone ? "rotate-45 rounded-[3px]" : "rounded-full",
        completed
          ? "border-success bg-success text-white hover:bg-success/90"
          : "border-line-strong bg-surface text-transparent hover:border-success hover:text-success",
        dim,
        className,
      )}
    >
      <Check strokeWidth={3} className={cn(isMilestone && "-rotate-45")} />
    </button>
  );
}

export function PriorityBadge({ priority, size = "sm", className }: { priority: TaskPriority; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const meta = TASK_PRIORITY_META[priority];
  return (
    <Badge tone={meta.badge} dot={meta.dot} size={size} className={className}>
      {tr(meta.label)}
    </Badge>
  );
}

export function StatusBadge({ status, size = "sm", className }: { status: TaskStatus; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const meta = TASK_STATUS_META[status];
  return (
    <Badge tone={meta.badge} dot={meta.dot} size={size} className={className}>
      {tr(meta.label)}
    </Badge>
  );
}

export function TaskTypeBadge({ type, size = "sm", className }: { type: TaskType; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const meta = TASK_TYPE_META[type];
  return (
    <Badge tone={meta.badge} size={size} className={className} icon={<TaskTypeIcon type={type} />}>
      {tr(meta.label)}
    </Badge>
  );
}

export function ApprovalBadge({ status, size = "sm", className }: { status: ApprovalStatus; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const meta = APPROVAL_STATUS_META[status];
  return (
    <Badge tone={meta.badge} size={size} className={className}>
      {tr(meta.label)}
    </Badge>
  );
}

export interface DueDateLabelProps {
  dueDate: ISODate | null;
  completed?: boolean;
  className?: string;
  placeholder?: string;
  size?: "xs" | "sm";
}

/** Relative due date, red when overdue, amber when due today. */
export function DueDateLabel({ dueDate, completed, className, placeholder = "", size = "sm" }: DueDateLabelProps) {
  const dates = useDateFormat();
  if (!dueDate) return placeholder ? <span className={cn("text-fg-faint", size === "xs" ? "text-xs" : "text-sm", className)}>{placeholder}</span> : null;
  const overdue = !completed && isBeforeToday(dueDate);
  const today = !completed && isToday(dueDate);
  return (
    <span
      className={cn(
        "whitespace-nowrap tabular-nums",
        size === "xs" ? "text-xs" : "text-sm",
        overdue ? "font-medium text-danger" : today ? "font-medium text-warning" : completed ? "text-fg-faint" : "text-fg-muted",
        className,
      )}
    >
      {dates.formatRelativeDate(dueDate)}
    </span>
  );
}

export function ProjectChip({ project, className, link = true, size = "sm" }: { project: Project | undefined; className?: string; link?: boolean; size?: "xs" | "sm" }) {
  const tr = useT();
  if (!project) return <span className={cn("text-fg-faint", size === "xs" ? "text-xs" : "text-sm", className)}>{tr("No project")}</span>;
  const inner = (
    <>
      <span aria-hidden className="size-2 shrink-0 rounded-sm" style={{ backgroundColor: project.color }} />
      <span className="truncate">{project.name}</span>
    </>
  );
  const classes = cn(
    "inline-flex min-w-0 items-center gap-1.5 rounded-sm text-fg-secondary",
    size === "xs" ? "text-xs" : "text-sm",
    link && "hover:bg-surface-hover hover:text-fg px-1 -mx-1",
    className,
  );
  return link ? (
    <Link href={`/projects/${project.id}/list`} className={classes} onClick={(event) => event.stopPropagation()}>
      {inner}
    </Link>
  ) : (
    <span className={classes}>{inner}</span>
  );
}

/** Title with type icon and strike-through when complete. */
export function TaskTitle({ task, className }: { task: Task; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      {task.type !== "task" ? <TaskTypeIcon type={task.type} completed={task.completed} /> : null}
      <span className={cn("truncate", task.completed && "text-fg-muted line-through")}>{task.title}</span>
    </span>
  );
}
