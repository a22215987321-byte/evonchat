"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import type { KeyboardEvent } from "react";
import { Archive, ArchiveRestore, Bookmark, Mail, MailCheck, SquareArrowOutUpRight } from "lucide-react";
import type { Notification, Project, User } from "@worker/types";
import { NOTIFICATION_TYPE_META } from "@worker/lib/constants";

import { cn } from "@worker/lib/utils";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { IconButton } from "@worker/components/ui/button";
import { ProjectChip } from "@worker/components/task/task-primitives";
import { NotificationAvatar, NotificationTypeIcon } from "@worker/features/inbox/notification-icon";

export interface NotificationRowProps {
  notification: Notification;
  actor: User | undefined;
  project: Project | undefined;
  /** Whether the linked task or project still exists. */
  canOpen: boolean;
  now: Date;
  /** Marks the notification read and navigates to its target. */
  onOpen: (notification: Notification) => void;
}

/**
 * One inbox entry. The whole row is a focusable button (Enter opens); the
 * per-row actions on the right appear on hover or when focus is inside.
 */
export function NotificationRow({ notification: n, actor, project, canOpen, now, onOpen }: NotificationRowProps) {
  const dates = useDateFormat();
  const tr = useT();
  const setRead = useWorkspaceStore((s) => s.setNotificationRead);
  const toggleBookmark = useWorkspaceStore((s) => s.toggleNotificationBookmark);
  const setArchived = useWorkspaceStore((s) => s.setNotificationArchived);
  const meta = NOTIFICATION_TYPE_META[n.type];

  const activate = () => onOpen(n);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  };
  const toggleArchived = () => {
    const archived = !n.archived;
    setArchived(n.id, archived);
    toast.show({
      title: archived ? "Notification archived" : "Notification restored",
      description: n.title,
      variant: "success",
      action: { label: "Undo", onClick: () => setArchived(n.id, !archived) },
    });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={activate}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative flex min-h-15 items-start gap-3 border-b border-line px-6 py-2.5 outline-none transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
        !n.read && "bg-primary-soft/20",
      )}
    >
      {!n.read ? <span aria-label={tr("Unread")} className="absolute left-2 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-primary" /> : null}
      <NotificationAvatar actor={actor} type={n.type} />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-base text-fg", !n.read && "font-medium")}>
          {n.bookmarked ? <Bookmark aria-label={tr("Bookmarked")} className="mr-1 inline size-3 fill-current align-[-1px] text-warning" /> : null}
          {n.title}
        </p>
        {n.body ? <p className="mt-0.5 truncate-2 text-sm text-fg-muted">{n.body}</p> : null}
        <div className="mt-1 flex min-w-0 items-center gap-2 text-xs text-fg-muted">
          <span className="inline-flex shrink-0 items-center gap-1">
            <NotificationTypeIcon type={n.type} className="size-3" />
            {meta.label}
          </span>
          {project ? (
            <>
              <span aria-hidden className="text-fg-faint">
                ·
              </span>
              <ProjectChip project={project} size="xs" />
            </>
          ) : null}
        </div>
      </div>
      <div className="grid shrink-0 justify-items-end [&>*]:col-start-1 [&>*]:row-start-1">
        <span className="self-center text-xs text-fg-faint tabular-nums transition-opacity group-focus-within:opacity-0 group-hover:opacity-0">
          {dates.formatTimeAgo(n.createdAt, now)}
        </span>
        <div
          role="presentation"
          className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <IconButton size="xs" label={n.read ? tr("Mark as unread") : tr("Mark as read")} onClick={() => setRead(n.id, !n.read)}>
            {n.read ? <Mail /> : <MailCheck />}
          </IconButton>
          <IconButton
            size="xs"
            label={n.bookmarked ? "Remove bookmark" : "Bookmark"}
            active={n.bookmarked}
            className={n.bookmarked ? "text-warning" : undefined}
            onClick={() => toggleBookmark(n.id)}
          >
            <Bookmark className={cn(n.bookmarked && "fill-current")} />
          </IconButton>
          <IconButton size="xs" label={n.archived ? tr("Unarchive") : tr("Archive")} onClick={toggleArchived}>
            {n.archived ? <ArchiveRestore /> : <Archive />}
          </IconButton>
          {canOpen ? (
            <IconButton size="xs" label={tr("Open")} onClick={activate}>
              <SquareArrowOutUpRight />
            </IconButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
