import type { Automation, AutomationAction, AutomationCondition, AutomationTrigger, ID, WorkspaceData } from "@worker/types";
import { TASK_PRIORITY_META, TASK_STATUS_META, TASK_TYPE_META } from "@worker/lib/constants";

/**
 * Plain-English descriptions of automation rules, used by the rule list,
 * the builder's live preview and the quick starts. Only section names are
 * looked up, so a `Pick<WorkspaceData, "sections">` is enough.
 */

export type SectionSource = Pick<WorkspaceData, "sections">;

/** The parts of a rule the describers care about (a saved rule or a draft). */
export type AutomationShape = Pick<Automation, "trigger" | "conditions" | "actions">;

const DELETED_SECTION = "a deleted section";

export function sectionLabel(data: SectionSource, sectionId: ID | null | undefined, fallback = DELETED_SECTION): string {
  if (!sectionId) return fallback;
  return data.sections[sectionId]?.name ?? fallback;
}

/** "a", "a and b", "a, b and c". */
export function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function describeTrigger(trigger: AutomationTrigger, data: SectionSource): string {
  switch (trigger.type) {
    case "task_created":
      return "a task is created";
    case "task_moved_to_section":
      return trigger.sectionId === null
        ? "a task is moved to any section"
        : `a task is moved to "${sectionLabel(data, trigger.sectionId)}"`;
    case "task_completed":
      return "a task is completed";
    case "due_date_reached":
      return "a task's due date is reached";
    case "status_changed":
      return trigger.status === null ? "the status changes" : `the status changes to ${TASK_STATUS_META[trigger.status].label}`;
    case "approval_approved":
      return "an approval is approved";
    default:
      return "something happens";
  }
}

export function describeCondition(condition: AutomationCondition, data: SectionSource): string {
  switch (condition.type) {
    case "section_equals":
      return `section is "${sectionLabel(data, condition.sectionId, "not set")}"`;
    case "priority_equals":
      return `priority is ${TASK_PRIORITY_META[condition.priority].label}`;
    case "status_equals":
      return `status is ${TASK_STATUS_META[condition.status].label}`;
    case "task_type_equals":
      return `task type is ${TASK_TYPE_META[condition.taskType].label}`;
    default:
      return "a condition holds";
  }
}

export function describeAction(action: AutomationAction, data: SectionSource): string {
  switch (action.type) {
    case "move_to_section":
      return `move to "${sectionLabel(data, action.sectionId, "a section")}"`;
    case "mark_complete":
      return "mark complete";
    case "change_priority":
      return `set priority to ${TASK_PRIORITY_META[action.priority].label}`;
    case "change_status":
      return `set status to ${TASK_STATUS_META[action.status].label}`;
    case "add_comment":
      return "add a comment";
    default:
      return "update the task";
  }
}

/**
 * e.g. `When a task is moved to "Done", if priority is Urgent, then mark
 * complete and add a comment`.
 */
export function describeAutomation(rule: AutomationShape, data: SectionSource): string {
  const when = describeTrigger(rule.trigger, data);
  const checks = rule.conditions.length ? `, if ${joinList(rule.conditions.map((c) => describeCondition(c, data)))}` : "";
  const does = rule.actions.length ? joinList(rule.actions.map((a) => describeAction(a, data))) : "do nothing";
  return `When ${when}${checks}, then ${does}`;
}
