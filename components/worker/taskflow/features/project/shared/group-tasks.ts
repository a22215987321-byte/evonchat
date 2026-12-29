import type { ID, Section, Task, WorkspaceData } from "@worker/types";
import { MY_TASKS_SECTIONS, TASK_PRIORITIES, TASK_STATUSES } from "@worker/types";
import { MY_TASKS_SECTION_META, TASK_PRIORITY_META, TASK_STATUS_META } from "@worker/lib/constants";
import { selectSectionsForProject } from "@worker/lib/selectors";
import type { TaskGroupKey } from "@worker/features/project/shared/use-task-filters";

export interface TaskGroup {
  key: string;
  label: string;
  tasks: Task[];
  /** Set for `section` groups so drops can target the section. */
  sectionId?: ID;
  /** Hex color (projects). */
  color?: string;
  /** Tailwind dot class (status / priority). */
  dot?: string;
  /** Set for `bucket` groups. */
  bucket?: Task["myTasksSection"];
}

/**
 * Splits an already filtered + sorted task list into display groups.
 * Group order is stable and includes empty groups for section/bucket so
 * users can drop into them.
 */
export function groupTasks(
  tasks: Task[],
  group: TaskGroupKey,
  data: WorkspaceData,
  options?: { projectId?: ID; sections?: Section[] },
): TaskGroup[] {
  switch (group) {
    case "section": {
      const sections = options?.sections ?? (options?.projectId ? selectSectionsForProject(data, options.projectId) : []);
      const groups: TaskGroup[] = sections.map((section) => ({
        key: `section:${section.id}`,
        label: section.name,
        sectionId: section.id,
        tasks: tasks.filter((t) => t.sectionId === section.id),
      }));
      const orphans = tasks.filter((t) => !t.sectionId || !sections.some((s) => s.id === t.sectionId));
      if (orphans.length) groups.push({ key: "section:none", label: "No section", tasks: orphans });
      return groups;
    }
    case "status":
      return TASK_STATUSES.map((status) => ({
        key: `status:${status}`,
        label: TASK_STATUS_META[status].label,
        dot: TASK_STATUS_META[status].dot,
        tasks: tasks.filter((t) => t.status === status),
      })).filter((g) => g.tasks.length > 0);
    case "priority":
      return [...TASK_PRIORITIES]
        .reverse()
        .map((priority) => ({
          key: `priority:${priority}`,
          label: TASK_PRIORITY_META[priority].label,
          dot: TASK_PRIORITY_META[priority].dot,
          tasks: tasks.filter((t) => t.priority === priority),
        }))
        .filter((g) => g.tasks.length > 0);
    case "assignee": {
      const byUser = new Map<string, Task[]>();
      for (const task of tasks) {
        const key = task.assigneeId ?? "__unassigned__";
        (byUser.get(key) ?? byUser.set(key, []).get(key)!).push(task);
      }
      const groups: TaskGroup[] = [];
      for (const [key, list] of byUser) {
        if (key === "__unassigned__") continue;
        groups.push({ key: `assignee:${key}`, label: data.users[key]?.name ?? "Unknown", tasks: list });
      }
      groups.sort((a, b) => a.label.localeCompare(b.label));
      const unassigned = byUser.get("__unassigned__");
      if (unassigned) groups.push({ key: "assignee:none", label: "Unassigned", tasks: unassigned });
      return groups;
    }
    case "bucket":
      return MY_TASKS_SECTIONS.map((bucket) => ({
        key: `bucket:${bucket}`,
        label: MY_TASKS_SECTION_META[bucket].label,
        bucket,
        tasks: tasks.filter((t) => t.myTasksSection === bucket),
      }));
    case "project": {
      const byProject = new Map<string, Task[]>();
      for (const task of tasks) {
        const key = task.projectId ?? "__none__";
        (byProject.get(key) ?? byProject.set(key, []).get(key)!).push(task);
      }
      const groups: TaskGroup[] = [];
      for (const [key, list] of byProject) {
        if (key === "__none__") continue;
        const project = data.projects[key];
        groups.push({ key: `project:${key}`, label: project?.name ?? "Unknown project", color: project?.color, tasks: list });
      }
      groups.sort((a, b) => a.label.localeCompare(b.label));
      const none = byProject.get("__none__");
      if (none) groups.push({ key: "project:none", label: "No project", tasks: none });
      return groups;
    }
    case "none":
    default:
      return [{ key: "all", label: "All tasks", tasks }];
  }
}
