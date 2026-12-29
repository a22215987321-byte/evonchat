"use client";

import { useT } from "@worker/lib/i18n";

import { CircleAlert, X } from "lucide-react";
import type { ID } from "@worker/types";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { useKeyboardShortcut } from "@worker/hooks";
import { Button, IconButton } from "@worker/components/ui/button";
import { EmptyState } from "@worker/components/ui/misc";
import { PanelHeader } from "@worker/features/task-panel/panel-header";
import { ApprovalBlock } from "@worker/features/task-panel/approval-block";
import { TitleBlock } from "@worker/features/task-panel/title-block";
import { FieldsGrid } from "@worker/features/task-panel/fields-grid";
import { CustomFields } from "@worker/features/task-panel/custom-fields";
import { Description } from "@worker/features/task-panel/description";
import { Dependencies } from "@worker/features/task-panel/dependencies";
import { Subtasks } from "@worker/features/task-panel/subtasks";
import { Attachments } from "@worker/features/task-panel/attachments";
import { Comments } from "@worker/features/task-panel/comments";
import { CommentComposer } from "@worker/features/task-panel/comment-composer";
import { ActivitySection } from "@worker/features/task-panel/activity";

/**
 * Task details side panel. Mounted by the AppShell inside a 520px aside:
 * fixed header, scrollable body, sticky comment composer footer.
 *
 * The root is keyed by task id so every section's local draft state resets
 * when the user jumps from one task to another.
 */
export function TaskPanel({ taskId }: { taskId: ID }) {
  const data = useWorkspaceData();
  const task = data.tasks[taskId];
  const closeTask = useUIStore((s) => s.closeTask);

  // Default options ignore keypresses inside inputs; popovers/dialogs stop
  // propagation on Escape before it reaches the window listener.
  useKeyboardShortcut("Escape", closeTask);

  if (!task) return <NotFoundPanel onClose={closeTask} />;

  return (
    <div key={task.id} className="flex h-full min-h-0 flex-col">
      <PanelHeader task={task} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {task.type === "approval" ? <ApprovalBlock task={task} /> : null}
        <TitleBlock task={task} />
        <FieldsGrid task={task} />
        <CustomFields task={task} />
        <Description task={task} />
        <Dependencies task={task} />
        <Subtasks task={task} />
        <Attachments task={task} />
        <Comments task={task} />
        <ActivitySection task={task} />
      </div>
      <CommentComposer taskId={task.id} />
    </div>
  );
}

/** Shown when the task was deleted while the panel was open. */
function NotFoundPanel({ onClose }: { onClose: () => void }) {
  const tr = useT();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center justify-end border-b border-line px-4">
        <IconButton label={tr("Close panel")} onClick={onClose}>
          <X />
        </IconButton>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          icon={<CircleAlert />}
          title={tr("Task not found")}
          description={tr("This task may have been deleted or moved.")}
          action={
            <Button variant="outline" size="sm" onClick={onClose}>
              {tr("Close")}</Button>
          }
        />
      </div>
    </div>
  );
}
