"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import type { Project, User } from "@worker/types";
import type { ProjectStats } from "@worker/lib/selectors";
import { cn } from "@worker/lib/utils";
import { Avatar } from "@worker/components/ui/avatar";
import { ProgressBar } from "@worker/components/ui/misc";
import { DueDateLabel } from "@worker/components/task/task-primitives";
import { projectHref } from "@worker/features/projects/project-filters";
import { ProjectMenu } from "@worker/features/projects/project-menu";
import { ProjectStarButton } from "@worker/features/projects/project-star-button";
import { ProjectStatusBadge } from "@worker/features/projects/project-status-badge";

/** Column widths shared by the header row and every project row. */
const COL = {
  name: "flex min-w-0 flex-1 items-center gap-2",
  status: "hidden w-24 shrink-0 sm:block",
  progress: "hidden w-36 shrink-0 items-center gap-2 md:flex",
  tasks: "hidden w-16 shrink-0 text-right tabular-nums md:block",
  overdue: "hidden w-16 shrink-0 text-right tabular-nums lg:block",
  due: "hidden w-24 shrink-0 sm:block",
  owner: "flex w-6 shrink-0 justify-center",
  actions: "flex w-[90px] shrink-0 items-center justify-end gap-0.5 sm:w-14",
} as const;

export function ProjectListHeader() {
  const tr = useT();
  return (
    <div className="flex h-8 items-center gap-3 border-b border-line bg-surface-muted/60 px-4 text-2xs font-semibold uppercase tracking-wide text-fg-faint" aria-hidden>
      <div className={COL.name}>{tr("Name")}</div>
      <div className={COL.status}>{tr("Status")}</div>
      <div className={COL.progress}>{tr("Progress")}</div>
      <div className={COL.tasks}>{tr("Tasks")}</div>
      <div className={COL.overdue}>{tr("Overdue")}</div>
      <div className={COL.due}>{tr("Due")}</div>
      <div className={COL.owner}>{tr("Owner")}</div>
      <div className={COL.actions} />
    </div>
  );
}

export interface ProjectRowProps {
  project: Project;
  stats: ProjectStats;
  owner: User | undefined;
}

/** 44px list row. Like the card, the name link stretches over the row; star and menu float above it. */
export function ProjectRow({ project, stats, owner }: ProjectRowProps) {
  const tr = useT();
  const complete = project.status === "complete";
  return (
    <div
      className={cn(
        "group relative flex h-11 items-center gap-3 border-b border-line px-4 text-base transition-colors last:border-b-0 hover:bg-surface-hover focus-within:bg-surface-hover",
        project.archived && "bg-surface-muted/40",
      )}
    >
      <div className={COL.name}>
        <span aria-hidden className="size-3.5 shrink-0 rounded-sm" style={{ backgroundColor: project.color }} />
        <Link
          href={projectHref(project.id)}
          className="min-w-0 truncate font-medium text-fg outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary"
        >
          {project.name}
        </Link>
        {project.archived ? <span className="shrink-0 text-xs text-fg-faint">{tr("Archived")}</span> : null}
      </div>
      <div className={COL.status}>
        <ProjectStatusBadge status={project.status} />
      </div>
      <div className={COL.progress}>
        <span className="w-24 shrink-0">
          <ProgressBar value={stats.progress} tone={stats.progress === 100 ? "bg-success" : "bg-primary"} />
        </span>
        <span className="w-8 text-right text-xs text-fg-muted tabular-nums">{stats.progress}%</span>
      </div>
      <div className={cn(COL.tasks, "text-sm text-fg-muted")}>
        {stats.completed}/{stats.total}
      </div>
      <div className={cn(COL.overdue, "text-sm", stats.overdue > 0 ? "font-medium text-danger" : "text-fg-faint")}>{stats.overdue}</div>
      <div className={COL.due}>
        <DueDateLabel dueDate={project.dueDate} completed={complete} size="xs" placeholder={tr("No due date")} />
      </div>
      <div className={COL.owner}>
        <Avatar user={owner} size="sm" title={owner ? `Owner: ${owner.name}` : "No owner"} />
      </div>
      <div className={cn(COL.actions, "relative z-10")}>
        <ProjectStarButton project={project} />
        <ProjectMenu project={project} stats={stats} />
      </div>
    </div>
  );
}
