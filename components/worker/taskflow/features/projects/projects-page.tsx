"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDownUp, FolderKanban, LayoutGrid, LayoutList, Plus, Search } from "lucide-react";
import type { ID, User } from "@worker/types";
import { selectProjectStats, selectProjects } from "@worker/lib/selectors";
import { pluralize } from "@worker/lib/utils";
import { useLocalPreference } from "@worker/hooks";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { PageBody, PageHeader, Toolbar } from "@worker/components/layout/page-header";
import { Button } from "@worker/components/ui/button";
import { SearchInput } from "@worker/components/ui/input";
import { DropdownSelect } from "@worker/components/ui/menu";
import { EmptyState } from "@worker/components/ui/misc";
import { SegmentedControl } from "@worker/components/ui/tabs";
import { ProjectCard } from "@worker/features/projects/project-card";
import { ProjectListHeader, ProjectRow } from "@worker/features/projects/project-row";
import {
  EMPTY_PROJECT_STATS,
  PROJECT_FILTER_ITEMS,
  PROJECT_SORT_OPTIONS,
  filterProjects,
  selectLastTouched,
  sortProjects,
  type ProjectFilter,
  type ProjectSort,
  type ProjectView,
} from "@worker/features/projects/project-filters";

const DEFAULT_FILTER: ProjectFilter = "all";
const DEFAULT_SORT: ProjectSort = "name";
const DEFAULT_VIEW: ProjectView = "grid";

const VIEW_ITEMS: Array<{ value: ProjectView; icon: ReactNode; title: string }> = [
  { value: "grid", icon: <LayoutGrid />, title: "Grid view" },
  { value: "list", icon: <LayoutList />, title: "List view" },
];

/** Projects directory: search, All / Starred / Archived, sort, grid or list. */
export function ProjectsPage() {
  const tr = useT();
  const data = useWorkspaceData();
  const openCreateProject = useUIStore((s) => s.openCreateProject);
  const [filter, setFilter] = useLocalPreference<ProjectFilter>("projects.filter", DEFAULT_FILTER);
  const [sort, setSort] = useLocalPreference<ProjectSort>("projects.sort", DEFAULT_SORT);
  const [view, setView] = useLocalPreference<ProjectView>("projects.view", DEFAULT_VIEW);
  const [query, setQuery] = useState("");

  const allProjects = useMemo(() => selectProjects(data, { includeArchived: true }), [data]);
  const statsById = useMemo(
    () => new Map(allProjects.map((project) => [project.id, selectProjectStats(data, project.id)] as const)),
    [data, allProjects],
  );
  const lastTouched = useMemo(() => selectLastTouched(data), [data]);
  const visible = useMemo(
    () => sortProjects(filterProjects(allProjects, filter, query), sort, statsById, lastTouched),
    [allProjects, filter, query, sort, statsById, lastTouched],
  );
  const activeCount = useMemo(() => allProjects.filter((project) => !project.archived).length, [allProjects]);
  const archivedCount = allProjects.length - activeCount;

  const userById = (id: ID | null): User | undefined => (id ? data.users[id] : undefined);
  const membersOf = (memberIds: ID[], ownerId: ID): User[] =>
    memberIds.filter((id) => id !== ownerId).map((id) => data.users[id]).filter((user): user is User => Boolean(user));

  let body: ReactNode;
  if (allProjects.length === 0) {
    body = (
      <EmptyState
        icon={<FolderKanban />}
        title={tr("No projects yet")}
        description={tr("Projects group tasks into sections with list, board and calendar views.")}
        action={
          <Button variant="primary" icon={<Plus />} onClick={() => openCreateProject()}>
            {tr("New project")}</Button>
        }
      />
    );
  } else if (visible.length === 0) {
    const description = query
      ? `Nothing matches “${query}”.`
      : filter === "starred"
        ? "Star a project to pin it here."
        : filter === "archived"
          ? "Archived projects will show up here."
          : "Every project is archived. Switch to the Archived filter to see them.";
    body = (
      <EmptyState
        icon={<Search />}
        title={tr("No projects match")}
        description={description}
        action={
          query ? (
            <Button variant="outline" size="sm" onClick={() => setQuery("")}>
              {tr("Clear search")}</Button>
          ) : filter !== "all" ? (
            <Button variant="outline" size="sm" onClick={() => setFilter("all")}>
              {tr("Show all projects")}</Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setFilter("archived")}>
              {tr("Show archived")}</Button>
          )
        }
      />
    );
  } else if (view === "grid") {
    body = (
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,280px),1fr))" }}>
        {visible.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            stats={statsById.get(project.id) ?? EMPTY_PROJECT_STATS}
            owner={userById(project.ownerId)}
            members={membersOf(project.memberIds, project.ownerId)}
          />
        ))}
      </div>
    );
  } else {
    body = (
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <ProjectListHeader />
        {visible.map((project) => (
          <ProjectRow key={project.id} project={project} stats={statsById.get(project.id) ?? EMPTY_PROJECT_STATS} owner={userById(project.ownerId)} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        flush
        icon={<FolderKanban />}
        title={tr("Projects")}
        description={archivedCount > 0 ? `${pluralize(activeCount, "project")} · ${archivedCount} archived` : pluralize(activeCount, "project")}
        actions={
          <Button variant="primary" size="sm" icon={<Plus />} onClick={() => openCreateProject()}>
            {tr("New project")}</Button>
        }
      />
      <Toolbar
        right={
          <>
            <DropdownSelect<ProjectSort>
              value={sort}
              options={PROJECT_SORT_OPTIONS}
              onChange={setSort}
              size="sm"
              label={tr("Sort projects")}
              placement="bottom-end"
              renderValue={(option) => (
                <>
                  <ArrowDownUp />
                  <span className="truncate">{tr("Sort:")}{" "}{option?.label ?? "Name"}</span>
                </>
              )}
            />
            <SegmentedControl<ProjectView> items={VIEW_ITEMS} value={view} onChange={setView} />
          </>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder={tr("Search projects…")} aria-label={tr("Search projects")} className="w-56" />
        <SegmentedControl<ProjectFilter> items={PROJECT_FILTER_ITEMS} value={filter} onChange={setFilter} />
        <span className="pl-1 text-xs text-fg-faint tabular-nums">{pluralize(visible.length, "result")}</span>
      </Toolbar>
      <PageBody>{body}</PageBody>
    </div>
  );
}
