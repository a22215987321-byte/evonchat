import type {
  Activity,
  Automation,
  Comment,
  CustomField,
  Form,
  ISODateTime,
  Notification,
  Project,
  ProjectTemplate,
  Section,
  Subtask,
  Task,
  User,
  WorkspaceData,
  WORKSPACE_SCHEMA_VERSION,
} from "@worker/types";
import { dateOffset } from "@worker/lib/dates";
import { DEMO_USERS } from "@worker/lib/team-roles";

/**
 * Demo workspace generated on first launch. Dates are relative to "today"
 * so the demo always contains overdue, due-today and upcoming work.
 */

function hoursAgo(hours: number): ISODateTime {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function daysAgo(days: number): ISODateTime {
  return hoursAgo(days * 24);
}

function byId<T extends { id: string }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [item.id, item]));
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

const users: User[] = DEMO_USERS;

const CURRENT_USER = "user_alex";

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export const BUILT_IN_TEMPLATES: ProjectTemplate[] = [
  {
    id: "tpl_software",
    name: "Software Development",
    description: "Backlog-to-done flow for engineering teams with a review gate.",
    icon: "Code",
    color: "#2563eb",
    sections: ["Backlog", "To Do", "In Progress", "Review", "Done"],
    tasks: [
      { title: "Define scope and success metrics", sectionIndex: 1, type: "task", priority: "high", dueOffsetDays: 3 },
      { title: "Set up repository and CI", sectionIndex: 1, type: "task", priority: "medium", dueOffsetDays: 5 },
      { title: "Technical design approved", sectionIndex: 0, type: "approval", priority: "high", dueOffsetDays: 7 },
      { title: "Beta completed", sectionIndex: 0, type: "milestone", priority: "medium", dueOffsetDays: 30 },
    ],
    builtIn: true,
    createdAt: daysAgo(60),
  },
  {
    id: "tpl_marketing",
    name: "Marketing Campaign",
    description: "Plan, produce and publish campaign assets with an approval step.",
    icon: "Megaphone",
    color: "#db2777",
    sections: ["Ideas", "Planning", "Production", "Approval", "Published"],
    tasks: [
      { title: "Campaign brief", sectionIndex: 1, type: "task", priority: "high", dueOffsetDays: 2 },
      { title: "Creative concept sign-off", sectionIndex: 0, type: "approval", priority: "medium", dueOffsetDays: 6 },
      { title: "Campaign launch", sectionIndex: 0, type: "milestone", priority: "high", dueOffsetDays: 21 },
    ],
    builtIn: true,
    createdAt: daysAgo(60),
  },
  {
    id: "tpl_general",
    name: "General Project",
    description: "A simple three-column flow for any kind of work.",
    icon: "ClipboardList",
    color: "#0d9488",
    sections: ["To Do", "In Progress", "Done"],
    tasks: [{ title: "Kick-off meeting", sectionIndex: 0, type: "task", priority: "medium", dueOffsetDays: 1 }],
    builtIn: true,
    createdAt: daysAgo(60),
  },
];

// ---------------------------------------------------------------------------
// Custom fields
// ---------------------------------------------------------------------------

const customFields: CustomField[] = [
  { id: "cf_points", name: "Story points", type: "number", description: "Relative effort estimate.", options: [], createdAt: daysAgo(40) },
  { id: "cf_component", name: "Component", type: "dropdown", description: "Area of the product.", options: ["iOS", "Android", "Backend", "Web"], createdAt: daysAgo(40) },
  { id: "cf_qa", name: "Needs QA", type: "checkbox", description: "Requires a QA pass before release.", options: [], createdAt: daysAgo(40) },
  { id: "cf_channel", name: "Channel", type: "dropdown", description: "Distribution channel.", options: ["Email", "Social", "Blog", "Paid ads"], createdAt: daysAgo(30) },
  { id: "cf_vendor", name: "Vendor", type: "text", description: "External vendor or contact.", options: [], createdAt: daysAgo(20) },
];

// ---------------------------------------------------------------------------
// Projects + sections
// ---------------------------------------------------------------------------

const projects: Project[] = [
  {
    id: "proj_mobile",
    name: "Mobile App v2.0",
    description: "Second major release of the mobile app: new onboarding, offline mode and performance work.",
    color: "#2563eb",
    status: "on_track",
    startDate: dateOffset(-21),
    dueDate: dateOffset(35),
    favorite: true,
    ownerId: CURRENT_USER,
    memberIds: users.map((u) => u.id),
    customFieldIds: ["cf_points", "cf_component", "cf_qa"],
    templateId: "tpl_software",
    archived: false,
    createdAt: daysAgo(21),
    updatedAt: hoursAgo(2),
  },
  {
    id: "proj_campaign",
    name: "Q4 Launch Campaign",
    description: "Go-to-market campaign for the v2.0 launch across email, social and paid channels.",
    color: "#db2777",
    status: "at_risk",
    startDate: dateOffset(-10),
    dueDate: dateOffset(28),
    favorite: false,
    ownerId: "user_sam",
    memberIds: ["user_alex", "user_sam", "user_jordan"],
    customFieldIds: ["cf_channel"],
    templateId: "tpl_marketing",
    archived: false,
    createdAt: daysAgo(10),
    updatedAt: hoursAgo(5),
  },
  {
    id: "proj_office",
    name: "Office Relocation",
    description: "Move the team to the new downtown office by the end of the quarter.",
    color: "#0d9488",
    status: "on_hold",
    startDate: dateOffset(-30),
    dueDate: dateOffset(60),
    favorite: false,
    ownerId: CURRENT_USER,
    memberIds: ["user_alex", "user_priya"],
    customFieldIds: ["cf_vendor"],
    templateId: "tpl_general",
    archived: false,
    createdAt: daysAgo(30),
    updatedAt: daysAgo(1),
  },
];

const sections: Section[] = [
  { id: "sec_m_backlog", projectId: "proj_mobile", name: "Backlog", order: 0, createdAt: daysAgo(21) },
  { id: "sec_m_todo", projectId: "proj_mobile", name: "To Do", order: 1, createdAt: daysAgo(21) },
  { id: "sec_m_progress", projectId: "proj_mobile", name: "In Progress", order: 2, createdAt: daysAgo(21) },
  { id: "sec_m_review", projectId: "proj_mobile", name: "Review", order: 3, createdAt: daysAgo(21) },
  { id: "sec_m_done", projectId: "proj_mobile", name: "Done", order: 4, createdAt: daysAgo(21) },
  { id: "sec_c_ideas", projectId: "proj_campaign", name: "Ideas", order: 0, createdAt: daysAgo(10) },
  { id: "sec_c_planning", projectId: "proj_campaign", name: "Planning", order: 1, createdAt: daysAgo(10) },
  { id: "sec_c_production", projectId: "proj_campaign", name: "Production", order: 2, createdAt: daysAgo(10) },
  { id: "sec_c_approval", projectId: "proj_campaign", name: "Approval", order: 3, createdAt: daysAgo(10) },
  { id: "sec_c_published", projectId: "proj_campaign", name: "Published", order: 4, createdAt: daysAgo(10) },
  { id: "sec_o_todo", projectId: "proj_office", name: "To Do", order: 0, createdAt: daysAgo(30) },
  { id: "sec_o_progress", projectId: "proj_office", name: "In Progress", order: 1, createdAt: daysAgo(30) },
  { id: "sec_o_done", projectId: "proj_office", name: "Done", order: 2, createdAt: daysAgo(30) },
];

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

type TaskSeed = Partial<Task> & Pick<Task, "id" | "title" | "projectId" | "sectionId">;

function task(seed: TaskSeed): Task {
  const type = seed.type ?? "task";
  const completed = seed.completed ?? false;
  return {
    description: "",
    type,
    assigneeId: null,
    approverId: type === "approval" ? (seed.approverId ?? CURRENT_USER) : null,
    approvalStatus: type === "approval" ? (seed.approvalStatus ?? "pending") : null,
    status: completed ? "done" : "not_started",
    priority: "medium",
    startDate: null,
    dueDate: null,
    completed,
    completedAt: completed ? (seed.completedAt ?? daysAgo(1)) : null,
    order: 0,
    myTasksSection: "recently_assigned",
    myTasksOrder: 0,
    dependencyIds: [],
    attachments: [],
    customFieldValues: {},
    createdBy: CURRENT_USER,
    createdAt: daysAgo(7),
    updatedAt: daysAgo(1),
    ...seed,
  };
}

const tasks: Task[] = [
  // Mobile App v2.0 --------------------------------------------------------
  task({
    id: "task_m_01",
    title: "Redesign onboarding flow",
    description: "Replace the 5-step onboarding with a 3-step flow. Include a skip option and progressive permission prompts.",
    projectId: "proj_mobile",
    sectionId: "sec_m_progress",
    assigneeId: "user_jordan",
    status: "in_progress",
    priority: "high",
    startDate: dateOffset(-5),
    dueDate: dateOffset(2),
    myTasksSection: "this_week",
    customFieldValues: { cf_points: 8, cf_component: "iOS", cf_qa: true },
    attachments: [{ id: "att_1", name: "onboarding-v2.fig", url: null, sizeLabel: "2.4 MB", addedAt: daysAgo(3) }],
    createdAt: daysAgo(12),
    updatedAt: hoursAgo(3),
  }),
  task({
    id: "task_m_02",
    title: "Implement offline sync engine",
    description: "Queue mutations locally and replay them when connectivity returns. Handle conflicts with last-write-wins for v2.",
    projectId: "proj_mobile",
    sectionId: "sec_m_progress",
    assigneeId: "user_maya",
    status: "in_progress",
    priority: "urgent",
    startDate: dateOffset(-8),
    dueDate: dateOffset(-1),
    myTasksSection: "today",
    customFieldValues: { cf_points: 13, cf_component: "Backend", cf_qa: true },
    createdAt: daysAgo(14),
    updatedAt: hoursAgo(1),
  }),
  task({
    id: "task_m_03",
    title: "Fix crash on launch for Android 14",
    description: "Crash reports show a NullPointerException in the splash activity on Android 14 devices.",
    projectId: "proj_mobile",
    sectionId: "sec_m_todo",
    assigneeId: CURRENT_USER,
    status: "not_started",
    priority: "urgent",
    dueDate: dateOffset(0),
    myTasksSection: "today",
    customFieldValues: { cf_points: 3, cf_component: "Android", cf_qa: true },
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  }),
  task({
    id: "task_m_04",
    title: "Write release notes for v2.0",
    description: "Draft customer-facing release notes covering onboarding, offline mode and performance improvements.",
    projectId: "proj_mobile",
    sectionId: "sec_m_todo",
    assigneeId: CURRENT_USER,
    priority: "medium",
    dueDate: dateOffset(6),
    myTasksSection: "this_week",
    customFieldValues: { cf_points: 2, cf_component: "Web" },
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
  }),
  task({
    id: "task_m_05",
    title: "Technical design approved",
    description: "Sign off on the offline sync architecture document before implementation continues.",
    type: "approval",
    projectId: "proj_mobile",
    sectionId: "sec_m_review",
    assigneeId: "user_maya",
    approverId: CURRENT_USER,
    approvalStatus: "pending",
    status: "review",
    priority: "high",
    dueDate: dateOffset(1),
    myTasksSection: "today",
    customFieldValues: { cf_component: "Backend" },
    createdAt: daysAgo(6),
    updatedAt: hoursAgo(20),
  }),
  task({
    id: "task_m_06",
    title: "App Store screenshots approved",
    description: "Marketing needs final approval on the new App Store screenshot set.",
    type: "approval",
    projectId: "proj_mobile",
    sectionId: "sec_m_done",
    assigneeId: "user_jordan",
    approverId: CURRENT_USER,
    approvalStatus: "approved",
    status: "done",
    priority: "medium",
    completed: true,
    completedAt: daysAgo(2),
    dueDate: dateOffset(-3),
    myTasksSection: "later",
    createdAt: daysAgo(9),
    updatedAt: daysAgo(2),
  }),
  task({
    id: "task_m_07",
    title: "Beta completed",
    description: "All P0/P1 bugs closed and beta feedback triaged.",
    type: "milestone",
    projectId: "proj_mobile",
    sectionId: "sec_m_backlog",
    assigneeId: CURRENT_USER,
    priority: "high",
    dueDate: dateOffset(14),
    myTasksSection: "next_week",
    createdAt: daysAgo(20),
    updatedAt: daysAgo(5),
  }),
  task({
    id: "task_m_08",
    title: "Launch v2.0",
    description: "Public release on both app stores.",
    type: "milestone",
    projectId: "proj_mobile",
    sectionId: "sec_m_backlog",
    assigneeId: CURRENT_USER,
    priority: "urgent",
    dueDate: dateOffset(35),
    myTasksSection: "later",
    createdAt: daysAgo(20),
    updatedAt: daysAgo(5),
  }),
  task({
    id: "task_m_09",
    title: "Performance audit of home feed",
    description: "Profile scroll performance and reduce jank on mid-range devices.",
    projectId: "proj_mobile",
    sectionId: "sec_m_backlog",
    assigneeId: "user_maya",
    priority: "low",
    dueDate: dateOffset(20),
    myTasksSection: "later",
    customFieldValues: { cf_points: 5, cf_component: "Android" },
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  }),
  task({
    id: "task_m_10",
    title: "Set up crash reporting dashboards",
    description: "",
    projectId: "proj_mobile",
    sectionId: "sec_m_done",
    assigneeId: "user_priya",
    priority: "medium",
    completed: true,
    completedAt: daysAgo(4),
    dueDate: dateOffset(-6),
    myTasksSection: "later",
    customFieldValues: { cf_points: 3, cf_component: "Backend" },
    createdAt: daysAgo(15),
    updatedAt: daysAgo(4),
  }),
  task({
    id: "task_m_11",
    title: "QA regression pass on onboarding",
    description: "Blocked until the redesigned onboarding flow lands in the build.",
    projectId: "proj_mobile",
    sectionId: "sec_m_todo",
    assigneeId: "user_priya",
    status: "blocked",
    priority: "high",
    dueDate: dateOffset(4),
    myTasksSection: "this_week",
    dependencyIds: ["task_m_01"],
    customFieldValues: { cf_points: 5, cf_component: "iOS", cf_qa: true },
    createdAt: daysAgo(5),
    updatedAt: hoursAgo(30),
  }),
  // Q4 Launch Campaign ------------------------------------------------------
  task({
    id: "task_c_01",
    title: "Campaign brief and messaging pillars",
    description: "One-page brief: audience, positioning, three messaging pillars, channel plan.",
    projectId: "proj_campaign",
    sectionId: "sec_c_planning",
    assigneeId: "user_sam",
    status: "in_progress",
    priority: "high",
    startDate: dateOffset(-4),
    dueDate: dateOffset(1),
    myTasksSection: "today",
    customFieldValues: { cf_channel: "Email" },
    createdAt: daysAgo(9),
    updatedAt: hoursAgo(6),
  }),
  task({
    id: "task_c_02",
    title: "Produce launch video",
    description: "60-second product video for social and the landing page.",
    projectId: "proj_campaign",
    sectionId: "sec_c_production",
    assigneeId: "user_jordan",
    status: "in_progress",
    priority: "medium",
    startDate: dateOffset(-2),
    dueDate: dateOffset(9),
    myTasksSection: "next_week",
    customFieldValues: { cf_channel: "Social" },
    createdAt: daysAgo(6),
    updatedAt: daysAgo(1),
  }),
  task({
    id: "task_c_03",
    title: "Creative concept sign-off",
    description: "Approve the visual direction for the campaign before production starts on remaining assets.",
    type: "approval",
    projectId: "proj_campaign",
    sectionId: "sec_c_approval",
    assigneeId: "user_jordan",
    approverId: CURRENT_USER,
    approvalStatus: "pending",
    status: "review",
    priority: "high",
    dueDate: dateOffset(2),
    myTasksSection: "this_week",
    createdAt: daysAgo(5),
    updatedAt: hoursAgo(8),
  }),
  task({
    id: "task_c_04",
    title: "Write launch blog post",
    description: "",
    projectId: "proj_campaign",
    sectionId: "sec_c_planning",
    assigneeId: CURRENT_USER,
    priority: "medium",
    dueDate: dateOffset(-2),
    myTasksSection: "recently_assigned",
    customFieldValues: { cf_channel: "Blog" },
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  }),
  task({
    id: "task_c_05",
    title: "Campaign launch",
    description: "All channels live.",
    type: "milestone",
    projectId: "proj_campaign",
    sectionId: "sec_c_ideas",
    assigneeId: "user_sam",
    priority: "high",
    dueDate: dateOffset(28),
    myTasksSection: "later",
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  }),
  task({
    id: "task_c_06",
    title: "Paid ads budget proposal",
    description: "Proposed split across search and social with expected CAC.",
    projectId: "proj_campaign",
    sectionId: "sec_c_ideas",
    assigneeId: "user_sam",
    priority: "low",
    dueDate: null,
    myTasksSection: "later",
    customFieldValues: { cf_channel: "Paid ads" },
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  }),
  // Office Relocation -------------------------------------------------------
  task({
    id: "task_o_01",
    title: "Sign lease for new office",
    description: "Legal review complete; waiting on landlord counter-signature.",
    projectId: "proj_office",
    sectionId: "sec_o_done",
    assigneeId: CURRENT_USER,
    priority: "high",
    completed: true,
    completedAt: daysAgo(6),
    dueDate: dateOffset(-8),
    myTasksSection: "later",
    customFieldValues: { cf_vendor: "Harbor Realty" },
    createdAt: daysAgo(25),
    updatedAt: daysAgo(6),
  }),
  task({
    id: "task_o_02",
    title: "Get moving company quotes",
    description: "At least three quotes, including packing services.",
    projectId: "proj_office",
    sectionId: "sec_o_progress",
    assigneeId: "user_priya",
    status: "in_progress",
    priority: "medium",
    dueDate: dateOffset(5),
    myTasksSection: "this_week",
    customFieldValues: { cf_vendor: "" },
    createdAt: daysAgo(8),
    updatedAt: daysAgo(1),
  }),
  task({
    id: "task_o_03",
    title: "Plan seating chart",
    description: "",
    projectId: "proj_office",
    sectionId: "sec_o_todo",
    assigneeId: CURRENT_USER,
    priority: "low",
    dueDate: dateOffset(12),
    myTasksSection: "next_week",
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
  }),
  task({
    id: "task_o_04",
    title: "Move-in day",
    description: "",
    type: "milestone",
    projectId: "proj_office",
    sectionId: "sec_o_todo",
    assigneeId: CURRENT_USER,
    priority: "medium",
    dueDate: dateOffset(45),
    myTasksSection: "later",
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  }),
];

// Assign section order and My Tasks order deterministically.
const orderBySection = new Map<string, number>();
const orderByBucket = new Map<string, number>();
for (const item of tasks) {
  const sectionKey = item.sectionId ?? "none";
  item.order = orderBySection.get(sectionKey) ?? 0;
  orderBySection.set(sectionKey, item.order + 1);
  if (item.assigneeId) {
    const bucketKey = `${item.assigneeId}:${item.myTasksSection}`;
    item.myTasksOrder = orderByBucket.get(bucketKey) ?? 0;
    orderByBucket.set(bucketKey, item.myTasksOrder + 1);
  }
}

// ---------------------------------------------------------------------------
// Subtasks, comments, activities, notifications
// ---------------------------------------------------------------------------

const subtasks: Subtask[] = [
  { id: "sub_1", taskId: "task_m_01", title: "Audit current onboarding analytics", completed: true, assigneeId: "user_jordan", dueDate: dateOffset(-3), order: 0, createdAt: daysAgo(10) },
  { id: "sub_2", taskId: "task_m_01", title: "Wireframe 3-step flow", completed: true, assigneeId: "user_jordan", dueDate: dateOffset(-1), order: 1, createdAt: daysAgo(9) },
  { id: "sub_3", taskId: "task_m_01", title: "High-fidelity screens", completed: false, assigneeId: "user_jordan", dueDate: dateOffset(2), order: 2, createdAt: daysAgo(8) },
  { id: "sub_4", taskId: "task_m_02", title: "Local mutation queue", completed: true, assigneeId: "user_maya", dueDate: null, order: 0, createdAt: daysAgo(12) },
  { id: "sub_5", taskId: "task_m_02", title: "Replay on reconnect", completed: false, assigneeId: "user_maya", dueDate: dateOffset(-1), order: 1, createdAt: daysAgo(12) },
  { id: "sub_6", taskId: "task_m_02", title: "Conflict handling", completed: false, assigneeId: null, dueDate: dateOffset(3), order: 2, createdAt: daysAgo(11) },
  { id: "sub_7", taskId: "task_c_01", title: "Audience definition", completed: true, assigneeId: "user_sam", dueDate: null, order: 0, createdAt: daysAgo(8) },
  { id: "sub_8", taskId: "task_c_01", title: "Messaging pillars", completed: false, assigneeId: "user_sam", dueDate: dateOffset(1), order: 1, createdAt: daysAgo(8) },
];

const comments: Comment[] = [
  { id: "cmt_1", taskId: "task_m_02", authorId: "user_maya", body: "Queue is working end to end. Replay still drops the last mutation when the app is backgrounded mid-sync.", isSystem: false, createdAt: hoursAgo(26) },
  { id: "cmt_2", taskId: "task_m_02", authorId: CURRENT_USER, body: "Thanks @Maya — can we ship with a retry and fix the edge case in 2.0.1?", isSystem: false, createdAt: hoursAgo(20) },
  { id: "cmt_3", taskId: "task_m_02", authorId: "user_maya", body: "@Alex yes, retry is in. Marking the conflict work as a follow-up.", isSystem: false, createdAt: hoursAgo(3) },
  { id: "cmt_4", taskId: "task_m_01", authorId: "user_jordan", body: "Hi-fi screens are in the attached Figma. Looking for feedback on the permissions step.", isSystem: false, createdAt: hoursAgo(5) },
  { id: "cmt_5", taskId: "task_m_05", authorId: "user_maya", body: "Design doc is ready for review: covers queueing, replay and conflict resolution.", isSystem: false, createdAt: hoursAgo(21) },
  { id: "cmt_6", taskId: "task_c_03", authorId: "user_jordan", body: "Two directions attached. Direction B is bolder and matches the new brand palette.", isSystem: false, createdAt: hoursAgo(9) },
  { id: "cmt_7", taskId: "task_m_06", authorId: null, body: "Alex Chen approved this approval.", isSystem: true, createdAt: daysAgo(2) },
];

const activities: Activity[] = [
  { id: "act_1", type: "created", taskId: "task_m_02", projectId: "proj_mobile", actorId: CURRENT_USER, message: "Alex Chen created this task", createdAt: daysAgo(14) },
  { id: "act_2", type: "assigned", taskId: "task_m_02", projectId: "proj_mobile", actorId: CURRENT_USER, message: "Alex Chen assigned this to Maya Patel", createdAt: daysAgo(14) },
  { id: "act_3", type: "updated", taskId: "task_m_02", projectId: "proj_mobile", actorId: "user_maya", message: "Maya Patel changed status to In progress", createdAt: daysAgo(8) },
  { id: "act_4", type: "commented", taskId: "task_m_02", projectId: "proj_mobile", actorId: "user_maya", message: "Maya Patel commented", createdAt: hoursAgo(26) },
  { id: "act_5", type: "commented", taskId: "task_m_02", projectId: "proj_mobile", actorId: CURRENT_USER, message: "Alex Chen commented", createdAt: hoursAgo(20) },
  { id: "act_6", type: "commented", taskId: "task_m_02", projectId: "proj_mobile", actorId: "user_maya", message: "Maya Patel commented", createdAt: hoursAgo(3) },
  { id: "act_7", type: "created", taskId: "task_m_01", projectId: "proj_mobile", actorId: CURRENT_USER, message: "Alex Chen created this task", createdAt: daysAgo(12) },
  { id: "act_8", type: "attachment", taskId: "task_m_01", projectId: "proj_mobile", actorId: "user_jordan", message: 'Jordan Lee attached "onboarding-v2.fig"', createdAt: daysAgo(3) },
  { id: "act_9", type: "commented", taskId: "task_m_01", projectId: "proj_mobile", actorId: "user_jordan", message: "Jordan Lee commented", createdAt: hoursAgo(5) },
  { id: "act_10", type: "created", taskId: "task_m_05", projectId: "proj_mobile", actorId: CURRENT_USER, message: "Alex Chen created this approval", createdAt: daysAgo(6) },
  { id: "act_11", type: "approved", taskId: "task_m_06", projectId: "proj_mobile", actorId: CURRENT_USER, message: "Alex Chen approved this", createdAt: daysAgo(2) },
  { id: "act_12", type: "completed", taskId: "task_m_10", projectId: "proj_mobile", actorId: "user_priya", message: "Priya Nair completed this task", createdAt: daysAgo(4) },
  { id: "act_13", type: "automation", taskId: "task_m_10", projectId: "proj_mobile", actorId: null, message: 'Rule "Done column completes tasks" ran: marked complete', createdAt: daysAgo(4) },
  { id: "act_14", type: "created", taskId: null, projectId: "proj_campaign", actorId: "user_sam", message: 'Sam Rivera created the project from the "Marketing Campaign" template', createdAt: daysAgo(10) },
  { id: "act_15", type: "updated", taskId: null, projectId: "proj_campaign", actorId: "user_sam", message: "Sam Rivera set the status to At risk", createdAt: hoursAgo(5) },
  { id: "act_16", type: "created", taskId: "task_c_03", projectId: "proj_campaign", actorId: "user_sam", message: "Sam Rivera created this approval", createdAt: daysAgo(5) },
  { id: "act_17", type: "commented", taskId: "task_c_03", projectId: "proj_campaign", actorId: "user_jordan", message: "Jordan Lee commented", createdAt: hoursAgo(9) },
  { id: "act_18", type: "created", taskId: "task_m_03", projectId: "proj_mobile", actorId: "user_priya", message: "Priya Nair created this task", createdAt: daysAgo(2) },
  { id: "act_19", type: "created", taskId: null, projectId: "proj_office", actorId: CURRENT_USER, message: "Alex Chen created the project", createdAt: daysAgo(30) },
  { id: "act_20", type: "completed", taskId: "task_o_01", projectId: "proj_office", actorId: CURRENT_USER, message: "Alex Chen completed this task", createdAt: daysAgo(6) },
];

const notifications: Notification[] = [
  { id: "ntf_1", type: "mention", recipientId: CURRENT_USER, actorId: "user_maya", taskId: "task_m_02", projectId: "proj_mobile", title: 'Maya Patel mentioned you in "Implement offline sync engine"', body: "@Alex yes, retry is in. Marking the conflict work as a follow-up.", read: false, bookmarked: false, archived: false, isMention: true, createdAt: hoursAgo(3) },
  { id: "ntf_2", type: "comment_added", recipientId: CURRENT_USER, actorId: "user_jordan", taskId: "task_m_01", projectId: "proj_mobile", title: 'Jordan Lee commented on "Redesign onboarding flow"', body: "Hi-fi screens are in the attached Figma. Looking for feedback on the permissions step.", read: false, bookmarked: false, archived: false, isMention: false, createdAt: hoursAgo(5) },
  { id: "ntf_3", type: "project_update", recipientId: CURRENT_USER, actorId: "user_sam", taskId: null, projectId: "proj_campaign", title: "Q4 Launch Campaign is now At risk", body: "Sam Rivera updated the project status.", read: false, bookmarked: false, archived: false, isMention: false, createdAt: hoursAgo(5) },
  { id: "ntf_4", type: "approval_requested", recipientId: CURRENT_USER, actorId: "user_jordan", taskId: "task_c_03", projectId: "proj_campaign", title: "Jordan Lee requested your approval", body: "Creative concept sign-off", read: false, bookmarked: true, archived: false, isMention: false, createdAt: hoursAgo(9) },
  { id: "ntf_5", type: "approval_requested", recipientId: CURRENT_USER, actorId: "user_maya", taskId: "task_m_05", projectId: "proj_mobile", title: "Maya Patel requested your approval", body: "Technical design approved", read: true, bookmarked: true, archived: false, isMention: false, createdAt: hoursAgo(21) },
  { id: "ntf_6", type: "task_assigned", recipientId: CURRENT_USER, actorId: "user_priya", taskId: "task_m_03", projectId: "proj_mobile", title: "Priya Nair assigned you a task", body: "Fix crash on launch for Android 14", read: true, bookmarked: false, archived: false, isMention: false, createdAt: daysAgo(2) },
  { id: "ntf_7", type: "due_date_changed", recipientId: CURRENT_USER, actorId: "user_sam", taskId: "task_c_04", projectId: "proj_campaign", title: "Sam Rivera changed the due date", body: `Write launch blog post: none → ${dateOffset(-2)}`, read: true, bookmarked: false, archived: false, isMention: false, createdAt: daysAgo(3) },
  { id: "ntf_8", type: "task_completed", recipientId: CURRENT_USER, actorId: "user_priya", taskId: "task_m_10", projectId: "proj_mobile", title: "Priya Nair completed a task", body: "Set up crash reporting dashboards", read: true, bookmarked: false, archived: true, isMention: false, createdAt: daysAgo(4) },
  { id: "ntf_9", type: "task_completed", recipientId: CURRENT_USER, actorId: "user_jordan", taskId: "task_m_06", projectId: "proj_mobile", title: "Jordan Lee completed a task", body: "App Store screenshots approved", read: true, bookmarked: false, archived: true, isMention: false, createdAt: daysAgo(2) },
];

// ---------------------------------------------------------------------------
// Automations + forms
// ---------------------------------------------------------------------------

const automations: Automation[] = [
  {
    id: "auto_done_complete",
    name: "Done column completes tasks",
    projectId: "proj_mobile",
    enabled: true,
    trigger: { type: "task_moved_to_section", sectionId: "sec_m_done" },
    conditions: [],
    actions: [{ type: "mark_complete" }],
    runCount: 1,
    lastRunAt: daysAgo(4),
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  },
  {
    id: "auto_approved_done",
    name: "Approved work moves to Done",
    projectId: "proj_mobile",
    enabled: true,
    trigger: { type: "approval_approved" },
    conditions: [],
    actions: [{ type: "move_to_section", sectionId: "sec_m_done" }, { type: "add_comment", body: "Approved — moved to Done automatically." }],
    runCount: 0,
    lastRunAt: null,
    createdAt: daysAgo(18),
    updatedAt: daysAgo(18),
  },
  {
    id: "auto_urgent_review",
    name: "Urgent tasks in Review get a nudge",
    projectId: "proj_mobile",
    enabled: true,
    trigger: { type: "task_moved_to_section", sectionId: "sec_m_review" },
    conditions: [{ type: "priority_equals", priority: "urgent" }],
    actions: [{ type: "add_comment", body: "Heads up: this urgent task is waiting for review." }],
    runCount: 0,
    lastRunAt: null,
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: "auto_campaign_published",
    name: "Completed assets move to Published",
    projectId: "proj_campaign",
    enabled: true,
    trigger: { type: "task_completed" },
    conditions: [{ type: "task_type_equals", taskType: "task" }],
    actions: [{ type: "move_to_section", sectionId: "sec_c_published" }],
    runCount: 0,
    lastRunAt: null,
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: "auto_overdue_priority",
    name: "Overdue office tasks become high priority",
    projectId: "proj_office",
    enabled: false,
    trigger: { type: "due_date_reached" },
    conditions: [],
    actions: [{ type: "change_priority", priority: "high" }],
    runCount: 0,
    lastRunAt: null,
    createdAt: daysAgo(7),
    updatedAt: daysAgo(7),
  },
];

const forms: Form[] = [
  {
    id: "form_bug",
    name: "Bug report",
    description: "Report a bug in the mobile app. Each submission becomes a task in the Backlog.",
    projectId: "proj_mobile",
    sectionId: "sec_m_backlog",
    fields: [
      { id: "ff_bug_title", label: "Summary", type: "text", required: true, placeholder: "Short description of the bug", options: [], mapping: "task_title" },
      { id: "ff_bug_steps", label: "Steps to reproduce", type: "long_text", required: true, placeholder: "1. Open the app\n2. …", options: [], mapping: "task_description" },
      { id: "ff_bug_platform", label: "Platform", type: "dropdown", required: true, placeholder: "", options: ["iOS", "Android", "Both"], mapping: "none" },
      { id: "ff_bug_severity", label: "Severity", type: "dropdown", required: false, placeholder: "", options: ["Low", "Medium", "High", "Critical"], mapping: "none" },
    ],
    submissionCount: 0,
    createdAt: daysAgo(15),
    updatedAt: daysAgo(15),
  },
  {
    id: "form_request",
    name: "Campaign asset request",
    description: "Request a new marketing asset from the campaign team.",
    projectId: "proj_campaign",
    sectionId: "sec_c_ideas",
    fields: [
      { id: "ff_req_title", label: "What do you need?", type: "text", required: true, placeholder: "e.g. Social banner for launch week", options: [], mapping: "task_title" },
      { id: "ff_req_details", label: "Details", type: "long_text", required: false, placeholder: "Audience, dimensions, deadline…", options: [], mapping: "task_description" },
      { id: "ff_req_channel", label: "Channel", type: "dropdown", required: true, placeholder: "", options: ["Email", "Social", "Blog", "Paid ads"], mapping: "none" },
    ],
    submissionCount: 0,
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
];

// ---------------------------------------------------------------------------
// Assemble
// ---------------------------------------------------------------------------

export function createDemoWorkspace(): WorkspaceData {
  const now = new Date().toISOString();
  return {
    version: 2 satisfies typeof WORKSPACE_SCHEMA_VERSION,
    workspaceName: "Acme Product Team",
    currentUserId: CURRENT_USER,
    users: byId(users),
    projects: byId(projects),
    sections: byId(sections),
    tasks: byId(tasks),
    subtasks: byId(subtasks),
    comments: byId(comments),
    notifications: byId(notifications),
    activities: byId(activities),
    automations: byId(automations),
    automationRuns: {},
    customFields: byId(customFields),
    forms: byId(forms),
    formSubmissions: {},
    templates: byId(BUILT_IN_TEMPLATES),
    meta: { seededAt: now, updatedAt: now },
  };
}

/** Minimal valid workspace used before hydration and as a fallback. */
export function createEmptyWorkspace(): WorkspaceData {
  const now = new Date(0).toISOString();
  const user: User = { id: CURRENT_USER, name: "You", email: "", initials: "Y", color: "#2563eb", title: "" };
  return {
    version: 2,
    workspaceName: "Workspace",
    currentUserId: CURRENT_USER,
    users: { [user.id]: user },
    projects: {},
    sections: {},
    tasks: {},
    subtasks: {},
    comments: {},
    notifications: {},
    activities: {},
    automations: {},
    automationRuns: {},
    customFields: {},
    forms: {},
    formSubmissions: {},
    templates: byId(BUILT_IN_TEMPLATES),
    meta: { seededAt: now, updatedAt: now },
  };
}
