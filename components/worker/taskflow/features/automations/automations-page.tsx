"use client";

import { useT } from "@worker/lib/i18n";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "@worker/navigation";
import { Plus, Zap } from "lucide-react";
import type { ID } from "@worker/types";
import { selectAutomationsForProject, selectProjects, selectSectionsForProject } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { useLocalPreference } from "@worker/hooks";
import { Button } from "@worker/components/ui/button";
import { Card, CardHeader, EmptyState } from "@worker/components/ui/misc";
import { ProjectPicker } from "@worker/components/task/task-pickers";
import { PageBody, PageHeader, Toolbar } from "@worker/components/layout/page-header";
import { AutomationBuilder } from "@worker/features/automations/automation-builder";
import { AutomationRow } from "@worker/features/automations/automation-row";
import { RecentRuns } from "@worker/features/automations/recent-runs";
import { QUICK_STARTS, type QuickStart } from "@worker/features/automations/quick-starts";
import type { AutomationDraft } from "@worker/features/automations/automation-draft";

const PROJECT_PREF_KEY = "automations.project";
const NO_PREF = "";
const DESCRIPTION = "Rules that run automatically when work changes.";

type BuilderState = { kind: "new"; draft?: AutomationDraft } | { kind: "edit"; ruleId: ID } | null;

/** /automations — project-scoped rule list, quick starts and run history. */
export function AutomationsPage() {
  const tr = useT();
  return (
    <Suspense fallback={<PageHeader title={tr("Automations")} icon={<Zap />} description={tr(DESCRIPTION)} />}>
      <AutomationsPageInner />
    </Suspense>
  );
}

function AutomationsPageInner() {
  const tr = useT();
  const searchParams = useSearchParams();
  const paramProjectId = searchParams.get("project");
  const data = useWorkspaceData();
  const openCreateProject = useUIStore((s) => s.openCreateProject);
  const projects = useMemo(() => selectProjects(data), [data]);
  const [preferredId, setPreferredId] = useLocalPreference<string>(PROJECT_PREF_KEY, NO_PREF);
  const [pickedId, setPickedId] = useState<ID | null>(null);
  const [builder, setBuilder] = useState<BuilderState>(null);

  // Explicit pick this visit > ?project= param > persisted preference > first project.
  const projectId = useMemo(() => {
    const valid = (id: string | null | undefined): ID | null => (id && projects.some((p) => p.id === id) ? id : null);
    return valid(pickedId) ?? valid(paramProjectId) ?? valid(preferredId) ?? projects[0]?.id ?? null;
  }, [pickedId, paramProjectId, preferredId, projects]);

  const project = projectId ? data.projects[projectId] : undefined;
  const rules = useMemo(() => (projectId ? selectAutomationsForProject(data, projectId) : []), [data, projectId]);
  const sections = useMemo(() => (projectId ? selectSectionsForProject(data, projectId) : []), [data, projectId]);
  const enabledCount = rules.filter((rule) => rule.enabled).length;
  const editingRule = builder?.kind === "edit" ? data.automations[builder.ruleId] : undefined;

  const selectProject = (id: ID | null) => {
    if (!id) return;
    setPickedId(id);
    setPreferredId(id);
  };
  const openNew = () => setBuilder({ kind: "new" });
  const openQuickStart = (quickStart: QuickStart) => setBuilder({ kind: "new", draft: quickStart.build(sections) });

  return (
    <>
      <PageHeader
        title={tr("Automations")}
        icon={<Zap />}
        description={tr(DESCRIPTION)}
        flush
        actions={
          <Button variant="primary" icon={<Plus />} onClick={openNew} disabled={!project}>
            {tr("New rule")}</Button>
        }
      />
      <Toolbar
        right={
          project ? (
            <span className="text-xs tabular-nums text-fg-muted">
              {rules.length} {rules.length === 1 ? "rule" : "rules"} · {enabledCount} {tr("enabled")}</span>
          ) : null
        }
      >
        <span className="text-sm text-fg-muted">{tr("Project")}</span>
        <ProjectPicker value={projectId} onChange={selectProject} allowNone={false} size="sm" disabled={!projects.length} />
      </Toolbar>

      <PageBody className="flex flex-col gap-5">
        <p className="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm leading-relaxed text-fg-muted">{tr("Automations run while worker mode is open. Due dates are checked every minute; closing this workspace pauses those checks.")}</p>
        {!project ? (
          <EmptyState
            icon={<Zap />}
            title={tr("No projects yet")}
            description={tr("Rules belong to a project. Create one to start automating its work.")}
            action={
              <Button variant="primary" icon={<Plus />} onClick={() => openCreateProject()}>
                {tr("New project")}</Button>
            }
          />
        ) : (
          <>
            <Card>
              <CardHeader title={tr("Rules")} description={tr("Run whenever a matching event happens in {name}.", { name: project.name })} />
              {rules.length ? (
                rules.map((rule) => <AutomationRow key={rule.id} rule={rule} onEdit={() => setBuilder({ kind: "edit", ruleId: rule.id })} />)
              ) : (
                <EmptyState
                  size="sm"
                  icon={<Zap />}
                  title={tr("No rules in this project yet")}
                  description={tr("Pick a quick start below or build a rule from scratch.")}
                  action={
                    <Button variant="outline" icon={<Plus />} onClick={openNew}>
                      {tr("New rule")}</Button>
                  }
                />
              )}
            </Card>

            <section aria-labelledby="quick-starts-heading">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 id="quick-starts-heading" className="text-base font-semibold text-fg">
                  {tr("Quick starts")}</h2>
                <p className="truncate text-xs text-fg-muted">{tr("Common rules, prefilled for")}{" "}{project.name}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {QUICK_STARTS.map((quickStart) => (
                  <QuickStartCard key={quickStart.id} quickStart={quickStart} onClick={() => openQuickStart(quickStart)} />
                ))}
              </div>
            </section>

            <RecentRuns projectId={project.id} />
          </>
        )}
      </PageBody>

      {builder && project && (builder.kind === "new" || editingRule) ? (
        <AutomationBuilder
          key={builder.kind === "edit" ? builder.ruleId : "new"}
          projectId={project.id}
          rule={builder.kind === "edit" ? editingRule : undefined}
          initialDraft={builder.kind === "new" ? builder.draft : undefined}
          onClose={() => setBuilder(null)}
        />
      ) : null}
    </>
  );
}

function QuickStartCard({ quickStart, onClick }: { quickStart: QuickStart; onClick: () => void }) {
  const tr = useT();
  const Icon = quickStart.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-start gap-3 rounded-lg border border-line bg-surface p-3 text-left shadow-xs transition-colors hover:border-line-strong hover:bg-surface-hover focus-ring"
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary [&>svg]:size-4">
        <Icon aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-base font-medium text-fg">{tr(quickStart.title)}</span>
        <span className="mt-0.5 block text-sm text-fg-muted">{tr(quickStart.description)}</span>
      </span>
    </button>
  );
}
