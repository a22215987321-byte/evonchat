import type { Activity, ISODate, Project, Task, TaskPriority, WorkspaceData } from "@worker/types";
import { WEEKDAYS_SHORT, addDays, formatDate, parseISODate, startOfWeek, toISODate } from "@worker/lib/dates";
import {
  selectMyTasks,
  selectOverdueTasks,
  selectRecentActivities,
  selectRecentProjects,
  selectRecentlyUpdatedTasks,
  selectUpcomingTasks,
} from "@worker/lib/selectors";
import { sortBy } from "@worker/lib/utils";

/**
 * Pure helpers that shape workspace data for the Home dashboard. Kept in the
 * feature folder because nothing else needs them; everything here is derived
 * from the immutable snapshot and memoized by the page.
 */

export const UPCOMING_DAYS = 14;
export const UPCOMING_LIMIT = 10;
export const RECENT_PROJECTS_LIMIT = 5;
export const RECENT_TASKS_LIMIT = 8;
export const ACTIVITY_LIMIT = 10;

const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export interface HomeStats {
  dueToday: number;
  overdue: number;
  completedThisWeek: number;
  open: number;
}

export interface HomeModel {
  stats: HomeStats;
  /** Incomplete tasks assigned to me that are due today or filed under "Do today". */
  todayTasks: Task[];
  /** Incomplete tasks assigned to me due within the next 14 days (after today). */
  upcoming: Task[];
  overdue: Task[];
  recentProjects: Project[];
  recentTasks: Task[];
  activities: Activity[];
}

export function selectHomeModel(data: WorkspaceData, today: ISODate): HomeModel {
  const me = data.currentUserId;
  const mine = selectMyTasks(data);
  const weekStart = startOfWeek(today);

  const todayTasks = sortBy(
    mine.filter((t) => !t.completed && (t.dueDate === today || t.myTasksSection === "today")),
    (t) => t.dueDate,
    (t) => PRIORITY_RANK[t.priority],
    (t) => t.myTasksOrder,
  );
  const overdue = selectOverdueTasks(data, me);
  const upcoming = selectUpcomingTasks(data, me, UPCOMING_DAYS);

  let dueToday = 0;
  let open = 0;
  let completedThisWeek = 0;
  for (const task of mine) {
    if (task.completed) {
      if (task.completedAt && toISODate(new Date(task.completedAt)) >= weekStart) completedThisWeek += 1;
      continue;
    }
    open += 1;
    if (task.dueDate === today) dueToday += 1;
  }

  return {
    stats: { dueToday, overdue: overdue.length, completedThisWeek, open },
    todayTasks,
    upcoming,
    overdue,
    recentProjects: selectRecentProjects(data, RECENT_PROJECTS_LIMIT),
    recentTasks: selectRecentlyUpdatedTasks(data, RECENT_TASKS_LIMIT),
    activities: selectRecentActivities(data, ACTIVITY_LIMIT),
  };
}

export interface DayGroup {
  date: ISODate;
  label: string;
  tasks: Task[];
}

/** Groups tasks (already sorted by due date) into consecutive day buckets. */
export function groupTasksByDay(tasks: Task[], today: ISODate): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const task of tasks) {
    const date = task.dueDate ?? "";
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.tasks.push(task);
    else groups.push({ date, label: dayGroupLabel(date, today), tasks: [task] });
  }
  return groups;
}

/** "Today", "Tomorrow" or "Wed, Sep 17". */
export function dayGroupLabel(date: ISODate, today: ISODate): string {
  if (!date) return "No due date";
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  const parsed = parseISODate(date);
  if (!parsed) return formatDate(date);
  return `${WEEKDAYS_SHORT[(parsed.getDay() + 6) % 7]}, ${formatDate(date)}`;
}

export function overdueLabel(days: number): string {
  return days === 1 ? "1 day overdue" : `${days} days overdue`;
}

/** Monday of the week after `today`. */
export function nextMonday(today: ISODate): ISODate {
  return addDays(startOfWeek(today), 7);
}

export function greetingFor(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** "Saturday, September 13". */
export function formatFullDate(now: Date): string {
  return now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}
