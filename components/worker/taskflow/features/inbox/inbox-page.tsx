"use client";

import { useT } from "@worker/lib/i18n";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "@worker/navigation";
import { Archive, AtSign, Bookmark, Inbox, ListFilter, MailCheck } from "lucide-react";
import type { Notification } from "@worker/types";
import { NOTIFICATION_TYPE_META } from "@worker/lib/constants";
import { toISODate } from "@worker/lib/dates";
import { selectMyNotifications } from "@worker/lib/selectors";
import { pluralize } from "@worker/lib/utils";
import { useNow } from "@worker/hooks";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { PageHeader, Toolbar } from "@worker/components/layout/page-header";
import { Button } from "@worker/components/ui/button";
import { Switch } from "@worker/components/ui/checkbox";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { EmptyState } from "@worker/components/ui/misc";
import { Tabs, type TabItem } from "@worker/components/ui/tabs";
import { useOpenTaskAnywhere } from "@worker/features/home/open-task";
import { NotificationTypeIcon } from "@worker/features/inbox/notification-icon";
import { NotificationRow } from "@worker/features/inbox/notification-row";
import {
  INBOX_EMPTY_STATE,
  INBOX_TABS,
  NOTIFICATION_TYPES,
  countByTab,
  filterNotifications,
  groupNotificationsByDay,
  useInboxFilters,
  type InboxTab,
  type InboxTypeFilter,
} from "@worker/features/inbox/use-inbox-filters";

const TYPE_OPTIONS: DropdownOption<InboxTypeFilter>[] = [
  { value: "all", label: "All types", icon: <ListFilter /> },
  ...NOTIFICATION_TYPES.map((type) => ({ value: type, label: NOTIFICATION_TYPE_META[type].label, icon: <NotificationTypeIcon type={type} /> })),
];

const TAB_ICONS: Record<InboxTab, ReactNode> = {
  activity: <Inbox />,
  bookmarks: <Bookmark />,
  archive: <Archive />,
  mentions: <AtSign />,
};

/** Notifications for the current user, grouped by day, with bookmark / archive / mention tabs. */
export function InboxPage() {
  const tr = useT();
  const data = useWorkspaceData();
  const router = useRouter();
  const now = useNow();
  const today = toISODate(now);
  const markAllRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const archiveAll = useWorkspaceStore((s) => s.archiveAllNotifications);
  const setRead = useWorkspaceStore((s) => s.setNotificationRead);
  const confirm = useUIStore((s) => s.confirm);
  const openTaskAnywhere = useOpenTaskAnywhere();
  const { tab, setTab, type, setType, unreadOnly, setUnreadOnly, hasFilters, clearFilters } = useInboxFilters();

  const mine = useMemo(() => selectMyNotifications(data), [data]);
  const counts = useMemo(() => countByTab(mine), [mine]);
  const unread = useMemo(() => mine.filter((n) => !n.read && !n.archived).length, [mine]);
  const visible = useMemo(() => filterNotifications(mine, tab, type, unreadOnly), [mine, tab, type, unreadOnly]);
  const groups = useMemo(() => groupNotificationsByDay(visible, today), [visible, today]);

  // Day labels stick right under the sticky page header, whose height depends on its content.
  const rootRef = useRef<HTMLDivElement>(null);
  const [stickyTop, setStickyTop] = useState(0);
  useEffect(() => {
    const header = rootRef.current?.firstElementChild;
    if (!(header instanceof HTMLElement) || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setStickyTop(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const open = (notification: Notification) => {
    if (!notification.read) setRead(notification.id, true);
    const task = notification.taskId ? data.tasks[notification.taskId] : undefined;
    if (task) {
      openTaskAnywhere(task);
      return;
    }
    if (notification.projectId && data.projects[notification.projectId]) {
      router.push(`/projects/${notification.projectId}/list`);
      return;
    }
    if (notification.taskId || notification.projectId) {
      toast.info("No longer available", "The task or project this notification refers to was deleted.");
    }
  };

  const onMarkAllRead = () => {
    markAllRead();
    toast.success("All caught up", "Every notification is now marked as read.");
  };

  const onArchiveAll = async () => {
    const ok = await confirm({
      title: "Archive all notifications?",
      description: `${pluralize(counts.activity, "notification")} will move to the Archive tab. Bookmarks stay bookmarked.`,
      confirmLabel: "Archive all",
    });
    if (!ok) return;
    archiveAll();
    toast.success("Inbox archived", "Find everything under the Archive tab.");
  };

  const tabItems: TabItem<InboxTab>[] = INBOX_TABS.map((item) => ({
    value: item.value,
    label: item.label,
    icon: TAB_ICONS[item.value],
    count: counts[item.value],
  }));
  const empty = INBOX_EMPTY_STATE[tab];

  return (
    <div ref={rootRef} className="flex min-h-full flex-col" style={{ "--inbox-sticky-top": `${stickyTop}px` } as CSSProperties}>
      <PageHeader
        flush
        icon={<Inbox />}
        title={tr("Inbox")}
        description={`${unread} unread`}
        actions={
          <>
            <Button variant="outline" size="sm" icon={<MailCheck />} onClick={onMarkAllRead} disabled={unread === 0}>
              {tr("Mark all as read")}</Button>
            <Button variant="outline" size="sm" icon={<Archive />} onClick={onArchiveAll} disabled={counts.activity === 0}>
              {tr("Archive all")}</Button>
          </>
        }
        tabs={<Tabs<InboxTab> items={tabItems} value={tab} onChange={setTab} />}
      />
      <Toolbar>
        <DropdownSelect<InboxTypeFilter> value={type} options={TYPE_OPTIONS} onChange={setType} size="sm" label={tr("Filter by type")} />
        <span className="inline-flex items-center gap-2 pl-1">
          <Switch id="inbox-unread-only" size="sm" checked={unreadOnly} onChange={setUnreadOnly} label={tr("Unread only")} />
          <label htmlFor="inbox-unread-only" className="cursor-pointer select-none text-sm text-fg-secondary">
            {tr("Unread only")}</label>
        </span>
        {hasFilters ? (
          <Button variant="ghost" size="xs" onClick={clearFilters}>
            {tr("Clear filters")}</Button>
        ) : null}
      </Toolbar>
      <div className="flex-1">
        {groups.length === 0 ? (
          hasFilters && counts[tab] > 0 ? (
            <EmptyState
              icon={<ListFilter />}
              title={tr("No notifications match")}
              description={tr("Try another type or turn off “Unread only”.")}
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  {tr("Clear filters")}</Button>
              }
            />
          ) : (
            <EmptyState icon={TAB_ICONS[tab]} title={empty.title} description={empty.description} />
          )
        ) : (
          groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <div className="sticky top-(--inbox-sticky-top) z-10 flex h-7 items-center border-b border-line bg-surface-muted/95 px-6 text-xs font-medium uppercase tracking-wide text-fg-muted backdrop-blur">
                {group.label}
              </div>
              {group.items.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  actor={notification.actorId ? data.users[notification.actorId] : undefined}
                  project={notification.projectId ? data.projects[notification.projectId] : undefined}
                  canOpen={Boolean(
                    (notification.taskId && data.tasks[notification.taskId]) || (notification.projectId && data.projects[notification.projectId]),
                  )}
                  now={now}
                  onOpen={open}
                />
              ))}
            </section>
          ))
        )}
      </div>
    </div>
  );
}
