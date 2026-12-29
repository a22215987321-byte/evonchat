import type {
  ActivityType,
  AutomationActionType,
  AutomationConditionType,
  AutomationTriggerType,
  CustomFieldType,
  FormFieldType,
  MyTasksSection,
  NotificationType,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  TaskType,
} from "@worker/types";

/**
 * Display metadata for every enum in the domain. Components must use these
 * maps instead of hand-writing labels or colors so the whole app stays
 * consistent.
 *
 * `dot` is a Tailwind background class for a small colored circle,
 * `badge` is a Tailwind class pair for a soft chip.
 */

export interface EnumMeta<T extends string> {
  value: T;
  label: string;
  /** Tailwind classes for a filled 8px dot. */
  dot: string;
  /** Tailwind classes for a soft badge (bg + text). */
  badge: string;
  /** Short description used in tooltips / pickers. */
  hint?: string;
}

export const TASK_STATUS_META: Record<TaskStatus, EnumMeta<TaskStatus>> = {
  not_started: {
    value: "not_started",
    label: "Not started",
    dot: "bg-neutral-400",
    badge: "bg-neutral-100 text-neutral-700 ring-neutral-200",
  },
  in_progress: {
    value: "in_progress",
    label: "In progress",
    dot: "bg-blue-500",
    badge: "bg-blue-50 text-blue-700 ring-blue-200",
  },
  blocked: {
    value: "blocked",
    label: "Blocked",
    dot: "bg-red-500",
    badge: "bg-red-50 text-red-700 ring-red-200",
  },
  review: {
    value: "review",
    label: "Review",
    dot: "bg-violet-500",
    badge: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  done: {
    value: "done",
    label: "Done",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
};

export const TASK_PRIORITY_META: Record<TaskPriority, EnumMeta<TaskPriority>> = {
  low: {
    value: "low",
    label: "Low",
    dot: "bg-neutral-400",
    badge: "bg-neutral-100 text-neutral-600 ring-neutral-200",
  },
  medium: {
    value: "medium",
    label: "Medium",
    dot: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  high: {
    value: "high",
    label: "High",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  urgent: {
    value: "urgent",
    label: "Urgent",
    dot: "bg-red-500",
    badge: "bg-red-50 text-red-700 ring-red-200",
  },
};

export const TASK_TYPE_META: Record<TaskType, EnumMeta<TaskType> & { icon: "task" | "approval" | "milestone" }> = {
  task: {
    value: "task",
    label: "Task",
    icon: "task",
    dot: "bg-neutral-400",
    badge: "bg-neutral-100 text-neutral-700 ring-neutral-200",
    hint: "A unit of work assigned to someone.",
  },
  approval: {
    value: "approval",
    label: "Approval",
    icon: "approval",
    dot: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    hint: "Needs an approver to approve or request changes.",
  },
  milestone: {
    value: "milestone",
    label: "Milestone",
    icon: "milestone",
    dot: "bg-emerald-600",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    hint: "A key point in the project timeline.",
  },
};

export const APPROVAL_STATUS_META = {
  pending: { label: "Awaiting approval", badge: "bg-amber-50 text-amber-700 ring-amber-200" },
  approved: { label: "Approved", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  changes_requested: { label: "Changes requested", badge: "bg-red-50 text-red-700 ring-red-200" },
} as const;

export const PROJECT_STATUS_META: Record<ProjectStatus, EnumMeta<ProjectStatus>> = {
  on_track: {
    value: "on_track",
    label: "On track",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  at_risk: {
    value: "at_risk",
    label: "At risk",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  off_track: {
    value: "off_track",
    label: "Off track",
    dot: "bg-red-500",
    badge: "bg-red-50 text-red-700 ring-red-200",
  },
  on_hold: {
    value: "on_hold",
    label: "On hold",
    dot: "bg-neutral-400",
    badge: "bg-neutral-100 text-neutral-700 ring-neutral-200",
  },
  complete: {
    value: "complete",
    label: "Complete",
    dot: "bg-blue-500",
    badge: "bg-blue-50 text-blue-700 ring-blue-200",
  },
};

export const MY_TASKS_SECTION_META: Record<MyTasksSection, { value: MyTasksSection; label: string }> = {
  recently_assigned: { value: "recently_assigned", label: "Recently assigned" },
  today: { value: "today", label: "Do today" },
  this_week: { value: "this_week", label: "Do this week" },
  next_week: { value: "next_week", label: "Do next week" },
  later: { value: "later", label: "Later" },
};

export const NOTIFICATION_TYPE_META: Record<NotificationType, { label: string; icon: string }> = {
  task_assigned: { label: "Task assigned", icon: "UserPlus" },
  task_completed: { label: "Task completed", icon: "CircleCheck" },
  comment_added: { label: "Comment", icon: "MessageSquare" },
  mention: { label: "Mention", icon: "AtSign" },
  due_date_changed: { label: "Due date changed", icon: "CalendarClock" },
  approval_requested: { label: "Approval requested", icon: "ShieldCheck" },
  project_update: { label: "Project update", icon: "FolderKanban" },
};

export const ACTIVITY_TYPE_META: Record<ActivityType, { icon: string }> = {
  created: { icon: "CirclePlus" },
  updated: { icon: "Pencil" },
  completed: { icon: "CircleCheck" },
  reopened: { icon: "RotateCcw" },
  moved: { icon: "MoveRight" },
  assigned: { icon: "UserPlus" },
  commented: { icon: "MessageSquare" },
  approved: { icon: "ThumbsUp" },
  changes_requested: { icon: "CircleX" },
  subtask: { icon: "ListChecks" },
  dependency: { icon: "Link2" },
  attachment: { icon: "Paperclip" },
  automation: { icon: "Zap" },
  deleted: { icon: "Trash" },
};

export const CUSTOM_FIELD_TYPE_META: Record<CustomFieldType, { label: string; icon: string; hint: string }> = {
  text: { label: "Text", icon: "Type", hint: "Free-form single line of text." },
  number: { label: "Number", icon: "Hash", hint: "Numeric value, e.g. estimates or costs." },
  dropdown: { label: "Dropdown", icon: "ChevronsUpDown", hint: "Pick one option from a list." },
  checkbox: { label: "Checkbox", icon: "SquareCheck", hint: "Yes / no toggle." },
};

export const FORM_FIELD_TYPE_META: Record<FormFieldType, { label: string; icon: string }> = {
  text: { label: "Short text", icon: "Type" },
  long_text: { label: "Long text", icon: "FileText" },
  dropdown: { label: "Dropdown", icon: "ChevronsUpDown" },
};

// ---------------------------------------------------------------------------
// Automation builder catalog (labels only; behavior lives in lib/automation)
// ---------------------------------------------------------------------------

export const AUTOMATION_TRIGGER_META: Record<AutomationTriggerType, { label: string; description: string }> = {
  task_created: { label: "Task is created", description: "Fires when any task, approval or milestone is added to the project." },
  task_moved_to_section: { label: "Task moved to section", description: "Fires when a task lands in the chosen section (any section if left blank)." },
  task_completed: { label: "Task is completed", description: "Fires when a task is marked complete." },
  due_date_reached: { label: "Due date is reached", description: "Fires once per task on the day it becomes due." },
  status_changed: { label: "Status changes", description: "Fires when the status changes (optionally to a specific status)." },
  approval_approved: { label: "Approval is approved", description: "Fires when an approval task is approved." },
};

export const AUTOMATION_CONDITION_META: Record<AutomationConditionType, { label: string }> = {
  section_equals: { label: "Section is" },
  priority_equals: { label: "Priority is" },
  status_equals: { label: "Status is" },
  task_type_equals: { label: "Task type is" },
};

export const AUTOMATION_ACTION_META: Record<AutomationActionType, { label: string; description: string }> = {
  move_to_section: { label: "Move task to section", description: "Moves the task to the end of the chosen section." },
  mark_complete: { label: "Mark task complete", description: "Completes the task and sets status to Done." },
  change_priority: { label: "Change priority", description: "Sets the task priority." },
  change_status: { label: "Change status", description: "Sets the task status." },
  add_comment: { label: "Add comment", description: "Posts a system comment on the task." },
};

// ---------------------------------------------------------------------------
// Palette helpers
// ---------------------------------------------------------------------------

/** Curated project / avatar colors (hex) that read well on white. */
export const PALETTE = [
  "#2563eb", // blue
  "#7c3aed", // violet
  "#db2777", // pink
  "#dc2626", // red
  "#ea580c", // orange
  "#d97706", // amber
  "#16a34a", // green
  "#0d9488", // teal
  "#0891b2", // cyan
  "#4f46e5", // indigo
  "#475569", // slate
] as const;

export function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

/** Status a task adopts when it is moved into a section with this name. Terminal sections never auto-complete: that is what automations are for. */
export function inferStatusFromSectionName(name: string): TaskStatus | null {
  const n = name.trim().toLowerCase();
  if (/(in progress|doing|production|building|develop|working)/.test(n)) return "in_progress";
  if (/(review|qa|approval|testing|verify)/.test(n)) return "review";
  if (/(blocked|on hold|waiting)/.test(n)) return "blocked";
  if (/(backlog|to ?do|ideas|planning|inbox|new|triage|upcoming)/.test(n)) return "not_started";
  return null;
}

export const SIDEBAR_WIDTH = 240;
export const TOPBAR_HEIGHT = 48;
export const TASK_PANEL_WIDTH = 520;
