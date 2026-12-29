import type {
  Activity,
  Automation,
  Comment,
  CustomField,
  Form,
  ID,
  MyTasksSection,
  Notification,
  Project,
  Section,
  Subtask,
  Task,
  User,
  WorkspaceData,
} from "@worker/types";
import { addDays, endOfWeek, isOverdue, startOfWeek, todayISO } from "@worker/lib/dates";
import { sortBy } from "@worker/lib/utils";

/**
 * Pure read helpers over `WorkspaceData`. Components call these through
 * `useWorkspace((s) => selectX(s.data, ...))` so query logic never lives in JSX.
 * Every function returns a NEW array; memoize in components when needed.
 */

export const selectCurrentUser = (data: WorkspaceData): User => data.users[data.currentUserId];
export const selectUsers = (data: WorkspaceData): User[] => sortBy(Object.values(data.users), (u) => u.name);
export const selectUser = (data: WorkspaceData, id: ID | null | undefined): User | undefined =>
  id ? data.users[id] : undefined;

export const selectProjects = (data: WorkspaceData, options?: { includeArchived?: boolean }): Project[] =>
  sortBy(
    Object.values(data.projects).filter((p) => options?.includeArchived || !p.archived),
    (p) => (p.favorite ? 0 : 1),
    (p) => p.name.toLowerCase(),
  );

export const selectFavoriteProjects = (data: WorkspaceData): Project[] =>
  selectProjects(data).filter((p) => p.favorite);

export const selectProject = (data: WorkspaceData, id: ID | null | undefined): Project | undefined =>
  id ? data.projects[id] : undefined;

export const selectSectionsForProject = (data: WorkspaceData, projectId: ID): Section[] =>
  sortBy(
    Object.values(data.sections).filter((s) => s.projectId === projectId),
    (s) => s.order,
  );

export const selectSection = (data: WorkspaceData, id: ID | null | undefined): Section | undefined =>
  id ? data.sections[id] : undefined;

export const selectTask = (data: WorkspaceData, id: ID | null | undefined): Task | undefined =>
  id ? data.tasks[id] : undefined;

export const selectTasksForProject = (data: WorkspaceData, projectId: ID): Task[] =>
  sortBy(
    Object.values(data.tasks).filter((t) => t.projectId === projectId),
    (t) => t.order,
  );

export const selectTasksForSection = (data: WorkspaceData, sectionId: ID): Task[] =>
  sortBy(
    Object.values(data.tasks).filter((t) => t.sectionId === sectionId),
    (t) => t.order,
  );

/** Tasks assigned to a user, sorted by My Tasks order. */
export const selectTasksForAssignee = (data: WorkspaceData, userId: ID): Task[] =>
  sortBy(
    Object.values(data.tasks).filter((t) => t.assigneeId === userId),
    (t) => t.myTasksOrder,
  );

export const selectMyTasks = (data: WorkspaceData): Task[] => selectTasksForAssignee(data, data.currentUserId);

export const selectMyTasksBySection = (data: WorkspaceData): Record<MyTasksSection, Task[]> => {
  const buckets: Record<MyTasksSection, Task[]> = {
    recently_assigned: [],
    today: [],
    this_week: [],
    next_week: [],
    later: [],
  };
  for (const task of selectMyTasks(data)) buckets[task.myTasksSection].push(task);
  return buckets;
};

export const selectSubtasksForTask = (data: WorkspaceData, taskId: ID): Subtask[] =>
  sortBy(
    Object.values(data.subtasks).filter((s) => s.taskId === taskId),
    (s) => s.order,
  );

export const selectCommentsForTask = (data: WorkspaceData, taskId: ID): Comment[] =>
  sortBy(
    Object.values(data.comments).filter((c) => c.taskId === taskId),
    (c) => c.createdAt,
  );

/** Newest first. */
export const selectActivitiesForTask = (data: WorkspaceData, taskId: ID): Activity[] =>
  sortBy(
    Object.values(data.activities).filter((a) => a.taskId === taskId),
    (a) => a.createdAt,
  ).reverse();

/** Newest first, project-level plus every task in the project. */
export const selectActivitiesForProject = (data: WorkspaceData, projectId: ID, limit = 50): Activity[] =>
  sortBy(
    Object.values(data.activities).filter((a) => a.projectId === projectId),
    (a) => a.createdAt,
  )
    .reverse()
    .slice(0, limit);

/** Newest first, across the workspace. */
export const selectRecentActivities = (data: WorkspaceData, limit = 20): Activity[] =>
  sortBy(Object.values(data.activities), (a) => a.createdAt)
    .reverse()
    .slice(0, limit);

/** Notifications for the current user, newest first. */
export const selectMyNotifications = (data: WorkspaceData): Notification[] =>
  sortBy(
    Object.values(data.notifications).filter((n) => n.recipientId === data.currentUserId),
    (n) => n.createdAt,
  ).reverse();

export const selectUnreadCount = (data: WorkspaceData): number =>
  Object.values(data.notifications).filter((n) => n.recipientId === data.currentUserId && !n.read && !n.archived)
    .length;

export const selectAutomations = (data: WorkspaceData): Automation[] =>
  sortBy(Object.values(data.automations), (a) => a.createdAt).reverse();

export const selectAutomationsForProject = (data: WorkspaceData, projectId: ID): Automation[] =>
  selectAutomations(data).filter((a) => a.projectId === projectId);

export const selectCustomFields = (data: WorkspaceData): CustomField[] =>
  sortBy(Object.values(data.customFields), (f) => f.createdAt);

export const selectCustomFieldsForProject = (data: WorkspaceData, projectId: ID | null): CustomField[] => {
  const project = projectId ? data.projects[projectId] : undefined;
  if (!project) return [];
  return project.customFieldIds.map((id) => data.customFields[id]).filter((f): f is CustomField => Boolean(f));
};

export const selectForms = (data: WorkspaceData): Form[] => sortBy(Object.values(data.forms), (f) => f.createdAt);

export const selectTemplates = (data: WorkspaceData) =>
  sortBy(Object.values(data.templates), (t) => (t.builtIn ? 0 : 1), (t) => t.createdAt);

// ---------------------------------------------------------------------------
// Derived / dashboard helpers
// ---------------------------------------------------------------------------

export interface ProjectStats {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
  progress: number;
  byStatus: Record<Task["status"], number>;
  byPriority: Record<Task["priority"], number>;
  byType: Record<Task["type"], number>;
}

export const selectProjectStats = (data: WorkspaceData, projectId: ID): ProjectStats => {
  const tasks = selectTasksForProject(data, projectId);
  const byStatus: ProjectStats["byStatus"] = { not_started: 0, in_progress: 0, blocked: 0, review: 0, done: 0 };
  const byPriority: ProjectStats["byPriority"] = { low: 0, medium: 0, high: 0, urgent: 0 };
  const byType: ProjectStats["byType"] = { task: 0, approval: 0, milestone: 0 };
  let completed = 0;
  let overdue = 0;
  for (const task of tasks) {
    byStatus[task.status] += 1;
    byPriority[task.priority] += 1;
    byType[task.type] += 1;
    if (task.completed) completed += 1;
    if (isOverdue(task.dueDate, task.completed)) overdue += 1;
  }
  return {
    total: tasks.length,
    completed,
    inProgress: byStatus.in_progress,
    overdue,
    progress: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
    byStatus,
    byPriority,
    byType,
  };
};

export const selectOverdueTasks = (data: WorkspaceData, userId?: ID): Task[] =>
  sortBy(
    Object.values(data.tasks).filter(
      (t) => isOverdue(t.dueDate, t.completed) && (userId === undefined || t.assigneeId === userId),
    ),
    (t) => t.dueDate,
  );

export const selectTasksDueToday = (data: WorkspaceData, userId?: ID): Task[] => {
  const today = todayISO();
  return sortBy(
    Object.values(data.tasks).filter(
      (t) => !t.completed && t.dueDate === today && (userId === undefined || t.assigneeId === userId),
    ),
    (t) => t.priority,
  );
};

/** Incomplete tasks due after today within `days` days. */
export const selectUpcomingTasks = (data: WorkspaceData, userId?: ID, days = 14): Task[] => {
  const today = todayISO();
  const horizon = addDays(today, days);
  return sortBy(
    Object.values(data.tasks).filter(
      (t) =>
        !t.completed &&
        t.dueDate !== null &&
        t.dueDate > today &&
        t.dueDate <= horizon &&
        (userId === undefined || t.assigneeId === userId),
    ),
    (t) => t.dueDate,
  );
};

export const selectTasksDueThisWeek = (data: WorkspaceData, userId?: ID): Task[] => {
  const today = todayISO();
  const start = startOfWeek(today);
  const end = endOfWeek(today);
  return Object.values(data.tasks).filter(
    (t) =>
      !t.completed &&
      t.dueDate !== null &&
      t.dueDate >= start &&
      t.dueDate <= end &&
      (userId === undefined || t.assigneeId === userId),
  );
};

/** Projects ordered by most recent task/project activity. */
export const selectRecentProjects = (data: WorkspaceData, limit = 6): Project[] => {
  const lastTouched = new Map<ID, string>();
  for (const project of Object.values(data.projects)) lastTouched.set(project.id, project.updatedAt);
  for (const task of Object.values(data.tasks)) {
    if (!task.projectId) continue;
    const prev = lastTouched.get(task.projectId) ?? "";
    if (task.updatedAt > prev) lastTouched.set(task.projectId, task.updatedAt);
  }
  return selectProjects(data)
    .sort((a, b) => (lastTouched.get(b.id) ?? "").localeCompare(lastTouched.get(a.id) ?? ""))
    .slice(0, limit);
};

export const selectRecentlyUpdatedTasks = (data: WorkspaceData, limit = 8): Task[] =>
  sortBy(Object.values(data.tasks), (t) => t.updatedAt)
    .reverse()
    .slice(0, limit);

/** Tasks in a project with a due date inside [from, to]. */
export const selectTasksInRange = (data: WorkspaceData, from: string, to: string, projectId?: ID, userId?: ID): Task[] =>
  Object.values(data.tasks).filter(
    (t) =>
      t.dueDate !== null &&
      t.dueDate >= from &&
      t.dueDate <= to &&
      (projectId === undefined || t.projectId === projectId) &&
      (userId === undefined || t.assigneeId === userId),
  );

export interface SearchHit {
  kind: "project" | "task" | "milestone" | "approval";
  id: ID;
  title: string;
  subtitle: string;
  projectId: ID | null;
}

export const selectSearchHits = (data: WorkspaceData, query: string, limit = 20): SearchHit[] => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const project of selectProjects(data)) {
    if (project.name.toLowerCase().includes(q) || project.description.toLowerCase().includes(q)) {
      hits.push({ kind: "project", id: project.id, title: project.name, subtitle: "Project", projectId: project.id });
    }
  }
  for (const task of Object.values(data.tasks)) {
    if (task.title.toLowerCase().includes(q) || task.description.toLowerCase().includes(q)) {
      const project = task.projectId ? data.projects[task.projectId] : undefined;
      hits.push({
        kind: task.type === "task" ? "task" : task.type,
        id: task.id,
        title: task.title,
        subtitle: project ? project.name : "No project",
        projectId: task.projectId,
      });
    }
  }
  // Exact prefix matches first, then projects, then the rest.
  return sortBy(
    hits,
    (h) => (h.title.toLowerCase().startsWith(q) ? 0 : 1),
    (h) => (h.kind === "project" ? 0 : 1),
    (h) => h.title.toLowerCase(),
  ).slice(0, limit);
};
