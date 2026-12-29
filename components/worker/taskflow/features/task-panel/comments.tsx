"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo, type ReactNode } from "react";
import { X, Zap } from "lucide-react";
import type { Comment, Task, User } from "@worker/types";

import { selectCommentsForTask, selectUsers } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { IconButton } from "@worker/components/ui/button";
import { PanelSection, SectionHeading } from "@worker/features/task-panel/panel-primitives";
import { cn } from "@worker/lib/utils";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Global regex matching `@Full Name` for every workspace user (longest names first). */
export function buildMentionRegex(users: User[]): RegExp | null {
  const names = users
    .map((user) => user.name.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!names.length) return null;
  return new RegExp(`@(?:${names.map(escapeRegExp).join("|")})(?!\\w)`, "g");
}

/** Splits a comment body so mentions render highlighted. */
export function renderWithMentions(body: string, regex: RegExp | null): ReactNode {
  if (!regex) return body;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of body.matchAll(regex)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(body.slice(last, index));
    parts.push(
      <span key={index} className="font-medium text-primary">
        {match[0]}
      </span>,
    );
    last = index + match[0].length;
  }
  if (!parts.length) return body;
  if (last < body.length) parts.push(body.slice(last));
  return parts;
}

/** Chronological comment thread. The composer lives in the panel footer. */
export function Comments({ task }: { task: Task }) {
  const dates = useDateFormat();
  const tr = useT();
  const data = useWorkspaceData();
  const confirm = useUIStore((s) => s.confirm);
  const deleteComment = useWorkspaceStore((s) => s.deleteComment);
  const comments = useMemo(() => selectCommentsForTask(data, task.id), [data, task.id]);
  const users = useMemo(() => selectUsers(data), [data]);
  const mentionRegex = useMemo(() => buildMentionRegex(users), [users]);

  const remove = async (comment: Comment) => {
    const ok = await confirm({ title: "Delete comment?", description: "This can't be undone.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    deleteComment(comment.id);
    toast.success("Comment deleted");
  };

  return (
    <PanelSection id="task-comments">
      <SectionHeading count={comments.length || undefined}>{tr("Comments")}</SectionHeading>
      {comments.length === 0 ? (
        <p className="text-sm text-fg-faint">{tr("No comments yet. Start the conversation below.")}</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {comments.map((comment) => {
            const author = comment.authorId ? data.users[comment.authorId] : undefined;
            const isSystem = comment.isSystem || !author;
            const authorName = !comment.isSystem && author ? author.name : "Automation";
            const mine = !isSystem && comment.authorId === data.currentUserId;
            return (
              <li key={comment.id} className="group flex gap-2.5">
                {isSystem ? (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg-muted" aria-hidden>
                    <Zap className="size-3" />
                  </span>
                ) : (
                  <Avatar user={author} size="md" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex h-5 items-center gap-2">
                    <span className="truncate text-sm font-medium text-fg">{authorName}</span>
                    <span className="shrink-0 text-xs text-fg-faint" title={dates.formatDateTime(comment.createdAt)}>
                      {dates.formatTimeAgo(comment.createdAt)}
                    </span>
                    {mine ? (
                      <IconButton
                        label={tr("Delete comment")}
                        size="xs"
                        onClick={() => remove(comment)}
                        className="ml-auto opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <X />
                      </IconButton>
                    ) : null}
                  </div>
                  <p className={cn("mt-0.5 whitespace-pre-wrap break-words text-base leading-5", isSystem ? "italic text-fg-secondary" : "text-fg")}>
                    {renderWithMentions(comment.body, mentionRegex)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </PanelSection>
  );
}
