"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import { FolderKanban, Plus } from "lucide-react";
import type { ID, Project } from "@worker/types";
import type { ProjectStats } from "@worker/lib/selectors";
import { useUIStore } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Card, EmptyState, ProgressBar } from "@worker/components/ui/misc";
import { CardList, FooterLink, HomeCardHeader } from "@worker/features/home/home-card-parts";
import { ProjectStatusBadge } from "@worker/features/projects/project-status-badge";
import styles from "./home.module.css";

/** Most recently active projects; each row links to the project list. */
export function RecentProjectsCard({ projects, statsById }: { projects: Project[]; statsById: ReadonlyMap<ID, ProjectStats> }) {
  const tr = useT();
  const openCreateProject = useUIStore((s) => s.openCreateProject);
  return (
    <Card className={styles.card}>
      <HomeCardHeader title={tr("Recent projects")} description={tr("Pick up where your team left off")} />
      <CardList>
        {projects.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<FolderKanban />}
            title={tr("No projects yet")}
            description={tr("Projects group tasks into sections, boards and timelines.")}
            action={
              <Button size="sm" variant="outline" icon={<Plus />} onClick={() => openCreateProject()}>
                {tr("New project")}</Button>
            }
          />
        ) : (
          projects.map((project) => {
            const stats = statsById.get(project.id);
            const progress = stats?.progress ?? 0;
            return (
              <Link key={project.id} href={`/projects/${project.id}/list`} className={styles.projectRow} title={project.name}>
                <span aria-hidden className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${project.color}15`, color: project.color }}><FolderKanban className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="min-w-0 truncate text-base font-medium text-fg">{project.name}</span>
                    <ProjectStatusBadge status={project.status} />
                  </span>
                  <span className="mt-2 flex items-center gap-3">
                    <span className="min-w-0 flex-1" aria-label={`${project.name}: ${progress}% complete`}><ProgressBar value={progress} tone={progress === 100 ? "bg-success" : "bg-primary"} /></span>
                    <span className="shrink-0 text-sm text-fg-muted tabular-nums">{stats ? tr("{done} / {total} done", { done: stats.completed, total: stats.total }) : tr("No tasks")}</span>
                  </span>
                </span>
              </Link>
            );
          })
        )}
        <FooterLink href="/projects">{tr("All projects")}</FooterLink>
      </CardList>
    </Card>
  );
}
