import type {
  Automation,
  AutomationAction,
  AutomationCondition,
  AutomationExecution,
  AutomationTrigger,
  DomainEvent,
  ID,
  ISODate,
  MutationContext,
  Task,
  WorkspaceData,
} from "@worker/types";
import { createId } from "@worker/lib/ids";
import { TASK_PRIORITY_META, TASK_STATUS_META } from "@worker/lib/constants";
import { logActivity } from "@worker/lib/domain/activity";
import { addComment, moveTaskToSection, setTaskCompleted, updateTask } from "@worker/lib/domain/tasks";

/**
 * Automation engine: WHEN (trigger) -> CHECK IF (conditions) -> DO THIS (actions).
 *
 * `runAutomations` is pure over the given `data` (call it on an immer draft):
 * it evaluates every rule against the incoming events, applies matching
 * actions through the normal domain mutators, and feeds any events those
 * mutations produce back into the queue so rules can chain. A per-run
 * `fired` set stops the same rule from re-firing for the same task, which
 * makes cycles impossible.
 */

const MAX_EVENTS_PER_RUN = 200;

export function triggerMatches(trigger: AutomationTrigger, event: DomainEvent): boolean {
  switch (trigger.type) {
    case "task_created":
      return event.type === "task_created";
    case "task_completed":
      return event.type === "task_completed";
    case "approval_approved":
      return event.type === "approval_approved";
    case "due_date_reached":
      return event.type === "due_date_reached";
    case "task_moved_to_section":
      return (
        event.type === "task_moved_to_section" && (trigger.sectionId === null || trigger.sectionId === event.toSectionId)
      );
    case "status_changed":
      return event.type === "status_changed" && (trigger.status === null || trigger.status === event.to);
    default:
      return false;
  }
}

export function conditionHolds(condition: AutomationCondition, task: Task): boolean {
  switch (condition.type) {
    case "section_equals":
      return task.sectionId === condition.sectionId;
    case "priority_equals":
      return task.priority === condition.priority;
    case "status_equals":
      return task.status === condition.status;
    case "task_type_equals":
      return task.type === condition.taskType;
    default:
      return false;
  }
}

/** Human-readable description of what an action does (used in logs and the builder). */
export function describeAction(data: WorkspaceData, action: AutomationAction): string {
  switch (action.type) {
    case "move_to_section":
      return `moved to "${data.sections[action.sectionId]?.name ?? "a section"}"`;
    case "mark_complete":
      return "marked complete";
    case "change_priority":
      return `priority set to ${TASK_PRIORITY_META[action.priority].label}`;
    case "change_status":
      return `status set to ${TASK_STATUS_META[action.status].label}`;
    case "add_comment":
      return "comment added";
    default:
      return "updated";
  }
}

function applyAction(
  data: WorkspaceData,
  task: Task,
  action: AutomationAction,
  ctx: MutationContext,
): { events: DomainEvent[]; applied: boolean } {
  switch (action.type) {
    case "move_to_section": {
      const section = data.sections[action.sectionId];
      if (!section || section.projectId !== task.projectId || task.sectionId === section.id) return { events: [], applied: false };
      return { events: moveTaskToSection(data, task.id, section.id, undefined, ctx), applied: true };
    }
    case "mark_complete": {
      if (task.completed) return { events: [], applied: false };
      return { events: setTaskCompleted(data, task.id, true, ctx), applied: true };
    }
    case "change_priority": {
      if (task.priority === action.priority) return { events: [], applied: false };
      return { events: updateTask(data, task.id, { priority: action.priority }, ctx), applied: true };
    }
    case "change_status": {
      if (task.status === action.status) return { events: [], applied: false };
      return { events: updateTask(data, task.id, { status: action.status }, ctx), applied: true };
    }
    case "add_comment": {
      addComment(data, task.id, action.body || "Automation ran.", ctx);
      return { events: [], applied: true };
    }
    default:
      return { events: [], applied: false };
  }
}

function alreadyRanForDueDate(data: WorkspaceData, automationId: ID, taskId: ID, dueDate: ISODate): boolean {
  return Object.values(data.automationRuns).some(
    (run) => run.automationId === automationId && run.taskId === taskId && run.dueDate === dueDate,
  );
}

export function runAutomations(data: WorkspaceData, initialEvents: DomainEvent[], ctx: MutationContext): AutomationExecution[] {
  const executions: AutomationExecution[] = [];
  const queue: DomainEvent[] = [...initialEvents];
  const fired = new Set<string>();
  const automationCtx: MutationContext = { ...ctx, source: "automation" };
  let processed = 0;

  while (queue.length && processed < MAX_EVENTS_PER_RUN) {
    const event = queue.shift() as DomainEvent;
    processed += 1;
    const task = data.tasks[event.taskId];
    if (!task || !task.projectId) continue;

    const rules = Object.values(data.automations)
      .filter((rule) => rule.enabled && rule.projectId === task.projectId && triggerMatches(rule.trigger, event))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    for (const rule of rules) {
      const key = `${rule.id}:${task.id}`;
      if (fired.has(key)) continue;
      if (event.type === "due_date_reached" && alreadyRanForDueDate(data, rule.id, task.id, event.dueDate)) continue;
      if (!rule.conditions.every((condition) => conditionHolds(condition, task))) continue;
      fired.add(key);

      const summaries: string[] = [];
      for (const action of rule.actions) {
        const current = data.tasks[task.id];
        if (!current) break;
        const { events, applied } = applyAction(data, current, action, automationCtx);
        if (applied) summaries.push(describeAction(data, action));
        queue.push(...events);
      }

      recordRun(data, rule, task, event, summaries, ctx);
      executions.push({
        automationId: rule.id,
        automationName: rule.name,
        taskId: task.id,
        taskTitle: task.title,
        summary: summaries.length ? summaries.join(", ") : "no changes needed",
      });
    }
  }
  return executions;
}

function recordRun(
  data: WorkspaceData,
  rule: Automation,
  task: Task,
  event: DomainEvent,
  summaries: string[],
  ctx: MutationContext,
): void {
  const summary = summaries.length ? summaries.join(", ") : "no changes needed";
  rule.runCount += 1;
  rule.lastRunAt = ctx.now;
  const runId = createId("run");
  data.automationRuns[runId] = {
    id: runId,
    automationId: rule.id,
    taskId: task.id,
    trigger: event.type,
    dueDate: event.type === "due_date_reached" ? event.dueDate : null,
    summary,
    createdAt: ctx.now,
  };
  logActivity(data, { ...ctx, source: "automation" }, {
    type: "automation",
    taskId: task.id,
    projectId: task.projectId,
    message: `Rule "${rule.name}" ran: ${summary}`,
  });
}

/**
 * Builds `due_date_reached` events for every incomplete task whose due date
 * has arrived and which has a matching, not-yet-run rule in its project.
 * Call on hydrate and on an interval; the engine dedupes via automationRuns.
 */
export function collectDueDateEvents(data: WorkspaceData, today: ISODate): DomainEvent[] {
  const projectsWithRules = new Set(
    Object.values(data.automations)
      .filter((rule) => rule.enabled && rule.trigger.type === "due_date_reached")
      .map((rule) => rule.projectId),
  );
  if (projectsWithRules.size === 0) return [];
  const events: DomainEvent[] = [];
  for (const task of Object.values(data.tasks)) {
    if (task.completed || !task.dueDate || !task.projectId || task.dueDate > today) continue;
    if (!projectsWithRules.has(task.projectId)) continue;
    const pending = Object.values(data.automations).some(
      (rule) =>
        rule.enabled &&
        rule.projectId === task.projectId &&
        rule.trigger.type === "due_date_reached" &&
        !alreadyRanForDueDate(data, rule.id, task.id, task.dueDate as ISODate),
    );
    if (pending) events.push({ type: "due_date_reached", taskId: task.id, dueDate: task.dueDate });
  }
  return events;
}
