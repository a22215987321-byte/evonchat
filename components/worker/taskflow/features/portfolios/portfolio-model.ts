import type { ID, Project, ProjectStatus, Task, User, WorkspaceData } from "@worker/types";
import { compareISODate } from "@worker/lib/dates";
import { selectProjectStats, selectTasksForProject, selectUser, type ProjectStats } from "@worker/lib/selectors";

/**
 * View-model helpers for the portfolio roll-up. Everything here is pure so
 * the page can memoize each step on the workspace snapshot.
 */

export type PortfolioSortKey = "name" | "status" | "progress" | "due";
export type SortDirection = "asc" | "desc";

export interface PortfolioSort {
  key: PortfolioSortKey;
  dir: SortDirection;
}

export const DEFAULT_SORT: PortfolioSort = { key: "name", dir: "asc" };
export const DEFAULT_SHOW_ARCHIVED = false;

/** Shared grid template so the header row and body rows line up. */
export const PORTFOLIO_GRID =
  "grid grid-cols-[minmax(180px,2fr)_128px_168px_64px_64px_minmax(160px,1.5fr)_84px_44px_32px] items-center gap-x-3";

export interface PortfolioRowData {
  project: Project;
  stats: ProjectStats;
  nextMilestone: Task | null;
  owner: User | undefined;
}

export interface PortfolioSummary {
  projects: number;
  byStatus: Record<ProjectStatus, number>;
  overdue: number;
  totalTasks: number;
  completedTasks: number;
  /** Percentage of all tasks that are complete, 0–100. */
  completion: number;
}

export function buildStatsMap(data: WorkspaceData, projects: Project[]): Map<ID, ProjectStats> {
  const map = new Map<ID, ProjectStats>();
  for (const project of projects) map.set(project.id, selectProjectStats(data, project.id));
  return map;
}

/** Earliest-due incomplete milestone; undated milestones come last. */
export function findNextMilestone(data: WorkspaceData, projectId: ID): Task | null {
  let next: Task | null = null;
  for (const task of selectTasksForProject(data, projectId)) {
    if (task.type !== "milestone" || task.completed) continue;
    if (next === null || compareISODate(task.dueDate, next.dueDate) < 0) next = task;
  }
  return next;
}

export function buildRows(data: WorkspaceData, projects: Project[], stats: Map<ID, ProjectStats>): PortfolioRowData[] {
  return projects.map((project) => ({
    project,
    stats: stats.get(project.id) ?? selectProjectStats(data, project.id),
    nextMilestone: findNextMilestone(data, project.id),
    owner: selectUser(data, project.ownerId),
  }));
}

const STATUS_RANK: Record<ProjectStatus, number> = { on_track: 0, at_risk: 1, off_track: 2, on_hold: 3, complete: 4 };

function byName(a: PortfolioRowData, b: PortfolioRowData): number {
  return a.project.name.localeCompare(b.project.name, undefined, { sensitivity: "base" });
}

export function sortRows(rows: PortfolioRowData[], sort: PortfolioSort): PortfolioRowData[] {
  const dir = sort.dir === "asc" ? 1 : -1;
  const compare = (a: PortfolioRowData, b: PortfolioRowData): number => {
    switch (sort.key) {
      case "name":
        return byName(a, b) * dir;
      case "status":
        return (STATUS_RANK[a.project.status] - STATUS_RANK[b.project.status]) * dir;
      case "progress":
        return (a.stats.progress - b.stats.progress) * dir;
      case "due": {
        const aDue = a.project.dueDate;
        const bDue = b.project.dueDate;
        // Projects without a due date stay at the bottom in both directions.
        if (aDue === null || bDue === null) return compareISODate(aDue, bDue);
        return compareISODate(aDue, bDue) * dir;
      }
      default:
        return 0;
    }
  };
  return [...rows].sort((a, b) => compare(a, b) || byName(a, b));
}

export function summarizeRows(rows: PortfolioRowData[]): PortfolioSummary {
  const byStatus: Record<ProjectStatus, number> = { on_track: 0, at_risk: 0, off_track: 0, on_hold: 0, complete: 0 };
  let overdue = 0;
  let totalTasks = 0;
  let completedTasks = 0;
  for (const row of rows) {
    byStatus[row.project.status] += 1;
    overdue += row.stats.overdue;
    totalTasks += row.stats.total;
    completedTasks += row.stats.completed;
  }
  return {
    projects: rows.length,
    byStatus,
    overdue,
    totalTasks,
    completedTasks,
    completion: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
  };
}
