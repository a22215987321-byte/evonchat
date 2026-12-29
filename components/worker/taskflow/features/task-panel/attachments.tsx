"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useState } from "react";
import { ExternalLink, Paperclip, Plus, X } from "lucide-react";
import type { Attachment, ID, Task } from "@worker/types";

import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { FormField, Input } from "@worker/components/ui/input";
import { PanelSection, SectionHeading } from "@worker/features/task-panel/panel-primitives";

/** Attachment metadata points to an external link; no file is uploaded. */
export function Attachments({ task }: { task: Task }) {
  const dates = useDateFormat();
  const tr = useT();
  const confirm = useUIStore((s) => s.confirm);
  const removeAttachment = useWorkspaceStore((s) => s.removeAttachment);
  const [adding, setAdding] = useState(false);

  const remove = async (attachment: Attachment) => {
    const ok = await confirm({
      title: "Remove attachment?",
      description: `“${attachment.name}” will be removed from this task.`,
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    if (removeAttachment(task.id, attachment.id).error) return;
    toast.success("Attachment removed");
  };

  return (
    <PanelSection>
      <SectionHeading
        count={task.attachments.length || undefined}
        action={
          <Button variant="ghost" size="xs" icon={<Plus />} onClick={() => setAdding(true)}>
            {tr("Add attachment link")}</Button>
        }
      >
        {tr("Attachment links")}</SectionHeading>
      <p className="mb-2 text-xs text-fg-muted">{tr("Attachments are links only. Files stay with their original provider.")}</p>
      {task.attachments.length === 0 ? (
        <p className="text-sm text-fg-faint">{tr("No attachments yet.")}</p>
      ) : (
        <ul className="-mx-1 flex flex-col">
          {task.attachments.map((attachment) => (
            <li key={attachment.id} className="group flex h-8 items-center gap-2 rounded-md px-1 hover:bg-surface-hover">
              <Paperclip className="size-3.5 shrink-0 text-fg-muted" aria-hidden />
              {safeAttachmentUrl(attachment.url) ? (
                <a
                  href={safeAttachmentUrl(attachment.url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={attachment.url ?? undefined}
                  className="inline-flex min-w-0 flex-1 items-center gap-1 rounded-sm text-base text-fg hover:text-primary hover:underline focus-ring"
                >
                  <span className="truncate">{attachment.name}</span>
                  <ExternalLink className="size-3 shrink-0 text-fg-faint" aria-hidden />
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate text-base text-fg" title={attachment.name}>
                  {attachment.name}
                </span>
              )}
              {attachment.sizeLabel ? <span className="shrink-0 text-xs tabular-nums text-fg-muted">{attachment.sizeLabel}</span> : null}
              <span className="shrink-0 text-xs text-fg-faint" title={dates.formatDateTime(attachment.addedAt)}>
                {dates.formatTimeAgo(attachment.addedAt)}
              </span>
              <IconButton
                label={`Remove ${attachment.name}`}
                size="xs"
                onClick={() => remove(attachment)}
                className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              >
                <X />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      {adding ? <AddAttachmentDialog taskId={task.id} onClose={() => setAdding(false)} /> : null}
    </PanelSection>
  );
}

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
function safeAttachmentUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(HAS_SCHEME.test(value.trim()) ? value.trim() : `https://${value.trim()}`);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function AddAttachmentDialog({ taskId, onClose }: { taskId: ID; onClose: () => void }) {
  const tr = useT();
  const addAttachment = useWorkspaceStore((s) => s.addAttachment);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(tr("Give the attachment a name."));
      return;
    }
    const link = safeAttachmentUrl(url);
    if (!link) { setError(tr("Enter a valid http or https link.")); return; }
    const { result } = addAttachment(taskId, { name: trimmedName, url: link, sizeLabel: null });
    if (!result) {
      toast.error("Couldn't add attachment");
      return;
    }
    toast.success("Attachment added", result.name);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr("Add attachment link")}
      description={tr("Attachments are links only. Files stay with their original provider.")}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={submit}>
            {tr("Add attachment link")}</Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FormField label={tr("Name")} required error={error}>
          <Input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            placeholder={tr("e.g. Launch checklist.pdf")}
            invalid={Boolean(error)}
            aria-label={tr("Attachment name")}
            data-autofocus
          />
        </FormField>
        <FormField label={tr("Link")} required hint={tr("Opens the original file or page in a new tab.")}>
          <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" inputMode="url" aria-label={tr("Attachment link")} />
        </FormField>
        {/* Lets Enter submit from any field. */}
        <button type="submit" className="hidden" tabIndex={-1} aria-hidden />
      </form>
    </Dialog>
  );
}
