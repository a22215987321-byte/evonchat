"use client";

import { useT, useLocaleStore } from "@worker/lib/i18n";

import { useCallback, useMemo } from "react";
import { FolderKanban, House, Plus } from "lucide-react";
import type { ID } from "@worker/types";
import { toISODate } from "@worker/lib/dates";
import { selectCurrentUser, selectProjectStats } from "@worker/lib/selectors";
import { useNow } from "@worker/hooks";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { firstNameOf, greetingFor, selectHomeModel } from "@worker/features/home/home-selectors";
import { StatStrip } from "@worker/features/home/stat-strip";
import { OverdueCard, RecentlyUpdatedCard, TodayTasksCard, UpcomingCard } from "@worker/features/home/task-list-card";
import { RecentProjectsCard } from "@worker/features/home/projects-card";
import { ActivityCard } from "@worker/features/home/activity-card";
import styles from "./home.module.css";

/** Dashboard: greeting, KPI strip, my work for today and what changed recently. */
export function HomePage() {
  const tr = useT();
  const locale = useLocaleStore((state) => state.locale);
  const data = useWorkspaceData();
  const now = useNow();
  const today = toISODate(now);
  const me = selectCurrentUser(data);
  const model = useMemo(() => selectHomeModel(data, today), [data, today]);
  const statsById = useMemo(
    () => new Map(model.recentProjects.map((project) => [project.id, selectProjectStats(data, project.id)] as const)),
    [data, model.recentProjects],
  );
  const projectOf = useCallback((projectId: ID | null) => (projectId ? data.projects[projectId] : undefined), [data]);
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const openCreateProject = useUIStore((s) => s.openCreateProject);

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <div className="min-w-0">
            <div className={styles.eyebrow}>
              <House className="size-3.5" aria-hidden />
              <span>{tr("Home")}</span>
              <span aria-hidden>·</span>
              <time dateTime={today}>{new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, { weekday: "long", month: "long", day: "numeric" }).format(now)}</time>
            </div>
            <h1 className={styles.title}>
              {tr("{greeting}, {name}", { greeting: tr(greetingFor(now)), name: me ? firstNameOf(me.name) : tr("there") })}
            </h1>
            <p className={styles.description}>
              {model.stats.overdue > 0
                ? tr("{overdue} overdue · {today} due today. Let's focus on what needs you next.", { overdue: model.stats.overdue, today: model.stats.dueToday })
                : tr("Your work, your priorities. Make room for a productive day.")}
            </p>
          </div>
          <div className={styles.actions}>
            <Button variant="primary" size="md" icon={<Plus />} onClick={() => openCreateTask({ assigneeId: data.currentUserId })}>
              {tr("New task")}</Button>
            <Button variant="outline" size="md" icon={<FolderKanban />} onClick={() => openCreateProject()}>
              {tr("New project")}</Button>
          </div>
        </header>
        <StatStrip stats={model.stats} />
        <div className={styles.columns}>
          <div className={styles.column}>
            <p className={styles.columnLabel}>{tr("Your priorities")}</p>
            <TodayTasksCard tasks={model.todayTasks} projectOf={projectOf} onAdd={() => openCreateTask({ assigneeId: data.currentUserId, dueDate: today })} />
            <OverdueCard tasks={model.overdue} today={today} projectOf={projectOf} />
            <UpcomingCard tasks={model.upcoming} today={today} projectOf={projectOf} />
          </div>
          <div className={styles.column}>
            <p className={styles.columnLabel}>{tr("Workspace overview")}</p>
            <RecentProjectsCard projects={model.recentProjects} statsById={statsById} />
            <RecentlyUpdatedCard tasks={model.recentTasks} projectOf={projectOf} now={now} />
            <ActivityCard activities={model.activities} data={data} now={now} />
          </div>
        </div>
      </div>
    </div>
  );
}
