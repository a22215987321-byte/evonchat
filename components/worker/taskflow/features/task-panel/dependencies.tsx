"use client";

import { useT } from "@worker/lib/i18n";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Task } from "@worker/types";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { Input } from "@worker/components/ui/input";
import { TaskTypeIcon } from "@worker/components/task/task-primitives";
import { PanelSection, SectionHeading } from "@worker/features/task-panel/panel-primitives";

/** Uses the existing dependency actions; no separate dependency data or rules. */
export function Dependencies({ task }: { task: Task }) {
  const tr = useT();
  const data = useWorkspaceData();
  const addDependency = useWorkspaceStore((s) => s.addDependency);
  const removeDependency = useWorkspaceStore((s) => s.removeDependency);
  const openTask = useUIStore((s) => s.openTask);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const dependencies = task.dependencyIds.map((id) => data.tasks[id]).filter(Boolean);
  const candidates = Object.values(data.tasks).filter((candidate) => candidate.id !== task.id && !task.dependencyIds.includes(candidate.id) && candidate.title.toLowerCase().includes(query.toLowerCase()));
  return (
    <PanelSection>
      <SectionHeading count={dependencies.length || undefined} action={<Button variant="ghost" size="xs" icon={<Plus />} onClick={() => { setQuery(""); setAdding(true); }}>{tr("Add dependency")}</Button>}>{tr("Dependencies")}</SectionHeading>
      {dependencies.length ? <ul className="flex flex-col gap-1">{dependencies.map((dependency) => (
        <li key={dependency.id} className="flex min-h-8 items-center gap-2">
          <TaskTypeIcon type={dependency.type} completed={dependency.completed} />
          <button className="min-w-0 flex-1 truncate rounded-sm text-left hover:text-primary focus-ring" onClick={() => openTask(dependency.id)}>{dependency.title}</button>
          <span className="text-xs text-fg-muted">{dependency.completed ? tr("Complete") : tr("Blocking")}</span>
          <IconButton label={`Remove dependency on ${dependency.title}`} size="xs" onClick={() => removeDependency(task.id, dependency.id)}><X /></IconButton>
        </li>
      ))}</ul> : <p className="text-sm text-fg-muted">{tr("This task is not waiting on another task.")}</p>}
      <Dialog open={adding} onClose={() => setAdding(false)} title={tr("Add dependency")} description={tr("Choose a task that needs to finish first.")} size="sm">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tr("Search tasks…")} aria-label={tr("Search dependencies")} />
        <div className="mt-3 flex max-h-72 flex-col overflow-y-auto">
          {candidates.length ? candidates.map((candidate) => <button key={candidate.id} className="rounded-md px-2 py-2 text-left hover:bg-surface-hover focus-ring" onClick={() => { const action = addDependency(task.id, candidate.id); if (!action.error) setAdding(false); }}>{candidate.title}</button>) : <p className="py-6 text-center text-sm text-fg-muted">{tr("No matching tasks.")}</p>}
        </div>
      </Dialog>
    </PanelSection>
  );
}
