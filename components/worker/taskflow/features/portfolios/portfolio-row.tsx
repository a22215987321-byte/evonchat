"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import { Star } from "lucide-react";
import type { ProjectStatus } from "@worker/types";
import { PROJECT_STATUSES } from "@worker/types";
import { PROJECT_STATUS_META } from "@worker/lib/constants";
import { isBeforeToday } from "@worker/lib/dates";
import { cn } from "@worker/lib/utils";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { IconButton } from "@worker/components/ui/button";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { Dot, ProgressBar } from "@worker/components/ui/misc";
import { DueDateLabel, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { PORTFOLIO_GRID, type PortfolioRowData } from "@worker/features/portfolios/portfolio-model";

const STATUS_OPTIONS: DropdownOption<ProjectStatus>[] = PROJECT_STATUSES.map((status) => ({
  value: status,
  label: PROJECT_STATUS_META[status].label,
  icon: <Dot className={PROJECT_STATUS_META[status].dot} />,
}));

export function PortfolioRow({ row }: { row: PortfolioRowData }) {
  const dates = useDateFormat();
  const tr = useT();
  const { project, stats, nextMilestone, owner } = row;
  const updateProject = useWorkspaceStore((s) => s.updateProject);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleProjectFavorite);
  const openTask = useUIStore((s) => s.openTask);
  const dueOverdue = project.dueDate !== null && project.status !== "complete" && isBeforeToday(project.dueDate);
  const done = stats.total > 0 && stats.progress === 100;

  const changeStatus = (status: ProjectStatus) => {
    if (status === project.status) return;
    updateProject(project.id, { status });
    toast.success("Status updated", `${project.name} · ${PROJECT_STATUS_META[status].label}`);
  };

  return (
    <div
      role="row"
      className={cn(PORTFOLIO_GRID, "group h-11 border-b border-line px-4 text-base transition-colors last:border-b-0 hover:bg-surface-hover")}
    >
      <div role="cell" className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: project.color }} />
        <Link
          href={`/projects/${project.id}/list`}
          title={project.name}
          className={cn("min-w-0 truncate rounded-sm font-medium hover:underline focus-ring", project.archived ? "text-fg-muted" : "text-fg")}
        >
          {project.name}
        </Link>
        {project.archived ? (
          <span className="shrink-0 rounded-sm border border-line bg-surface-muted px-1 text-2xs font-medium uppercase tracking-wide text-fg-muted">
            {tr("Archived")}</span>
        ) : null}
      </div>

      <div role="cell" className="min-w-0">
        <DropdownSelect<ProjectStatus>
          value={project.status}
          options={STATUS_OPTIONS}
          onChange={changeStatus}
          size="xs"
          variant="ghost"
          label={`Status of ${project.name}`}
          className="-ml-1.5 max-w-full"
        />
      </div>

      <div role="cell" className="flex items-center gap-2">
        <ProgressBar value={stats.progress} className="w-28" tone={done ? "bg-success" : "bg-primary"} />
        <span className="w-9 shrink-0 text-right text-sm tabular-nums text-fg-muted">{stats.progress}%</span>
      </div>

      <div role="cell" className="text-sm tabular-nums text-fg-secondary">
        {stats.completed}/{stats.total}
      </div>

      <div role="cell" className={cn("text-sm tabular-nums", stats.overdue > 0 ? "font-medium text-danger" : "text-fg-faint")}>
        {stats.overdue}
      </div>

      <div role="cell" className="min-w-0">
        {nextMilestone ? (
          <button
            type="button"
            onClick={() => openTask(nextMilestone.id)}
            title={nextMilestone.title}
            className="flex min-w-0 max-w-full items-center gap-1.5 rounded-sm text-left text-sm text-fg hover:underline focus-ring"
          >
            <TaskTypeIcon type="milestone" />
            <span className="truncate">{nextMilestone.title}</span>
            <DueDateLabel dueDate={nextMilestone.dueDate} size="xs" className="shrink-0" />
          </button>
        ) : (
          <span className="text-sm text-fg-faint">—</span>
        )}
      </div>

      <div
        role="cell"
        className={cn("text-sm tabular-nums", project.dueDate ? (dueOverdue ? "font-medium text-danger" : "text-fg-secondary") : "text-fg-faint")}
      >
        {project.dueDate ? dates.formatDate(project.dueDate) : "—"}
      </div>

      <div role="cell" className="flex items-center">
        <Avatar user={owner} size="sm" fallback="icon" title={owner ? `Owner: ${owner.name}` : "No owner"} />
      </div>

      <div role="cell" className="flex items-center justify-end">
        <IconButton
          label={project.favorite ? tr("Remove from starred") : tr("Add to starred")}
          size="xs"
          onClick={() => toggleFavorite(project.id)}
          className={project.favorite ? "text-warning hover:text-warning" : "text-fg-faint hover:text-fg"}
        >
          <Star className={cn(project.favorite && "fill-current")} />
        </IconButton>
      </div>
    </div>
  );
}
