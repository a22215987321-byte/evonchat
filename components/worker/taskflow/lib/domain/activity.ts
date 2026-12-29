import type { ActivityType, ID, MutationContext, NotificationType, WorkspaceData } from "@worker/types";
import { createId } from "@worker/lib/ids";

/**
 * Activity + notification writers shared by every domain mutation.
 * They mutate the given `data` in place (call them on an immer draft).
 */

export interface ActivityInput {
  type: ActivityType;
  message: string;
  taskId?: ID | null;
  projectId?: ID | null;
}

export function logActivity(data: WorkspaceData, ctx: MutationContext, input: ActivityInput): void {
  const id = createId("act");
  data.activities[id] = {
    id,
    type: input.type,
    taskId: input.taskId ?? null,
    projectId: input.projectId ?? null,
    actorId: ctx.source === "automation" ? null : ctx.actorId,
    message: input.message,
    createdAt: ctx.now,
  };
}

export interface NotifyInput {
  type: NotificationType;
  recipientId: ID;
  title: string;
  body: string;
  taskId?: ID | null;
  projectId?: ID | null;
  isMention?: boolean;
}

/** Creates a notification unless the recipient is the actor themself. */
export function notify(data: WorkspaceData, ctx: MutationContext, input: NotifyInput): void {
  if (!data.users[input.recipientId]) return;
  if (ctx.source !== "automation" && input.recipientId === ctx.actorId) return;
  const id = createId("ntf");
  data.notifications[id] = {
    id,
    type: input.type,
    recipientId: input.recipientId,
    actorId: ctx.source === "automation" ? null : ctx.actorId,
    taskId: input.taskId ?? null,
    projectId: input.projectId ?? null,
    title: input.title,
    body: input.body,
    read: false,
    bookmarked: false,
    archived: false,
    isMention: input.isMention ?? false,
    createdAt: ctx.now,
  };
}

export function actorName(data: WorkspaceData, ctx: MutationContext): string {
  if (ctx.source === "automation") return "An automation";
  if (ctx.source === "form") return "A form submission";
  return data.users[ctx.actorId]?.name ?? "Someone";
}

/** Finds users mentioned as `@First Last` or `@First` in a comment body. */
export function findMentionedUserIds(data: WorkspaceData, body: string): ID[] {
  const lower = body.toLowerCase();
  const ids: ID[] = [];
  for (const user of Object.values(data.users)) {
    const full = `@${user.name.toLowerCase()}`;
    const first = `@${user.name.split(" ")[0].toLowerCase()}`;
    if (lower.includes(full) || new RegExp(`${escapeRegExp(first)}(?![a-z])`).test(lower)) ids.push(user.id);
  }
  return ids;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
