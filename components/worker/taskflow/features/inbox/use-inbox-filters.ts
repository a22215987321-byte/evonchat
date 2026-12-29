"use client";

import { useCallback, useState } from "react";
import type { ISODate, ISODateTime, Notification, NotificationType } from "@worker/types";
import { NOTIFICATION_TYPE_META } from "@worker/lib/constants";
import { addDays, startOfWeek, toISODate } from "@worker/lib/dates";
import { useLocalPreference } from "@worker/hooks";

/**
 * View state + pure helpers for the Inbox. The selected tab is remembered per
 * browser; the type filter and "unread only" toggle reset on every visit.
 */

export type InboxTab = "activity" | "bookmarks" | "archive" | "mentions";
export type InboxTypeFilter = NotificationType | "all";

export const INBOX_TABS: Array<{ value: InboxTab; label: string }> = [
  { value: "activity", label: "Activity" },
  { value: "bookmarks", label: "Bookmarks" },
  { value: "archive", label: "Archive" },
  { value: "mentions", label: "@Mentioned" },
];

export const NOTIFICATION_TYPES = Object.keys(NOTIFICATION_TYPE_META) as NotificationType[];

export const INBOX_EMPTY_STATE: Record<InboxTab, { title: string; description: string }> = {
  activity: { title: "You're all caught up", description: "New activity on your tasks and projects will land here." },
  bookmarks: { title: "No bookmarks yet", description: "Bookmark a notification to keep it within reach." },
  archive: { title: "Nothing archived", description: "Archived notifications stay here in case you need them again." },
  mentions: { title: "No mentions", description: "You'll see it here when someone @mentions you." },
};

const DEFAULT_TAB: InboxTab = "activity";
const DEFAULT_TYPE: InboxTypeFilter = "all";

export function isInTab(notification: Notification, tab: InboxTab): boolean {
  switch (tab) {
    case "bookmarks":
      return notification.bookmarked;
    case "archive":
      return notification.archived;
    case "mentions":
      return notification.isMention && !notification.archived;
    default:
      return !notification.archived;
  }
}

export function countByTab(list: Notification[]): Record<InboxTab, number> {
  const counts: Record<InboxTab, number> = { activity: 0, bookmarks: 0, archive: 0, mentions: 0 };
  for (const notification of list) {
    for (const tab of INBOX_TABS) if (isInTab(notification, tab.value)) counts[tab.value] += 1;
  }
  return counts;
}

export function filterNotifications(list: Notification[], tab: InboxTab, type: InboxTypeFilter, unreadOnly: boolean): Notification[] {
  return list.filter((n) => isInTab(n, tab) && (type === "all" || n.type === type) && (!unreadOnly || !n.read));
}

export interface NotificationGroup {
  label: string;
  items: Notification[];
}

export function notificationDayLabel(createdAt: ISODateTime, today: ISODate): string {
  const date = toISODate(new Date(createdAt));
  if (date >= today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date >= startOfWeek(today)) return "Earlier this week";
  return "Older";
}

/** Buckets a newest-first list into consecutive day groups. */
export function groupNotificationsByDay(list: Notification[], today: ISODate): NotificationGroup[] {
  const groups: NotificationGroup[] = [];
  for (const notification of list) {
    const label = notificationDayLabel(notification.createdAt, today);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(notification);
    else groups.push({ label, items: [notification] });
  }
  return groups;
}

export function useInboxFilters() {
  const [tab, setTab] = useLocalPreference<InboxTab>("inbox.tab", DEFAULT_TAB);
  const [type, setType] = useState<InboxTypeFilter>(DEFAULT_TYPE);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const hasFilters = type !== DEFAULT_TYPE || unreadOnly;
  const clearFilters = useCallback(() => {
    setType(DEFAULT_TYPE);
    setUnreadOnly(false);
  }, []);
  return { tab, setTab, type, setType, unreadOnly, setUnreadOnly, hasFilters, clearFilters };
}
