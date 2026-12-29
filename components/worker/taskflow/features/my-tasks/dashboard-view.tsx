"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, type KeyboardEvent, type ReactNode } from "react";
import Link from "@worker/navigation";
import { CalendarDays, CircleCheck, ClockAlert, ListChecks } from "lucide-react";
import type { Project, Task, TaskStatus } from "@worker/types";
import { TASK_STATUSES } from "@worker/types";
import { TASK_STATUS_META } from "@worker/lib/constants";
import { isOverdue, startOfWeek, toISODate, todayISO } from "@worker/lib/dates";
import { useUIStore } from "@worker/store/ui-store";
import { PageBody } from "@worker/components/layout/page-header";
import { Card, CardHeader, EmptyState } from "@worker/components/ui/misc";
import { DueDateLabel, ProjectChip, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { useMyTasks } from "@worker/features/my-tasks/use-my-tasks";
import { cn } from "@worker/lib/utils";

const PRIORITY_RANK: Record<Task["priority"], number> = { urgent: 0, high: 1, medium: 2, low: 3 };
const UP_NEXT_LIMIT = 5;

interface ProjectRow {
  key: string;
  project: Project | undefined;
  total: number;
  open: number;
}

/** My Tasks dashboard: personal stats, workload by project and status, and what is due next. */
export function MyTasksDashboardView() {
  const tr = useT();
  const { data, tasks } = useMyTasks();
  const openTask = useUIStore((s) => s.openTask);

  const stats = useMemo(() => {
    const today = todayISO();
    const weekStart = startOfWeek(today);
    let open = 0;
    let dueToday = 0;
    let overdue = 0;
    let completedThisWeek = 0;
    for (const task of tasks) {
      if (!task.completed) {
        open += 1;
        if (task.dueDate === today) dueToday += 1;
        if (isOverdue(task.dueDate, task.completed)) overdue += 1;
      } else if (task.completedAt) {
        const completedOn = new Date(task.completedAt);
        if (!Number.isNaN(completedOn.valueOf()) && toISODate(completedOn) >= weekStart) completedThisWeek += 1;
      }
    }
    return { open, dueToday, overdue, completedThisWeek };
  }, [tasks]);

  const byProject = useMemo<ProjectRow[]>(() => {
    const rows = new Map<string, ProjectRow>();
    for (const task of tasks) {
      const key = task.projectId ?? "__none__";
      let row = rows.get(key);
      if (!row) {
        row = { key, project: task.projectId ? data.projects[task.projectId] : undefined, total: 0, open: 0 };
        rows.set(key, row);
      }
      row.total += 1;
      if (!task.completed) row.open += 1;
    }
    return [...rows.values()].sort((a, b) => b.open - a.open || b.total - a.total || (a.project?.name ?? "zz").localeCompare(b.project?.name ?? "zz"));
  }, [tasks, data.projects]);

  const byStatus = useMemo(() => {
    const counts: Record<TaskStatus, number> = { not_started: 0, in_progress: 0, blocked: 0, review: 0, done: 0 };
    for (const task of tasks) counts[task.status] += 1;
    return TASK_STATUSES.map((status) => ({ status, meta: TASK_STATUS_META[status], count: counts[status] }));
  }, [tasks]);

  const upNext = useMemo(() => {
    const due = tasks.filter((task) => !task.completed && task.dueDate !== null);
    due.sort((a, b) => {
      const da = a.dueDate ?? "";
      const db = b.dueDate ?? "";
      if (da !== db) return da < db ? -1 : 1;
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    });
    return due.slice(0, UP_NEXT_LIMIT);
  }, [tasks]);

  const maxProject = Math.max(1, ...byProject.map((row) => row.total));

  return (
    <PageBody className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label={tr("Assigned to me")} value={stats.open} hint={tr("open tasks")} icon={<ListChecks />} />
        <StatTile label={tr("Due today")} value={stats.dueToday} hint={tr("need attention today")} icon={<CalendarDays />} tone={stats.dueToday ? "warning" : undefined} />
        <StatTile label={tr("Overdue")} value={stats.overdue} hint={stats.overdue ? tr("past their due date") : tr("nothing overdue")} icon={<ClockAlert />} tone={stats.overdue ? "danger" : undefined} />
        <StatTile label={tr("Completed this week")} value={stats.completedThisWeek} hint={tr("since Monday")} icon={<CircleCheck />} tone={stats.completedThisWeek ? "success" : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={tr("By project")} description={tr("Open tasks out of everything assigned to you")} />
          {byProject.length === 0 ? (
            <EmptyState size="sm" title={tr("No tasks yet")} description={tr("Tasks assigned to you will be grouped by project here.")} />
          ) : (
            <ul className="flex flex-col py-2">
              {byProject.map((row) => (
                <li key={row.key} className="flex h-8 items-center gap-2 px-4">
                  <span aria-hidden className={cn("size-2.5 shrink-0 rounded-sm", !row.project && "bg-neutral-300")} style={row.project ? { backgroundColor: row.project.color } : undefined} />
                  {row.project ? (
                    <Link href={`/projects/${row.project.id}/list`} className="w-40 shrink-0 truncate text-sm text-fg hover:underline">
                      {row.project.name}
                    </Link>
                  ) : (
                    <span className="w-40 shrink-0 truncate text-sm text-fg-muted">{tr("No project")}</span>
                  )}
                  <Bar value={row.open} max={maxProject} color={row.project?.color} title={`${row.open} open of ${row.total}`} />
                  <span className="w-14 shrink-0 text-right text-xs tabular-nums text-fg-muted">
                    {row.open} / {row.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title={tr("By status")} description={tr("All of your tasks by current status")} />
          {tasks.length === 0 ? (
            <EmptyState size="sm" title={tr("No tasks yet")} description={tr("Status breakdown appears once you have tasks.")} />
          ) : (
            <ul className="flex flex-col py-2">
              {byStatus.map(({ status, meta, count }) => (
                <li key={status} className="flex h-8 items-center gap-2 px-4">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", meta.dot)} />
                  <span className="w-40 shrink-0 truncate text-sm text-fg">{tr(meta.label)}</span>
                  <Bar value={count} max={tasks.length} toneClass={meta.dot} title={`${count} of ${tasks.length}`} />
                  <span className="w-14 shrink-0 text-right text-xs tabular-nums text-fg-muted">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title={tr("Up next")}
          description={tr("Your next open tasks by due date")}
          action={
            <Link href="/my-tasks/list" className="text-xs font-medium text-primary hover:underline">
              {tr("View all")}</Link>
          }
        />
        {upNext.length === 0 ? (
          <EmptyState size="sm" icon={<CircleCheck />} title={tr("You're all caught up")} description={tr("Open tasks with a due date will show up here.")} />
        ) : (
          <ul className="flex flex-col py-1">
            {upNext.map((task) => (
              <UpNextRow key={task.id} task={task} project={task.projectId ? data.projects[task.projectId] : undefined} onOpen={() => openTask(task.id)} />
            ))}
          </ul>
        )}
      </Card>
    </PageBody>
  );
}

function StatTile({ label, value, hint, icon, tone }: { label: string; value: number; hint?: string; icon: ReactNode; tone?: "danger" | "warning" | "success" }) {
  return (
    <Card className="flex items-start gap-3 p-3">
      <span
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-md border [&>svg]:size-4",
          tone === "danger"
            ? "border-danger/20 bg-danger-soft text-danger"
            : tone === "warning"
              ? "border-warning/20 bg-warning-soft text-warning"
              : tone === "success"
                ? "border-success/20 bg-success-soft text-success"
                : "border-line bg-surface-muted text-fg-secondary",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-fg-muted">{label}</p>
        <p className={cn("text-xl font-semibold leading-7 tabular-nums", tone === "danger" ? "text-danger" : "text-fg")}>{value}</p>
        {hint ? <p className="truncate text-2xs text-fg-faint">{hint}</p> : null}
      </div>
    </Card>
  );
}

function Bar({ value, max, color, toneClass, title }: { value: number; max: number; color?: string; toneClass?: string; title?: string }) {
  const percent = max > 0 ? Math.round((Math.min(value, max) / max) * 100) : 0;
  return (
    <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-active" title={title} role="img" aria-label={title}>
      <span
        className={cn("block h-full rounded-full transition-[width] duration-300", !color && (toneClass ?? "bg-primary"))}
        style={{ width: `${percent}%`, backgroundColor: color }}
      />
    </span>
  );
}

function UpNextRow({ task, project, onOpen }: { task: Task; project: Project | undefined; onOpen: () => void }) {
  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={onKeyDown}
      className="flex h-9 cursor-pointer items-center gap-2 px-4 text-base transition-colors hover:bg-surface-hover focus-ring"
    >
      <TaskTypeIcon type={task.type} completed={task.completed} />
      <span className="min-w-0 flex-1 truncate text-fg">{task.title}</span>
      <ProjectChip project={project} size="xs" className="max-w-44 shrink-0" />
      <DueDateLabel dueDate={task.dueDate} completed={task.completed} size="xs" className="w-20 shrink-0 text-right" />
    </li>
  );
}
