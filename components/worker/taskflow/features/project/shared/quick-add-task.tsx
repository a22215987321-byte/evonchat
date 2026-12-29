"use client";

import { useT } from "@worker/lib/i18n";

import { useRef, useState, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import type { ID, MyTasksSection, Task, TaskType } from "@worker/types";
import { TASK_TYPE_META } from "@worker/lib/constants";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { TaskTypePicker } from "@worker/components/task/task-pickers";
import { cn } from "@worker/lib/utils";

export interface QuickAddTaskProps {
  projectId: ID | null;
  sectionId: ID | null;
  /** `row` matches a 36px table row; `card` sits at the bottom of a board column. */
  variant: "row" | "card";
  defaultType?: TaskType;
  assigneeId?: ID | null;
  myTasksSection?: MyTasksSection;
  autoFocus?: boolean;
  onCreated?: (task: Task) => void;
  onCancel?: () => void;
  placeholder?: string;
  className?: string;
  /** Left inset in px so the input lines up with task titles in the row variant. */
  indent?: number;
}

/**
 * Inline "+ Add task" control. Enter creates the task and keeps the input
 * open for the next one; Escape (or blurring an empty input) collapses it.
 */
export function QuickAddTask({
  projectId,
  sectionId,
  variant,
  defaultType = "task",
  assigneeId,
  myTasksSection,
  autoFocus,
  onCreated,
  onCancel,
  placeholder,
  className,
  indent = 0,
}: QuickAddTaskProps) {
  const tr = useT();
  const createTask = useWorkspaceStore((s) => s.createTask);
  const data = useWorkspaceData();
  const [open, setOpen] = useState(Boolean(autoFocus));
  const [title, setTitle] = useState("");
  const [type, setType] = useState<TaskType>(defaultType);
  const inputRef = useRef<HTMLInputElement>(null);

  const collapse = () => {
    setOpen(false);
    setTitle("");
    onCancel?.();
  };

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const { result: task, executions } = createTask({
      title: trimmed,
      type,
      projectId,
      sectionId,
      assigneeId: assigneeId === undefined ? data.currentUserId : assigneeId,
      myTasksSection,
    });
    if (!task) return;
    setTitle("");
    onCreated?.(task);
    if (type !== "task" || executions.length) {
      toast.success(
        tr("{type} created", { type: tr(TASK_TYPE_META[type].label) }),
        executions.length ? tr("{count} automations ran", { count: executions.length }) : undefined,
      );
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      collapse();
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={indent ? { paddingLeft: indent } : undefined}
        className={cn(
          "group flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg focus-ring",
          variant === "row"
            ? "h-9 w-full border-b border-line-subtle px-3 hover:bg-surface-hover"
            : "h-8 w-full rounded-md px-2 hover:bg-surface-hover",
          className,
        )}
      >
        <Plus className="size-3.5 text-fg-faint group-hover:text-fg-muted" />
        <span>{tr(placeholder ?? "Add task")}</span>
      </button>
    );
  }

  return (
    <div
      style={indent ? { paddingLeft: indent } : undefined}
      className={cn(
        "flex items-center gap-2",
        variant === "row"
          ? "h-9 w-full border-b border-line-subtle bg-primary-soft/40 px-3"
          : "w-full rounded-md border border-primary bg-surface px-2 py-1.5 shadow-xs",
        className,
      )}
    >
      <TaskTypePicker value={type} onChange={setType} size="xs" variant="ghost" />
      <input
        ref={inputRef}
        autoFocus
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!title.trim()) collapse();
        }}
        placeholder={tr(placeholder ?? (type === "milestone" ? "Milestone name" : type === "approval" ? "What needs approval?" : "Task name"))}
        aria-label={tr("New task name")}
        className="h-7 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-fg-faint"
      />
      <span className="hidden text-2xs text-fg-faint sm:inline">{tr("Enter to add · Esc to close")}</span>
    </div>
  );
}
