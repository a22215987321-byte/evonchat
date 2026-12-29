"use client";

import { useT } from "@worker/lib/i18n";

import { ArrowDown, ArrowUp, ArrowUpDown, Briefcase } from "lucide-react";
import { cn } from "@worker/lib/utils";
import { Button } from "@worker/components/ui/button";
import { Card, EmptyState } from "@worker/components/ui/misc";
import { PortfolioRow } from "@worker/features/portfolios/portfolio-row";
import { PORTFOLIO_GRID, type PortfolioRowData, type PortfolioSort, type PortfolioSortKey } from "@worker/features/portfolios/portfolio-model";

export interface PortfolioTableProps {
  rows: PortfolioRowData[];
  sort: PortfolioSort;
  onSort: (key: PortfolioSortKey) => void;
  /** Archived projects hidden by the toolbar switch; drives the empty-state copy. */
  hiddenArchived: number;
  onShowArchived: () => void;
  onCreateProject: () => void;
}

interface SortHeaderProps {
  label: string;
  sortKey: PortfolioSortKey;
  sort: PortfolioSort;
  onSort: (key: PortfolioSortKey) => void;
}

function SortHeader({ label, sortKey, sort, onSort }: SortHeaderProps) {
  const active = sort.key === sortKey;
  const Icon = active ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <div role="columnheader" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="min-w-0">
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        title={`Sort by ${label.toLowerCase()}`}
        className={cn(
          "group/sort -ml-1 inline-flex h-6 max-w-full items-center gap-1 rounded-sm px-1 text-xs font-medium uppercase tracking-wide transition-colors hover:bg-surface-hover hover:text-fg focus-ring",
          active ? "text-fg" : "text-fg-muted",
        )}
      >
        <span className="truncate">{label}</span>
        <Icon
          aria-hidden
          className={cn(
            "size-3 shrink-0 transition-opacity",
            active ? "opacity-100" : "opacity-0 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100",
          )}
        />
      </button>
    </div>
  );
}

function StaticHeader({ label, srOnly }: { label: string; srOnly?: boolean }) {
  return (
    <div role="columnheader" className="truncate text-xs font-medium uppercase tracking-wide text-fg-muted">
      {srOnly ? <span className="sr-only">{label}</span> : label}
    </div>
  );
}

export function PortfolioTable({ rows, sort, onSort, hiddenArchived, onShowArchived, onCreateProject }: PortfolioTableProps) {
  const tr = useT();
  if (rows.length === 0) {
    const archivedOnly = hiddenArchived > 0;
    return (
      <Card>
        <EmptyState
          icon={<Briefcase />}
          title={archivedOnly ? "All projects are archived" : tr("No projects yet")}
          description={
            archivedOnly
              ? `${hiddenArchived} archived project${hiddenArchived === 1 ? " is" : "s are"} hidden. Turn on "Show archived" to roll them up here.`
              : "Create a project and it will show up here with its status, progress and next milestone."
          }
          action={
            archivedOnly ? (
              <Button variant="outline" onClick={onShowArchived}>
                {tr("Show archived")}</Button>
            ) : (
              <Button variant="primary" onClick={onCreateProject}>
                {tr("New project")}</Button>
            )
          }
        />
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <div role="table" aria-label={tr("Projects")} className="min-w-[1056px]">
          <div role="row" className={cn(PORTFOLIO_GRID, "h-9 border-b border-line bg-surface-muted px-4")}>
            <SortHeader label={tr("Project")} sortKey="name" sort={sort} onSort={onSort} />
            <SortHeader label={tr("Status")} sortKey="status" sort={sort} onSort={onSort} />
            <SortHeader label={tr("Progress")} sortKey="progress" sort={sort} onSort={onSort} />
            <StaticHeader label={tr("Tasks")} />
            <StaticHeader label={tr("Overdue")} />
            <StaticHeader label={tr("Next milestone")} />
            <SortHeader label={tr("Due date")} sortKey="due" sort={sort} onSort={onSort} />
            <StaticHeader label={tr("Owner")} />
            <StaticHeader label={tr("Starred")} srOnly />
          </div>
          <div role="rowgroup">
            {rows.map((row) => (
              <PortfolioRow key={row.project.id} row={row} />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
