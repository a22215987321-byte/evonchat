"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import type { Subtask, Task } from "@worker/types";
import { selectSubtasksForTask } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Checkbox } from "@worker/components/ui/checkbox";
import { DatePicker } from "@worker/components/ui/date-picker";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { Input } from "@worker/components/ui/input";
import { ProgressBar } from "@worker/components/ui/misc";
import { AssigneePicker } from "@worker/components/task/task-pickers";
import { PanelSection, SectionHeading } from "@worker/features/task-panel/panel-primitives";
import { cn } from "@worker/lib/utils";

/** Subtask checklist with progress, inline editing and an "add" row that stays open on Enter. */
export function Subtasks({ task }: { task: Task }) {
  const tr = useT();
  const data = useWorkspaceData();
  const addSubtask = useWorkspaceStore((s) => s.addSubtask);
  const subtasks = useMemo(() => selectSubtasksForTask(data, task.id), [data, task.id]);
  const [adding, setAdding] = useState(false);

  const total = subtasks.length;
  const done = subtasks.filter((s) => s.completed).length;

  return (
    <PanelSection>
      <SectionHeading
        count={total ? `${done}/${total}` : undefined}
        action={
          <Button variant="ghost" size="xs" icon={<Plus />} onClick={() => setAdding(true)} disabled={adding}>
            {tr("Add subtask")}</Button>
        }
      >
        {tr("Subtasks")}</SectionHeading>
      {total > 0 ? <ProgressBar value={(done / total) * 100} tone={done === total ? "bg-success" : "bg-primary"} className="mb-2" /> : null}
      {total === 0 && !adding ? <p className="text-sm text-fg-faint">{tr("Break this task into smaller steps.")}</p> : null}
      {total > 0 ? (
        <ul className="-mx-1 flex flex-col">
          {subtasks.map((subtask) => (
            <SubtaskRow key={subtask.id} subtask={subtask} />
          ))}
        </ul>
      ) : null}
      {adding ? <NewSubtaskRow onAdd={(title) => Boolean(addSubtask(task.id, { title }).result)} onClose={() => setAdding(false)} /> : null}
    </PanelSection>
  );
}

function SubtaskRow({ subtask }: { subtask: Subtask }) {
  const tr = useT();
  const updateSubtask = useWorkspaceStore((s) => s.updateSubtask);
  const deleteSubtask = useWorkspaceStore((s) => s.deleteSubtask);
  const confirm = useUIStore((s) => s.confirm);

  return (
    <li className="worker-subtask-row group flex h-8 items-center gap-2 rounded-md px-1 hover:bg-surface-hover">
      <Checkbox
        size="sm"
        checked={subtask.completed}
        onChange={(event) => updateSubtask(subtask.id, { completed: event.target.checked })}
        aria-label={subtask.completed ? `Mark "${subtask.title}" incomplete` : `Mark "${subtask.title}" complete`}
      />
      <div className="min-w-0 flex-1">
        <InlineEdit
          value={subtask.title}
          onCommit={(title) => updateSubtask(subtask.id, { title })}
          placeholder={tr("Subtask name")}
          className={cn("truncate whitespace-nowrap! text-base", subtask.completed && "text-fg-muted line-through")}
        />
      </div>
      <AssigneePicker
        value={subtask.assigneeId}
        onChange={(assigneeId) => updateSubtask(subtask.id, { assigneeId })}
        variant="ghost"
        size="xs"
        showName={false}
        className="shrink-0"
      />
      <DatePicker
        value={subtask.dueDate}
        onChange={(dueDate) => updateSubtask(subtask.id, { dueDate })}
        variant="ghost"
        size="xs"
        overdue={!subtask.completed}
        placeholder=""
        label={tr("Subtask due date")}
        className="shrink-0"
      />
      <IconButton
        label={`Delete subtask "${subtask.title}"`}
        size="xs"
        onClick={async () => {
          const ok = await confirm({ title: tr("Delete subtask?"), description: subtask.title, confirmLabel: tr("Delete"), danger: true });
          if (!ok) return;
          const action = deleteSubtask(subtask.id);
          if (action.error) return;
          toast.success("Subtask deleted");
        }}
        className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
      >
        <X />
      </IconButton>
    </li>
  );
}

/** Enter adds and keeps the row open; Escape closes; blur adds any pending text and closes. */
function NewSubtaskRow({ onAdd, onClose }: { onAdd: (title: string) => boolean; onClose: () => void }) {
  const tr = useT();
  const [title, setTitle] = useState("");

  const commit = () => {
    const trimmed = title.trim();
    if (!trimmed) return false;
    if (!onAdd(trimmed)) return false;
    setTitle("");
    return true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <div className="-mx-1 mt-0.5 flex h-8 items-center gap-2 px-1">
      <Checkbox size="sm" checked={false} readOnly disabled tabIndex={-1} aria-hidden />
      <Input
        size="sm"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!title.trim() || commit()) onClose();
        }}
        placeholder={tr("Subtask name — Enter to add, Esc to finish")}
        aria-label={tr("New subtask name")}
        className="flex-1"
        autoFocus
      />
    </div>
  );
}
