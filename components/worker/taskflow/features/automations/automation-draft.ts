import type {
  Automation,
  AutomationAction,
  AutomationActionType,
  AutomationCondition,
  AutomationConditionType,
  AutomationTrigger,
  AutomationTriggerType,
  ID,
  Section,
  WorkspaceData,
} from "@worker/types";

/**
 * Builder draft model + validation. A draft is a rule without identity; the
 * builder turns it into `createAutomation` / `updateAutomation` input.
 */

export interface AutomationDraft {
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
}

/** Display order in the builder dropdowns. */
export const TRIGGER_TYPES: AutomationTriggerType[] = [
  "task_created",
  "task_moved_to_section",
  "task_completed",
  "due_date_reached",
  "status_changed",
  "approval_approved",
];
export const CONDITION_TYPES: AutomationConditionType[] = ["section_equals", "priority_equals", "status_equals", "task_type_equals"];
export const ACTION_TYPES: AutomationActionType[] = ["move_to_section", "mark_complete", "change_priority", "change_status", "add_comment"];

export function defaultTrigger(type: AutomationTriggerType): AutomationTrigger {
  switch (type) {
    case "task_moved_to_section":
      return { type, sectionId: null };
    case "status_changed":
      return { type, status: null };
    default:
      return { type };
  }
}

export function defaultCondition(type: AutomationConditionType, sections: Section[]): AutomationCondition {
  switch (type) {
    case "section_equals":
      return { type, sectionId: sections[0]?.id ?? "" };
    case "priority_equals":
      return { type, priority: "high" };
    case "status_equals":
      return { type, status: "in_progress" };
    default:
      return { type: "task_type_equals", taskType: "task" };
  }
}

export function defaultAction(type: AutomationActionType, sections: Section[]): AutomationAction {
  switch (type) {
    case "move_to_section":
      return { type, sectionId: sections[0]?.id ?? "" };
    case "change_priority":
      return { type, priority: "high" };
    case "change_status":
      return { type, status: "in_progress" };
    case "add_comment":
      return { type, body: "" };
    default:
      return { type: "mark_complete" };
  }
}

export function emptyDraft(): AutomationDraft {
  return { name: "", trigger: defaultTrigger("task_created"), conditions: [], actions: [] };
}

/** Copies a saved rule into a draft (fresh arrays so edits never touch the store snapshot). */
export function draftFromRule(rule: Automation): AutomationDraft {
  return {
    name: rule.name,
    trigger: { ...rule.trigger },
    conditions: rule.conditions.map((c) => ({ ...c })),
    actions: rule.actions.map((a) => ({ ...a })),
  };
}

export interface DraftErrors {
  name?: string;
  trigger?: string;
  /** Shown under the action list when there are no actions at all. */
  actions?: string;
  /** Keyed by row index. */
  conditionRows: Record<number, string>;
  actionRows: Record<number, string>;
}

const CHOOSE_SECTION = "Choose a section.";

function sectionInProject(data: Pick<WorkspaceData, "sections">, projectId: ID, sectionId: ID | null): boolean {
  if (!sectionId) return false;
  const section = data.sections[sectionId];
  return Boolean(section && section.projectId === projectId);
}

export function validateDraft(draft: AutomationDraft, data: Pick<WorkspaceData, "sections">, projectId: ID): DraftErrors {
  const errors: DraftErrors = { conditionRows: {}, actionRows: {} };
  if (!draft.name.trim()) errors.name = "Give the rule a name.";
  if (draft.trigger.type === "task_moved_to_section" && draft.trigger.sectionId !== null && !sectionInProject(data, projectId, draft.trigger.sectionId)) {
    errors.trigger = "That section no longer exists — pick another or use any section.";
  }
  draft.conditions.forEach((condition, index) => {
    if (condition.type === "section_equals" && !sectionInProject(data, projectId, condition.sectionId)) errors.conditionRows[index] = CHOOSE_SECTION;
  });
  if (!draft.actions.length) errors.actions = "Add at least one action.";
  draft.actions.forEach((action, index) => {
    if (action.type === "move_to_section" && !sectionInProject(data, projectId, action.sectionId)) errors.actionRows[index] = CHOOSE_SECTION;
    if (action.type === "add_comment" && !action.body.trim()) errors.actionRows[index] = "Enter the comment text.";
  });
  return errors;
}

export function hasDraftErrors(errors: DraftErrors): boolean {
  return Boolean(
    errors.name || errors.trigger || errors.actions || Object.keys(errors.conditionRows).length || Object.keys(errors.actionRows).length,
  );
}
