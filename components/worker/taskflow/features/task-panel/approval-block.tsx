"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useState, type KeyboardEvent } from "react";
import { CircleX, ThumbsUp } from "lucide-react";
import type { Task } from "@worker/types";

import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { FormField, Textarea } from "@worker/components/ui/input";
import { ApprovalBadge } from "@worker/components/task/task-primitives";
import { AssigneePicker } from "@worker/components/task/task-pickers";
import { automationSummary } from "@worker/features/task-panel/panel-primitives";

const MIN_REASON_LENGTH = 3;

/**
 * Approval workflow strip shown directly under the header for approval
 * tasks: approver, current status and the approve / request-changes actions.
 */
export function ApprovalBlock({ task }: { task: Task }) {
  const dates = useDateFormat();
  const tr = useT();
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const approveTask = useWorkspaceStore((s) => s.approveTask);
  const requestChanges = useWorkspaceStore((s) => s.requestChanges);
  const setTaskCompleted = useWorkspaceStore((s) => s.setTaskCompleted);
  const [requestOpen, setRequestOpen] = useState(false);

  const status = task.approvalStatus ?? "pending";
  const actionable = status === "pending" || status === "changes_requested";

  const approve = () => {
    const { executions, error } = approveTask(task.id);
    if (error) return;
    toast.success("Approved", automationSummary(executions));
  };

  const reopen = () => {
    const action = setTaskCompleted(task.id, false);
    if (action.error) return;
    toast.info("Approval reopened", "It is awaiting approval again.");
  };

  const submitChanges = (reason: string) => {
    const { executions, error } = requestChanges(task.id, reason);
    if (error) return;
    setRequestOpen(false);
    toast.info("Changes requested", automationSummary(executions));
  };

  return (
    <div className="border-b border-line bg-surface-muted/60 px-5 py-3">
      <p className="mb-2 text-xs text-fg-muted">{tr("Approval is your personal review record in this private workspace.")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <ApprovalBadge status={status} />
        <span className="text-sm text-fg-muted">{tr("Approver")}</span>
        <AssigneePicker
          value={task.approverId}
          onChange={(approverId) => updateTask(task.id, { approverId })}
          placeholder={tr("Select approver")}
          variant="ghost"
          size="sm"
          className="-ml-1 max-w-48"
        />
        {actionable ? (
          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="outline" size="sm" icon={<CircleX />} onClick={() => setRequestOpen(true)}>
              {tr("Request changes")}</Button>
            <Button variant="primary" size="sm" icon={<ThumbsUp />} onClick={approve}>
              {tr("Approve")}</Button>
          </div>
        ) : null}
      </div>

      {status === "approved" ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-success">
          <span className="font-medium">{tr("Approved")}{task.completedAt ? ` · ${dates.formatTimeAgo(task.completedAt)}` : ""}</span>
          <Button variant="link" size="xs" onClick={reopen}>
            {tr("Reopen")}</Button>
        </p>
      ) : null}
      {status === "changes_requested" ? <p className="mt-2 text-sm text-danger">{tr("Changes requested — resubmit when ready")}</p> : null}

      {requestOpen ? <RequestChangesDialog taskTitle={task.title} onClose={() => setRequestOpen(false)} onSubmit={submitChanges} /> : null}
    </div>
  );
}

function RequestChangesDialog({ taskTitle, onClose, onSubmit }: { taskTitle: string; onClose: () => void; onSubmit: (reason: string) => void }) {
  const tr = useT();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const trimmed = reason.trim();
    if (trimmed.length < MIN_REASON_LENGTH) {
      setError(`Describe what needs to change (at least ${MIN_REASON_LENGTH} characters).`);
      return;
    }
    onSubmit(trimmed);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr("Request changes")}
      description={taskTitle}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" icon={<CircleX />} onClick={submit}>
            {tr("Request changes")}</Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FormField label={tr("What needs to change?")} required error={error} hint={tr("The assignee sees this as a comment on the task.")}>
          <Textarea
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError(null);
            }}
            onKeyDown={onKeyDown}
            placeholder={tr("Describe the changes needed before this can be approved…")}
            minRows={3}
            invalid={Boolean(error)}
            aria-label={tr("Reason for requesting changes")}
            data-autofocus
          />
        </FormField>
      </form>
    </Dialog>
  );
}
