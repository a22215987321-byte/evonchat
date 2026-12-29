"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import { Briefcase, Info, Plus } from "lucide-react";
import { selectProjects } from "@worker/lib/selectors";
import { useLocalPreference } from "@worker/hooks";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { PageBody, PageHeader, Toolbar } from "@worker/components/layout/page-header";
import { Button } from "@worker/components/ui/button";
import { Switch } from "@worker/components/ui/checkbox";
import { PortfolioSummaryTiles } from "@worker/features/portfolios/portfolio-summary";
import { PortfolioTable } from "@worker/features/portfolios/portfolio-table";
import {
  buildRows,
  buildStatsMap,
  DEFAULT_SHOW_ARCHIVED,
  DEFAULT_SORT,
  sortRows,
  summarizeRows,
  type PortfolioSort,
  type PortfolioSortKey,
} from "@worker/features/portfolios/portfolio-model";

/**
 * First-version portfolio view: every project in the workspace rolled up
 * into summary tiles and a sortable table. Custom portfolios come later.
 */
export function PortfoliosPage() {
  const tr = useT();
  const data = useWorkspaceData();
  const openCreateProject = useUIStore((s) => s.openCreateProject);
  const [showArchived, setShowArchived] = useLocalPreference<boolean>("portfolios.showArchived", DEFAULT_SHOW_ARCHIVED);
  const [sort, setSort] = useLocalPreference<PortfolioSort>("portfolios.sort", DEFAULT_SORT);

  const projects = useMemo(() => selectProjects(data, { includeArchived: showArchived }), [data, showArchived]);
  const archivedCount = useMemo(() => Object.values(data.projects).filter((project) => project.archived).length, [data]);
  const statsById = useMemo(() => buildStatsMap(data, projects), [data, projects]);
  const rows = useMemo(() => sortRows(buildRows(data, projects, statsById), sort), [data, projects, statsById, sort]);
  const summary = useMemo(() => summarizeRows(rows), [rows]);

  const toggleSort = (key: PortfolioSortKey) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  const count = rows.length;

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        title={tr("Portfolios")}
        icon={<Briefcase />}
        description={`${count} project${count === 1 ? "" : "s"}`}
        flush
        actions={
          <Button variant="primary" size="sm" icon={<Plus />} onClick={() => openCreateProject()}>
            {tr("New project")}</Button>
        }
      />
      <Toolbar
        right={
          <label className="inline-flex cursor-pointer select-none items-center gap-2 text-sm text-fg-secondary">
            <Switch size="sm" checked={showArchived} onChange={setShowArchived} label={tr("Show archived projects")} />
            <span>
              {tr("Show archived")}{archivedCount > 0 ? <span className="ml-1 text-fg-faint">({archivedCount})</span> : null}
            </span>
          </label>
        }
      >
        <p className="inline-flex min-w-0 items-center gap-1.5 text-xs text-fg-muted">
          <Info className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{tr("Custom portfolios arrive in a later release; this view rolls up every project in the workspace.")}</span>
        </p>
      </Toolbar>
      <PageBody className="flex flex-col gap-4">
        {count > 0 ? <PortfolioSummaryTiles summary={summary} /> : null}
        <PortfolioTable
          rows={rows}
          sort={sort}
          onSort={toggleSort}
          hiddenArchived={showArchived ? 0 : archivedCount}
          onShowArchived={() => setShowArchived(true)}
          onCreateProject={() => openCreateProject()}
        />
      </PageBody>
    </div>
  );
}
