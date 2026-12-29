"use client";

import { useT } from "@worker/lib/i18n";

import { AtSign, Bell, CalendarClock, CircleCheck, FolderKanban, MessageSquare, ShieldCheck, UserPlus, Zap, type LucideIcon } from "lucide-react";
import type { NotificationType, User } from "@worker/types";
import { NOTIFICATION_TYPE_META } from "@worker/lib/constants";
import { Avatar } from "@worker/components/ui/avatar";
import { cn } from "@worker/lib/utils";

/** Local map from the icon names in `NOTIFICATION_TYPE_META` to lucide components. */
const ICONS: Record<string, LucideIcon> = { UserPlus, CircleCheck, MessageSquare, AtSign, CalendarClock, ShieldCheck, FolderKanban };

const TONES: Record<NotificationType, string> = {
  task_assigned: "text-primary",
  task_completed: "text-success",
  comment_added: "text-fg-secondary",
  mention: "text-primary",
  due_date_changed: "text-warning",
  approval_requested: "text-indigo-600",
  project_update: "text-fg-secondary",
};

export function notificationIcon(type: NotificationType): LucideIcon {
  return ICONS[NOTIFICATION_TYPE_META[type].icon] ?? Bell;
}

export function NotificationTypeIcon({ type, className }: { type: NotificationType; className?: string }) {
  const Icon = notificationIcon(type);
  return <Icon className={cn("size-3.5 shrink-0", TONES[type], className)} aria-hidden />;
}

/** Actor avatar (or a Zap "system" avatar for automations) with the type icon pinned to its corner. */
export function NotificationAvatar({ actor, type }: { actor: User | undefined; type: NotificationType }) {
  const tr = useT();
  return (
    <span className="relative inline-flex shrink-0">
      {actor ? (
        <Avatar user={actor} size="md" />
      ) : (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-surface-muted text-fg-muted" title={tr("Automation")} aria-label={tr("Automation")}>
          <Zap className="size-4" />
        </span>
      )}
      <span className="absolute -bottom-1 -right-1 inline-flex size-4 items-center justify-center rounded-full border border-line bg-surface shadow-xs">
        <NotificationTypeIcon type={type} className="size-2.5" />
      </span>
    </span>
  );
}
