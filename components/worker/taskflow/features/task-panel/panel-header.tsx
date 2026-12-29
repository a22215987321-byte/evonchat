"use client";

import { useT } from "@worker/lib/i18n";

import { useState } from "react";
import { FolderInput, X } from "lucide-react";
import type { Task } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { TaskCheckbox } from "@worker/components/task/task-primitives";
import { MoveTaskDialog } from "@worker/features/task-panel/move-task-dialog";

export function PanelHeader({ task }: { task: Task }) {
  const tr = useT();
  const close = useUIStore((s) => s.closeTask);
  const toggleCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  const [moving, setMoving] = useState(false);
  return (
    <>
      <div className="flex min-h-12 shrink-0 items-center gap-2 border-b border-line px-4">
        <TaskCheckbox completed={task.completed} type={task.type} onToggle={() => {
          if (toggleCompleted(task.id).error) return;
          toast.success(task.completed ? "Task reopened" : "Task completed", task.title);
        }} />
        <span className="flex-1 text-sm font-medium">{task.completed ? tr("Completed") : tr("Mark complete")}</span>
        <Button variant="ghost" size="sm" icon={<FolderInput />} onClick={() => setMoving(true)}>{tr("Move")}</Button>
        <IconButton label={tr("Close panel")} onClick={close}><X /></IconButton>
      </div>
      {moving ? <MoveTaskDialog task={task} onClose={() => setMoving(false)} /> : null}
    </>
  );
}
