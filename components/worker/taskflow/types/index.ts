/**
 * TaskFlow domain model.
 *
 * Every entity lives in a normalized `Record<ID, Entity>` map inside
 * `WorkspaceData`. Nothing in the UI should hold domain data of its own;
 * components read from the workspace store and call store actions.
 */

export type ID = string;
/** Calendar date, `YYYY-MM-DD`, no timezone. */
export type ISODate = string;
/** Full ISO-8601 timestamp. */
export type ISODateTime = string;

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type TaskType = "task" | "approval" | "milestone";
export const TASK_TYPES: TaskType[] = ["task", "approval", "milestone"];

export type TaskPriority = "low" | "medium" | "high" | "urgent";
export const TASK_PRIORITIES: TaskPriority[] = ["low", "medium", "high", "urgent"];

export type TaskStatus = "not_started" | "in_progress" | "blocked" | "review" | "done";
export const TASK_STATUSES: TaskStatus[] = ["not_started", "in_progress", "blocked", "review", "done"];

export type ApprovalStatus = "pending" | "approved" | "changes_requested";

export type ProjectStatus = "on_track" | "at_risk" | "off_track" | "on_hold" | "complete";
export const PROJECT_STATUSES: ProjectStatus[] = ["on_track", "at_risk", "off_track", "on_hold", "complete"];

export type MyTasksSection = "recently_assigned" | "today" | "this_week" | "next_week" | "later";
export const MY_TASKS_SECTIONS: MyTasksSection[] = ["recently_assigned", "today", "this_week", "next_week", "later"];

export type NotificationType =
  | "task_assigned"
  | "task_completed"
  | "comment_added"
  | "mention"
  | "due_date_changed"
  | "approval_requested"
  | "project_update";

export type ActivityType =
  | "created"
  | "updated"
  | "completed"
  | "reopened"
  | "moved"
  | "assigned"
  | "commented"
  | "approved"
  | "changes_requested"
  | "subtask"
  | "dependency"
  | "attachment"
  | "automation"
  | "deleted";

export type CustomFieldType = "text" | "number" | "dropdown" | "checkbox";
export const CUSTOM_FIELD_TYPES: CustomFieldType[] = ["text", "number", "dropdown", "checkbox"];
export type CustomFieldValue = string | number | boolean | null;

export type FormFieldType = "text" | "long_text" | "dropdown";
export const FORM_FIELD_TYPES: FormFieldType[] = ["text", "long_text", "dropdown"];

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

export interface User {
  id: ID;
  name: string;
  email: string;
  initials: string;
  /** Hex color used for the avatar background. */
  color: string;
  title: string;
}

export interface Project {
  id: ID;
  name: string;
  description: string;
  /** Hex color used for the project dot / accent. */
  color: string;
  status: ProjectStatus;
  startDate: ISODate | null;
  dueDate: ISODate | null;
  favorite: boolean;
  ownerId: ID;
  memberIds: ID[];
  /** Custom fields enabled for this project (ordered). */
  customFieldIds: ID[];
  templateId: ID | null;
  archived: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface Section {
  id: ID;
  projectId: ID;
  name: string;
  order: number;
  createdAt: ISODateTime;
}

export interface Attachment {
  id: ID;
  name: string;
  /** Optional link target; local-only attachments just carry a name. */
  url: string | null;
  sizeLabel: string | null;
  addedAt: ISODateTime;
}

export interface Task {
  id: ID;
  title: string;
  description: string;
  type: TaskType;
  projectId: ID | null;
  sectionId: ID | null;
  assigneeId: ID | null;
  /** Approvals only. */
  approverId: ID | null;
  /** Approvals only; `null` for plain tasks and milestones. */
  approvalStatus: ApprovalStatus | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: ISODate | null;
  dueDate: ISODate | null;
  completed: boolean;
  completedAt: ISODateTime | null;
  /** Position inside its section (0-based, renumbered on reorder). */
  order: number;
  /** Which My Tasks bucket the assignee filed this task under. */
  myTasksSection: MyTasksSection;
  myTasksOrder: number;
  dependencyIds: ID[];
  attachments: Attachment[];
  customFieldValues: Record<ID, CustomFieldValue>;
  createdBy: ID | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface Subtask {
  id: ID;
  taskId: ID;
  title: string;
  completed: boolean;
  assigneeId: ID | null;
  dueDate: ISODate | null;
  order: number;
  createdAt: ISODateTime;
}

export interface Comment {
  id: ID;
  taskId: ID;
  /** `null` when written by an automation. */
  authorId: ID | null;
  body: string;
  isSystem: boolean;
  createdAt: ISODateTime;
}

export interface Notification {
  id: ID;
  type: NotificationType;
  recipientId: ID;
  actorId: ID | null;
  taskId: ID | null;
  projectId: ID | null;
  title: string;
  body: string;
  read: boolean;
  bookmarked: boolean;
  archived: boolean;
  isMention: boolean;
  createdAt: ISODateTime;
}

export interface Activity {
  id: ID;
  type: ActivityType;
  taskId: ID | null;
  projectId: ID | null;
  /** `null` when produced by an automation. */
  actorId: ID | null;
  message: string;
  createdAt: ISODateTime;
}

// ---------------------------------------------------------------------------
// Automations (WHEN -> CHECK IF -> DO THIS)
// ---------------------------------------------------------------------------

export type AutomationTrigger =
  | { type: "task_created" }
  | { type: "task_moved_to_section"; sectionId: ID | null }
  | { type: "task_completed" }
  | { type: "due_date_reached" }
  | { type: "status_changed"; status: TaskStatus | null }
  | { type: "approval_approved" };

export type AutomationTriggerType = AutomationTrigger["type"];

export type AutomationCondition =
  | { type: "section_equals"; sectionId: ID }
  | { type: "priority_equals"; priority: TaskPriority }
  | { type: "status_equals"; status: TaskStatus }
  | { type: "task_type_equals"; taskType: TaskType };

export type AutomationConditionType = AutomationCondition["type"];

export type AutomationAction =
  | { type: "move_to_section"; sectionId: ID }
  | { type: "mark_complete" }
  | { type: "change_priority"; priority: TaskPriority }
  | { type: "change_status"; status: TaskStatus }
  | { type: "add_comment"; body: string };

export type AutomationActionType = AutomationAction["type"];

export interface Automation {
  id: ID;
  name: string;
  /** Rules are always scoped to a project (sections are project-specific). */
  projectId: ID;
  enabled: boolean;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  runCount: number;
  lastRunAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface AutomationRun {
  id: ID;
  automationId: ID;
  taskId: ID;
  /** Trigger type that fired the rule. */
  trigger: AutomationTriggerType;
  /** For `due_date_reached`, the due date it fired for (dedupe key). */
  dueDate: ISODate | null;
  summary: string;
  createdAt: ISODateTime;
}

// ---------------------------------------------------------------------------
// Custom fields, forms, templates
// ---------------------------------------------------------------------------

export interface CustomField {
  id: ID;
  name: string;
  type: CustomFieldType;
  description: string;
  /** Dropdown options. */
  options: string[];
  createdAt: ISODateTime;
}

export interface FormField {
  id: ID;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder: string;
  options: string[];
  /** Where the answer lands on the created task. */
  mapping: "task_title" | "task_description" | "none";
}

export interface Form {
  id: ID;
  name: string;
  description: string;
  projectId: ID;
  sectionId: ID | null;
  fields: FormField[];
  submissionCount: number;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface FormSubmission {
  id: ID;
  formId: ID;
  taskId: ID;
  values: Record<ID, string>;
  submittedAt: ISODateTime;
}

export interface TemplateTask {
  title: string;
  /** Index into `sections`. */
  sectionIndex: number;
  type: TaskType;
  priority: TaskPriority;
  /** Offset in days from the project start date. */
  dueOffsetDays: number | null;
}

export interface ProjectTemplate {
  id: ID;
  name: string;
  description: string;
  /** Lucide icon name used by the template gallery. */
  icon: string;
  color: string;
  sections: string[];
  tasks: TemplateTask[];
  builtIn: boolean;
  createdAt: ISODateTime;
}

// ---------------------------------------------------------------------------
// Workspace root
// ---------------------------------------------------------------------------

export const WORKSPACE_SCHEMA_VERSION = 2 as const;

export interface WorkspaceData {
  version: typeof WORKSPACE_SCHEMA_VERSION;
  workspaceName: string;
  currentUserId: ID;
  users: Record<ID, User>;
  projects: Record<ID, Project>;
  sections: Record<ID, Section>;
  tasks: Record<ID, Task>;
  subtasks: Record<ID, Subtask>;
  comments: Record<ID, Comment>;
  notifications: Record<ID, Notification>;
  activities: Record<ID, Activity>;
  automations: Record<ID, Automation>;
  automationRuns: Record<ID, AutomationRun>;
  customFields: Record<ID, CustomField>;
  forms: Record<ID, Form>;
  formSubmissions: Record<ID, FormSubmission>;
  templates: Record<ID, ProjectTemplate>;
  meta: {
    seededAt: ISODateTime;
    updatedAt: ISODateTime;
  };
}

// ---------------------------------------------------------------------------
// Inputs (drafts) used by store actions
// ---------------------------------------------------------------------------

export interface TaskInput {
  title: string;
  type?: TaskType;
  description?: string;
  projectId?: ID | null;
  sectionId?: ID | null;
  assigneeId?: ID | null;
  approverId?: ID | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  startDate?: ISODate | null;
  dueDate?: ISODate | null;
  customFieldValues?: Record<ID, CustomFieldValue>;
  myTasksSection?: MyTasksSection;
  /** Insert position inside the section; appended when omitted. */
  index?: number;
}

export type TaskPatch = Partial<
  Pick<
    Task,
    | "title"
    | "description"
    | "type"
    | "assigneeId"
    | "approverId"
    | "status"
    | "priority"
    | "startDate"
    | "dueDate"
    | "customFieldValues"
    | "dependencyIds"
    | "myTasksSection"
  >
>;

export interface ProjectInput {
  name: string;
  description?: string;
  color?: string;
  status?: ProjectStatus;
  startDate?: ISODate | null;
  dueDate?: ISODate | null;
  templateId?: ID | null;
  /** Also create the template's starter tasks (default true). */
  includeTemplateTasks?: boolean;
  /** Section names to create; ignored when a template is used. */
  sectionNames?: string[];
  customFieldIds?: ID[];
}

export type ProjectPatch = Partial<
  Pick<
    Project,
    "name" | "description" | "color" | "status" | "startDate" | "dueDate" | "customFieldIds" | "memberIds" | "archived"
  >
>;

export interface SubtaskInput {
  title: string;
  assigneeId?: ID | null;
  dueDate?: ISODate | null;
}

export interface AutomationInput {
  name: string;
  projectId: ID;
  enabled?: boolean;
  trigger: AutomationTrigger;
  conditions?: AutomationCondition[];
  actions: AutomationAction[];
}

export interface CustomFieldInput {
  name: string;
  type: CustomFieldType;
  description?: string;
  options?: string[];
}

export interface FormInput {
  name: string;
  description?: string;
  projectId: ID;
  sectionId?: ID | null;
  fields: Omit<FormField, "id">[];
}

// ---------------------------------------------------------------------------
// Domain events consumed by the automation engine
// ---------------------------------------------------------------------------

export type DomainEvent =
  | { type: "task_created"; taskId: ID }
  | { type: "task_moved_to_section"; taskId: ID; fromSectionId: ID | null; toSectionId: ID | null }
  | { type: "task_completed"; taskId: ID }
  | { type: "status_changed"; taskId: ID; from: TaskStatus; to: TaskStatus }
  | { type: "approval_approved"; taskId: ID }
  | { type: "due_date_reached"; taskId: ID; dueDate: ISODate };

/** Context passed to every domain mutation. */
export interface MutationContext {
  now: ISODateTime;
  actorId: ID;
  source: "user" | "automation" | "form" | "system";
}

/** Result reported back to the UI after a store action ran. */
export interface AutomationExecution {
  automationId: ID;
  automationName: string;
  taskId: ID;
  taskTitle: string;
  summary: string;
}
