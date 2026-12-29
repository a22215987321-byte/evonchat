import type {
  Attachment,
  DomainEvent,
  ID,
  MutationContext,
  MyTasksSection,
  Subtask,
  SubtaskInput,
  Task,
  TaskInput,
  TaskPatch,
  TaskStatus,
  WorkspaceData,
} from "@worker/types";
import { createId } from "@worker/lib/ids";
import { TASK_PRIORITY_META, TASK_STATUS_META, inferStatusFromSectionName } from "@worker/lib/constants";
import { formatDate } from "@worker/lib/dates";
import { actorName, findMentionedUserIds, logActivity, notify } from "@worker/lib/domain/activity";

/**
 * Task mutations. Every function mutates `data` in place (an immer draft)
 * and returns the domain events the automation engine should evaluate.
 */

function sectionSiblings(data: WorkspaceData, sectionId: ID | null, projectId: ID | null): Task[] {
  return Object.values(data.tasks)
    .filter((t) => t.sectionId === sectionId && t.projectId === projectId)
    .sort((a, b) => a.order - b.order);
}

function renumber(tasks: Task[], key: "order" | "myTasksOrder"): void {
  tasks.forEach((task, index) => {
    task[key] = index;
  });
}

function assigneeSiblings(data: WorkspaceData, assigneeId: ID, section: MyTasksSection): Task[] {
  return Object.values(data.tasks)
    .filter((t) => t.assigneeId === assigneeId && t.myTasksSection === section)
    .sort((a, b) => a.myTasksOrder - b.myTasksOrder);
}

function nextMyTasksOrder(data: WorkspaceData, assigneeId: ID | null, section: MyTasksSection): number {
  if (!assigneeId) return 0;
  const siblings = assigneeSiblings(data, assigneeId, section);
  return siblings.length ? siblings[siblings.length - 1].myTasksOrder + 1 : 0;
}

function firstSectionId(data: WorkspaceData, projectId: ID | null): ID | null {
  if (!projectId) return null;
  const sections = Object.values(data.sections)
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => a.order - b.order);
  return sections[0]?.id ?? null;
}

function touch(task: Task, ctx: MutationContext): void {
  task.updatedAt = ctx.now;
}

function applyStatus(task: Task, status: TaskStatus, ctx: MutationContext, events: DomainEvent[]): void {
  if (task.status === status) return;
  const from = task.status;
  task.status = status;
  events.push({ type: "status_changed", taskId: task.id, from, to: status });
  if (status === "done" && !task.completed) {
    task.completed = true;
    task.completedAt = ctx.now;
    events.push({ type: "task_completed", taskId: task.id });
  } else if (status !== "done" && task.completed) {
    task.completed = false;
    task.completedAt = null;
  }
}

// ---------------------------------------------------------------------------
// Create / update / delete
// ---------------------------------------------------------------------------

export function createTask(
  data: WorkspaceData,
  input: TaskInput,
  ctx: MutationContext,
): { task: Task; events: DomainEvent[] } {
  const events: DomainEvent[] = [];
  const section = input.sectionId ? data.sections[input.sectionId] : undefined;
  const projectId = section ? section.projectId : (input.projectId ?? null);
  const sectionId = section ? section.id : firstSectionId(data, projectId);
  const type = input.type ?? "task";
  const assigneeId = input.assigneeId ?? null;
  const myTasksSection = input.myTasksSection ?? "recently_assigned";
  const status = input.status ?? "not_started";

  const id = createId("task");
  const task: Task = {
    id,
    title: input.title.trim() || "Untitled task",
    description: input.description ?? "",
    type,
    projectId,
    sectionId,
    assigneeId,
    approverId: type === "approval" ? (input.approverId ?? assigneeId ?? ctx.actorId) : null,
    approvalStatus: type === "approval" ? "pending" : null,
    status,
    priority: input.priority ?? "medium",
    startDate: input.startDate ?? null,
    dueDate: input.dueDate ?? null,
    completed: status === "done",
    completedAt: status === "done" ? ctx.now : null,
    order: 0,
    myTasksSection,
    myTasksOrder: nextMyTasksOrder(data, assigneeId, myTasksSection),
    dependencyIds: [],
    attachments: [],
    customFieldValues: input.customFieldValues ?? {},
    createdBy: ctx.source === "automation" ? null : ctx.actorId,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  data.tasks[id] = task;

  const siblings = sectionSiblings(data, sectionId, projectId).filter((t) => t.id !== id);
  const index = input.index === undefined ? siblings.length : Math.max(0, Math.min(input.index, siblings.length));
  siblings.splice(index, 0, task);
  renumber(siblings, "order");

  const typeLabel = type === "task" ? "task" : type;
  logActivity(data, ctx, {
    type: "created",
    taskId: id,
    projectId,
    message: `${actorName(data, ctx)} created this ${typeLabel}`,
  });
  if (assigneeId) {
    notify(data, ctx, {
      type: "task_assigned",
      recipientId: assigneeId,
      taskId: id,
      projectId,
      title: `${actorName(data, ctx)} assigned you a ${typeLabel}`,
      body: task.title,
    });
  }
  if (type === "approval" && task.approverId) {
    notify(data, ctx, {
      type: "approval_requested",
      recipientId: task.approverId,
      taskId: id,
      projectId,
      title: `${actorName(data, ctx)} requested your approval`,
      body: task.title,
    });
  }
  events.push({ type: "task_created", taskId: id });
  return { task, events };
}

export function updateTask(data: WorkspaceData, taskId: ID, patch: TaskPatch, ctx: MutationContext): DomainEvent[] {
  const task = data.tasks[taskId];
  if (!task) return [];
  const events: DomainEvent[] = [];
  const who = actorName(data, ctx);
  const changes: string[] = [];

  if (patch.title !== undefined && patch.title.trim() && patch.title !== task.title) {
    task.title = patch.title.trim();
    changes.push("renamed the task");
  }
  if (patch.description !== undefined && patch.description !== task.description) {
    task.description = patch.description;
    changes.push("updated the description");
  }
  if (patch.type !== undefined && patch.type !== task.type) {
    task.type = patch.type;
    if (patch.type === "approval") {
      task.approvalStatus = task.approvalStatus ?? "pending";
      task.approverId = task.approverId ?? task.assigneeId ?? ctx.actorId;
    } else {
      task.approvalStatus = null;
      task.approverId = null;
    }
    changes.push(`changed the type to ${patch.type}`);
  }
  if (patch.approverId !== undefined && patch.approverId !== task.approverId) {
    task.approverId = patch.approverId;
    if (patch.approverId) {
      notify(data, ctx, {
        type: "approval_requested",
        recipientId: patch.approverId,
        taskId,
        projectId: task.projectId,
        title: `${who} requested your approval`,
        body: task.title,
      });
    }
    changes.push("changed the approver");
  }
  if (patch.assigneeId !== undefined && patch.assigneeId !== task.assigneeId) {
    task.assigneeId = patch.assigneeId;
    task.myTasksSection = "recently_assigned";
    task.myTasksOrder = nextMyTasksOrder(data, patch.assigneeId, "recently_assigned");
    const assignee = patch.assigneeId ? data.users[patch.assigneeId] : undefined;
    changes.push(assignee ? `assigned this to ${assignee.name}` : "removed the assignee");
    if (patch.assigneeId) {
      notify(data, ctx, {
        type: "task_assigned",
        recipientId: patch.assigneeId,
        taskId,
        projectId: task.projectId,
        title: `${who} assigned you a ${task.type === "task" ? "task" : task.type}`,
        body: task.title,
      });
    }
  }
  if (patch.priority !== undefined && patch.priority !== task.priority) {
    task.priority = patch.priority;
    changes.push(`set priority to ${TASK_PRIORITY_META[patch.priority].label}`);
  }
  if (patch.startDate !== undefined && patch.startDate !== task.startDate) {
    task.startDate = patch.startDate;
    changes.push(patch.startDate ? `set the start date to ${formatDate(patch.startDate)}` : "cleared the start date");
  }
  if (patch.dueDate !== undefined && patch.dueDate !== task.dueDate) {
    const previous = task.dueDate;
    task.dueDate = patch.dueDate;
    changes.push(patch.dueDate ? `changed the due date to ${formatDate(patch.dueDate)}` : "cleared the due date");
    if (task.assigneeId) {
      notify(data, ctx, {
        type: "due_date_changed",
        recipientId: task.assigneeId,
        taskId,
        projectId: task.projectId,
        title: `${who} changed the due date`,
        body: `${task.title}: ${previous ? formatDate(previous) : "none"} → ${patch.dueDate ? formatDate(patch.dueDate) : "none"}`,
      });
    }
  }
  if (patch.customFieldValues !== undefined) {
    task.customFieldValues = { ...task.customFieldValues, ...patch.customFieldValues };
    changes.push("updated custom fields");
  }
  if (patch.dependencyIds !== undefined) {
    task.dependencyIds = patch.dependencyIds.filter((id) => id !== taskId && data.tasks[id]);
    changes.push("updated dependencies");
  }
  if (patch.myTasksSection !== undefined && patch.myTasksSection !== task.myTasksSection) {
    task.myTasksSection = patch.myTasksSection;
    task.myTasksOrder = nextMyTasksOrder(data, task.assigneeId, patch.myTasksSection);
  }
  if (patch.status !== undefined && patch.status !== task.status) {
    const wasCompleted = task.completed;
    applyStatus(task, patch.status, ctx, events);
    changes.push(`changed status to ${TASK_STATUS_META[patch.status].label}`);
    if (task.completed && !wasCompleted) {
      logActivity(data, ctx, { type: "completed", taskId, projectId: task.projectId, message: `${who} completed this task` });
      notifyCompleted(data, task, ctx);
    } else if (!task.completed && wasCompleted) {
      logActivity(data, ctx, { type: "reopened", taskId, projectId: task.projectId, message: `${who} reopened this task` });
    }
  }

  if (changes.length) {
    touch(task, ctx);
    const meaningful = changes.filter((c) => !c.startsWith("changed status"));
    if (meaningful.length) {
      logActivity(data, ctx, {
        type: patch.assigneeId !== undefined ? "assigned" : "updated",
        taskId,
        projectId: task.projectId,
        message: `${who} ${meaningful.join(", ")}`,
      });
    }
  }
  return events;
}

function notifyCompleted(data: WorkspaceData, task: Task, ctx: MutationContext): void {
  const who = actorName(data, ctx);
  const recipients = new Set<ID>();
  if (task.assigneeId) recipients.add(task.assigneeId);
  if (task.createdBy) recipients.add(task.createdBy);
  for (const recipientId of recipients) {
    notify(data, ctx, {
      type: "task_completed",
      recipientId,
      taskId: task.id,
      projectId: task.projectId,
      title: `${who} completed a task`,
      body: task.title,
    });
  }
}

export function setTaskCompleted(data: WorkspaceData, taskId: ID, completed: boolean, ctx: MutationContext): DomainEvent[] {
  const task = data.tasks[taskId];
  if (!task || task.completed === completed) return [];
  const events: DomainEvent[] = [];
  const who = actorName(data, ctx);
  if (completed) {
    applyStatus(task, "done", ctx, events);
    task.completed = true;
    task.completedAt = ctx.now;
    if (!events.some((e) => e.type === "task_completed")) events.push({ type: "task_completed", taskId });
    if (task.type === "approval" && task.approvalStatus === "pending") task.approvalStatus = "approved";
    logActivity(data, ctx, { type: "completed", taskId, projectId: task.projectId, message: `${who} completed this task` });
    notifyCompleted(data, task, ctx);
  } else {
    task.completed = false;
    task.completedAt = null;
    if (task.status === "done") applyStatus(task, "not_started", ctx, events);
    if (task.type === "approval" && task.approvalStatus === "approved") task.approvalStatus = "pending";
    logActivity(data, ctx, { type: "reopened", taskId, projectId: task.projectId, message: `${who} reopened this task` });
  }
  touch(task, ctx);
  return events;
}

export function deleteTask(data: WorkspaceData, taskId: ID, ctx: MutationContext): void {
  const task = data.tasks[taskId];
  if (!task) return;
  const { projectId, sectionId, title } = task;
  delete data.tasks[taskId];
  for (const subtask of Object.values(data.subtasks)) if (subtask.taskId === taskId) delete data.subtasks[subtask.id];
  for (const comment of Object.values(data.comments)) if (comment.taskId === taskId) delete data.comments[comment.id];
  for (const activity of Object.values(data.activities)) if (activity.taskId === taskId) delete data.activities[activity.id];
  for (const notification of Object.values(data.notifications))
    if (notification.taskId === taskId) delete data.notifications[notification.id];
  for (const run of Object.values(data.automationRuns)) if (run.taskId === taskId) delete data.automationRuns[run.id];
  for (const submission of Object.values(data.formSubmissions))
    if (submission.taskId === taskId) delete data.formSubmissions[submission.id];
  for (const other of Object.values(data.tasks)) {
    if (other.dependencyIds.includes(taskId)) other.dependencyIds = other.dependencyIds.filter((id) => id !== taskId);
  }
  renumber(sectionSiblings(data, sectionId, projectId), "order");
  logActivity(data, ctx, {
    type: "deleted",
    projectId,
    message: `${actorName(data, ctx)} deleted "${title}"`,
  });
}

// ---------------------------------------------------------------------------
// Moving / ordering
// ---------------------------------------------------------------------------

/**
 * Moves a task into `sectionId` at `index` (appends when omitted). Moving
 * within the same section only reorders; moving across sections emits
 * `task_moved_to_section` and adopts the section's implied status.
 */
export function moveTaskToSection(
  data: WorkspaceData,
  taskId: ID,
  sectionId: ID | null,
  index: number | undefined,
  ctx: MutationContext,
): DomainEvent[] {
  const task = data.tasks[taskId];
  if (!task) return [];
  if (sectionId !== null && !Object.prototype.hasOwnProperty.call(data.sections, sectionId)) return [];
  const target = sectionId ? data.sections[sectionId] : undefined;
  const targetProjectId = target ? target.projectId : task.projectId;
  return moveTask(data, taskId, targetProjectId, target?.id ?? null, index, ctx);
}

/** Moves to a project explicitly; null means no project, not just no section. */
export function moveTaskToProject(
  data: WorkspaceData,
  taskId: ID,
  projectId: ID | null,
  index: number | undefined,
  ctx: MutationContext,
): DomainEvent[] {
  const task = data.tasks[taskId];
  if (!task || task.projectId === projectId) return [];
  if (projectId !== null && !Object.prototype.hasOwnProperty.call(data.projects, projectId)) return [];
  return moveTask(data, taskId, projectId, firstSectionId(data, projectId), index, ctx);
}

/** Shared ordering and events for both section moves and project moves. */
function moveTask(
  data: WorkspaceData,
  taskId: ID,
  targetProjectId: ID | null,
  sectionId: ID | null,
  index: number | undefined,
  ctx: MutationContext,
): DomainEvent[] {
  const task = data.tasks[taskId];
  const events: DomainEvent[] = [];
  const target = sectionId ? data.sections[sectionId] : undefined;
  const fromSectionId = task.sectionId;
  const fromProjectId = task.projectId;
  const changedProject = fromProjectId !== targetProjectId;
  const changedSection = fromSectionId !== sectionId || changedProject;

  const source = sectionSiblings(data, fromSectionId, fromProjectId).filter((t) => t.id !== taskId);
  renumber(source, "order");

  task.sectionId = sectionId;
  task.projectId = targetProjectId;
  if (changedProject) {
    const enabledFields = new Set(targetProjectId ? data.projects[targetProjectId].customFieldIds : []);
    task.customFieldValues = Object.fromEntries(
      Object.entries(task.customFieldValues).filter(([fieldId]) => enabledFields.has(fieldId) && Object.prototype.hasOwnProperty.call(data.customFields, fieldId)),
    );
  }
  const destination = sectionSiblings(data, task.sectionId, task.projectId).filter((t) => t.id !== taskId);
  const at = index === undefined ? destination.length : Math.max(0, Math.min(index, destination.length));
  destination.splice(at, 0, task);
  renumber(destination, "order");

  if (changedSection) {
    touch(task, ctx);
    if (target) {
      const implied = inferStatusFromSectionName(target.name);
      if (implied && !task.completed && implied !== task.status) applyStatus(task, implied, ctx, events);
    }
    const destinationLabel = target ? `"${target.name}"` : changedProject
      ? targetProjectId ? `"${data.projects[targetProjectId].name}" (no section)` : "no project"
      : "no section";
    logActivity(data, ctx, {
      type: "moved",
      taskId,
      projectId: task.projectId,
      message: `${actorName(data, ctx)} moved this task to ${destinationLabel}`,
    });
    events.push({ type: "task_moved_to_section", taskId, fromSectionId, toSectionId: task.sectionId });
  }
  return events;
}

/** Reorders a task inside the current user's My Tasks buckets. No events. */
export function moveTaskInMyTasks(
  data: WorkspaceData,
  taskId: ID,
  section: MyTasksSection,
  index: number | undefined,
  ctx: MutationContext,
): void {
  const task = data.tasks[taskId];
  if (!task || !task.assigneeId) return;
  const assigneeId = task.assigneeId;
  const source = assigneeSiblings(data, assigneeId, task.myTasksSection).filter((t) => t.id !== taskId);
  renumber(source, "myTasksOrder");
  task.myTasksSection = section;
  const destination = assigneeSiblings(data, assigneeId, section).filter((t) => t.id !== taskId);
  const at = index === undefined ? destination.length : Math.max(0, Math.min(index, destination.length));
  destination.splice(at, 0, task);
  renumber(destination, "myTasksOrder");
  touch(task, ctx);
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------

export function approveTask(data: WorkspaceData, taskId: ID, ctx: MutationContext): DomainEvent[] {
  const task = data.tasks[taskId];
  if (!task || task.type !== "approval") return [];
  const events: DomainEvent[] = [];
  const who = actorName(data, ctx);
  task.approvalStatus = "approved";
  applyStatus(task, "done", ctx, events);
  task.completed = true;
  task.completedAt = ctx.now;
  if (!events.some((e) => e.type === "task_completed")) events.push({ type: "task_completed", taskId });
  events.push({ type: "approval_approved", taskId });
  touch(task, ctx);
  logActivity(data, ctx, { type: "approved", taskId, projectId: task.projectId, message: `${who} approved this` });
  addSystemComment(data, taskId, `${who} approved this approval.`, ctx);
  const recipients = new Set<ID>();
  if (task.assigneeId) recipients.add(task.assigneeId);
  if (task.createdBy) recipients.add(task.createdBy);
  for (const recipientId of recipients) {
    notify(data, ctx, {
      type: "task_completed",
      recipientId,
      taskId,
      projectId: task.projectId,
      title: `${who} approved "${task.title}"`,
      body: "The approval was accepted.",
    });
  }
  return events;
}

export function requestChanges(data: WorkspaceData, taskId: ID, reason: string, ctx: MutationContext): DomainEvent[] {
  const task = data.tasks[taskId];
  if (!task || task.type !== "approval") return [];
  const events: DomainEvent[] = [];
  const who = actorName(data, ctx);
  task.approvalStatus = "changes_requested";
  if (task.completed || task.status === "done") {
    task.completed = false;
    task.completedAt = null;
  }
  applyStatus(task, "in_progress", ctx, events);
  touch(task, ctx);
  logActivity(data, ctx, {
    type: "changes_requested",
    taskId,
    projectId: task.projectId,
    message: `${who} requested changes${reason.trim() ? `: ${reason.trim()}` : ""}`,
  });
  addComment(data, taskId, reason.trim() ? `Changes requested: ${reason.trim()}` : "Changes requested.", ctx);
  const recipients = new Set<ID>();
  if (task.assigneeId) recipients.add(task.assigneeId);
  if (task.createdBy) recipients.add(task.createdBy);
  for (const recipientId of recipients) {
    notify(data, ctx, {
      type: "comment_added",
      recipientId,
      taskId,
      projectId: task.projectId,
      title: `${who} requested changes on "${task.title}"`,
      body: reason.trim() || "No reason given.",
    });
  }
  return events;
}

// ---------------------------------------------------------------------------
// Subtasks
// ---------------------------------------------------------------------------

export function addSubtask(data: WorkspaceData, taskId: ID, input: SubtaskInput, ctx: MutationContext): Subtask | null {
  const task = data.tasks[taskId];
  if (!task) return null;
  const siblings = Object.values(data.subtasks).filter((s) => s.taskId === taskId);
  const id = createId("sub");
  const subtask: Subtask = {
    id,
    taskId,
    title: input.title.trim() || "Untitled subtask",
    completed: false,
    assigneeId: input.assigneeId ?? null,
    dueDate: input.dueDate ?? null,
    order: siblings.length,
    createdAt: ctx.now,
  };
  data.subtasks[id] = subtask;
  touch(task, ctx);
  logActivity(data, ctx, {
    type: "subtask",
    taskId,
    projectId: task.projectId,
    message: `${actorName(data, ctx)} added subtask "${subtask.title}"`,
  });
  return subtask;
}

export function updateSubtask(
  data: WorkspaceData,
  subtaskId: ID,
  patch: Partial<Pick<Subtask, "title" | "completed" | "assigneeId" | "dueDate">>,
  ctx: MutationContext,
): void {
  const subtask = data.subtasks[subtaskId];
  if (!subtask) return;
  const task = data.tasks[subtask.taskId];
  const before = subtask.completed;
  if (patch.title !== undefined && patch.title.trim()) subtask.title = patch.title.trim();
  if (patch.completed !== undefined) subtask.completed = patch.completed;
  if (patch.assigneeId !== undefined) subtask.assigneeId = patch.assigneeId;
  if (patch.dueDate !== undefined) subtask.dueDate = patch.dueDate;
  if (task) {
    touch(task, ctx);
    if (patch.completed !== undefined && patch.completed !== before) {
      logActivity(data, ctx, {
        type: "subtask",
        taskId: task.id,
        projectId: task.projectId,
        message: `${actorName(data, ctx)} ${patch.completed ? "completed" : "reopened"} subtask "${subtask.title}"`,
      });
    }
  }
}

export function deleteSubtask(data: WorkspaceData, subtaskId: ID, ctx: MutationContext): void {
  const subtask = data.subtasks[subtaskId];
  if (!subtask) return;
  delete data.subtasks[subtaskId];
  const task = data.tasks[subtask.taskId];
  if (task) {
    touch(task, ctx);
    logActivity(data, ctx, {
      type: "subtask",
      taskId: task.id,
      projectId: task.projectId,
      message: `${actorName(data, ctx)} removed subtask "${subtask.title}"`,
    });
  }
  Object.values(data.subtasks)
    .filter((s) => s.taskId === subtask.taskId)
    .sort((a, b) => a.order - b.order)
    .forEach((s, index) => {
      s.order = index;
    });
}

// ---------------------------------------------------------------------------
// Comments, attachments, dependencies
// ---------------------------------------------------------------------------

export function addComment(data: WorkspaceData, taskId: ID, body: string, ctx: MutationContext): ID | null {
  const task = data.tasks[taskId];
  if (!task || !body.trim()) return null;
  const id = createId("cmt");
  data.comments[id] = {
    id,
    taskId,
    authorId: ctx.source === "automation" ? null : ctx.actorId,
    body: body.trim(),
    isSystem: ctx.source === "automation",
    createdAt: ctx.now,
  };
  touch(task, ctx);
  const who = actorName(data, ctx);
  logActivity(data, ctx, { type: "commented", taskId, projectId: task.projectId, message: `${who} commented` });

  const mentioned = new Set(findMentionedUserIds(data, body));
  for (const userId of mentioned) {
    notify(data, ctx, {
      type: "mention",
      recipientId: userId,
      taskId,
      projectId: task.projectId,
      title: `${who} mentioned you in "${task.title}"`,
      body: body.trim(),
      isMention: true,
    });
  }
  const watchers = new Set<ID>();
  if (task.assigneeId) watchers.add(task.assigneeId);
  if (task.createdBy) watchers.add(task.createdBy);
  for (const recipientId of watchers) {
    if (mentioned.has(recipientId)) continue;
    notify(data, ctx, {
      type: "comment_added",
      recipientId,
      taskId,
      projectId: task.projectId,
      title: `${who} commented on "${task.title}"`,
      body: body.trim(),
    });
  }
  return id;
}

export function addSystemComment(data: WorkspaceData, taskId: ID, body: string, ctx: MutationContext): void {
  const task = data.tasks[taskId];
  if (!task) return;
  const id = createId("cmt");
  data.comments[id] = { id, taskId, authorId: null, body, isSystem: true, createdAt: ctx.now };
}

export function deleteComment(data: WorkspaceData, commentId: ID, ctx: MutationContext): void {
  const comment = data.comments[commentId];
  if (!comment) return;
  delete data.comments[commentId];
  const task = data.tasks[comment.taskId];
  if (task) touch(task, ctx);
}

export function addAttachment(
  data: WorkspaceData,
  taskId: ID,
  input: { name: string; url?: string | null; sizeLabel?: string | null },
  ctx: MutationContext,
): Attachment | null {
  const task = data.tasks[taskId];
  if (!task) return null;
  const attachment: Attachment = {
    id: createId("att"),
    name: input.name.trim() || "Attachment",
    url: input.url ?? null,
    sizeLabel: input.sizeLabel ?? null,
    addedAt: ctx.now,
  };
  task.attachments.push(attachment);
  touch(task, ctx);
  logActivity(data, ctx, {
    type: "attachment",
    taskId,
    projectId: task.projectId,
    message: `${actorName(data, ctx)} attached "${attachment.name}"`,
  });
  return attachment;
}

export function removeAttachment(data: WorkspaceData, taskId: ID, attachmentId: ID, ctx: MutationContext): void {
  const task = data.tasks[taskId];
  if (!task) return;
  const attachment = task.attachments.find((a) => a.id === attachmentId);
  task.attachments = task.attachments.filter((a) => a.id !== attachmentId);
  touch(task, ctx);
  if (attachment) {
    logActivity(data, ctx, {
      type: "attachment",
      taskId,
      projectId: task.projectId,
      message: `${actorName(data, ctx)} removed "${attachment.name}"`,
    });
  }
}

export function addDependency(data: WorkspaceData, taskId: ID, dependsOnId: ID, ctx: MutationContext): void {
  const task = data.tasks[taskId];
  const other = data.tasks[dependsOnId];
  if (!task || !other || taskId === dependsOnId || task.dependencyIds.includes(dependsOnId)) return;
  task.dependencyIds.push(dependsOnId);
  touch(task, ctx);
  logActivity(data, ctx, {
    type: "dependency",
    taskId,
    projectId: task.projectId,
    message: `${actorName(data, ctx)} marked this as blocked by "${other.title}"`,
  });
}

export function removeDependency(data: WorkspaceData, taskId: ID, dependsOnId: ID, ctx: MutationContext): void {
  const task = data.tasks[taskId];
  if (!task) return;
  task.dependencyIds = task.dependencyIds.filter((id) => id !== dependsOnId);
  touch(task, ctx);
  const other = data.tasks[dependsOnId];
  logActivity(data, ctx, {
    type: "dependency",
    taskId,
    projectId: task.projectId,
    message: `${actorName(data, ctx)} removed the dependency on "${other?.title ?? "a task"}"`,
  });
}
