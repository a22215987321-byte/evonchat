"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import { Archive, Calendar } from "lucide-react";
import type { Project, User } from "@worker/types";
import type { ProjectStats } from "@worker/lib/selectors";
import { cn, pluralize } from "@worker/lib/utils";
import { Avatar } from "@worker/components/ui/avatar";
import { Badge } from "@worker/components/ui/badge";
import { Card, ProgressBar } from "@worker/components/ui/misc";
import { DueDateLabel } from "@worker/components/task/task-primitives";
import { projectHref } from "@worker/features/projects/project-filters";
import { ProjectMenu } from "@worker/features/projects/project-menu";
import { ProjectStarButton } from "@worker/features/projects/project-star-button";
import { ProjectStatusBadge } from "@worker/features/projects/project-status-badge";

export interface ProjectCardProps {
  project: Project;
  stats: ProjectStats;
  owner: User | undefined;
  /** Members other than the owner. */
  members: User[];
}

/**
 * Grid tile. The name is a real link whose ::after pseudo-element stretches
 * over the whole card, so the entire tile navigates (middle-click included)
 * while the star and menu sit above it on their own z layer.
 */
export function ProjectCard({ project, stats, owner }: ProjectCardProps) {
  const tr = useT();
  const complete = project.status === "complete";
  return (
    <Card
      className={cn(
        "group relative flex flex-col gap-3 p-4 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-sm focus-within:border-line-strong",
        project.archived && "bg-surface-muted/40",
      )}
    >
      <div className="flex items-center gap-2">
        <span aria-hidden className="size-4 shrink-0 rounded-sm" style={{ backgroundColor: project.color }} />
        <h3 className="min-w-0 flex-1 truncate text-base font-semibold text-fg">
          <Link
            href={projectHref(project.id)}
            className="outline-none after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-primary"
          >
            {project.name}
          </Link>
        </h3>
        <ProjectStarButton project={project} className="relative z-10" />
        <ProjectMenu project={project} stats={stats} className="relative z-10" />
      </div>
      <p className={cn("min-h-8 truncate-2 text-sm", project.description ? "text-fg-muted" : "text-fg-faint")}>{project.description || "No description"}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <ProjectStatusBadge status={project.status} />
        {project.archived ? (
          <Badge size="xs" icon={<Archive />}>
            {tr("Archived")}</Badge>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <ProgressBar value={stats.progress} tone={stats.progress === 100 ? "bg-success" : "bg-primary"} />
        </span>
        <span className="shrink-0 text-xs text-fg-muted tabular-nums">
          {stats.completed} {tr("of")}{" "}{pluralize(stats.total, "task")}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-3">
        <span className="inline-flex min-w-0 items-center gap-1 text-xs text-fg-muted">
          <Calendar className="size-3 shrink-0" aria-hidden />
          <DueDateLabel dueDate={project.dueDate} completed={complete} size="xs" placeholder={tr("No due date")} />
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <Avatar user={owner} size="sm" title={owner ? `Owner: ${owner.name}` : "No owner"} />
        </span>
      </div>
    </Card>
  );
}
