import type { DropdownOption } from "@worker/components/ui/menu";
import type { ID, Project, WorkspaceData } from "@worker/types";
import type { ProjectStats } from "@worker/lib/selectors";
import { compareISODate } from "@worker/lib/dates";
import { matchesQuery } from "@worker/lib/utils";

/**
 * View-state types and pure helpers for the Projects directory. Kept out of
 * the page component so filtering/sorting stays testable and the JSX small.
 */

export type ProjectFilter = "all" | "starred" | "archived";
export type ProjectSort = "name" | "due" | "updated" | "progress";
export type ProjectView = "grid" | "list";

export const PROJECT_FILTER_ITEMS: Array<{ value: ProjectFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "starred", label: "Starred" },
  { value: "archived", label: "Archived" },
];

export const PROJECT_SORT_OPTIONS: DropdownOption<ProjectSort>[] = [
  { value: "name", label: "Name", description: "A → Z" },
  { value: "due", label: "Due date", description: "Soonest first" },
  { value: "updated", label: "Recently updated", description: "Latest activity first" },
  { value: "progress", label: "Progress", description: "Most complete first" },
];

export const EMPTY_PROJECT_STATS: ProjectStats = {
  total: 0,
  completed: 0,
  inProgress: 0,
  overdue: 0,
  progress: 0,
  byStatus: { not_started: 0, in_progress: 0, blocked: 0, review: 0, done: 0 },
  byPriority: { low: 0, medium: 0, high: 0, urgent: 0 },
  byType: { task: 0, approval: 0, milestone: 0 },
};

/** Latest `updatedAt` per project, taking its tasks into account. */
export function selectLastTouched(data: WorkspaceData): Map<ID, string> {
  const touched = new Map<ID, string>();
  for (const project of Object.values(data.projects)) touched.set(project.id, project.updatedAt);
  for (const task of Object.values(data.tasks)) {
    if (!task.projectId) continue;
    const previous = touched.get(task.projectId) ?? "";
    if (task.updatedAt > previous) touched.set(task.projectId, task.updatedAt);
  }
  return touched;
}

export function filterProjects(projects: Project[], filter: ProjectFilter, query: string): Project[] {
  return projects.filter((project) => {
    if (filter === "archived") {
      if (!project.archived) return false;
    } else if (project.archived) {
      return false;
    }
    if (filter === "starred" && !project.favorite) return false;
    return matchesQuery(`${project.name} ${project.description}`, query);
  });
}

const byName = (a: Project, b: Project) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

export function sortProjects(
  projects: Project[],
  sort: ProjectSort,
  statsById: ReadonlyMap<ID, ProjectStats>,
  lastTouched: ReadonlyMap<ID, string>,
): Project[] {
  return [...projects].sort((a, b) => {
    switch (sort) {
      case "due":
        return compareISODate(a.dueDate, b.dueDate) || byName(a, b);
      case "updated":
        return (lastTouched.get(b.id) ?? b.updatedAt).localeCompare(lastTouched.get(a.id) ?? a.updatedAt) || byName(a, b);
      case "progress":
        return (statsById.get(b.id)?.progress ?? 0) - (statsById.get(a.id)?.progress ?? 0) || byName(a, b);
      default:
        return byName(a, b);
    }
  });
}

export function projectHref(projectId: ID): string {
  return `/projects/${projectId}/list`;
}
