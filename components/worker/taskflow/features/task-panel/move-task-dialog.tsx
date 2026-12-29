"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState } from "react";
import type { ID, Task } from "@worker/types";
import { selectProjects, selectSectionsForProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { FormField } from "@worker/components/ui/input";
import { ProjectPicker, SectionPicker } from "@worker/components/task/task-pickers";
import { automationSummary } from "@worker/features/task-panel/panel-primitives";

/** "Move to project…" — pick a project and one of its sections. Mounts fresh each time it opens. */
export function MoveTaskDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const tr = useT();
  const data = useWorkspaceData();
  const moveTaskToSection = useWorkspaceStore((s) => s.moveTaskToSection);
  const moveTaskToProject = useWorkspaceStore((s) => s.moveTaskToProject);
  const projects = useMemo(() => selectProjects(data), [data]);

  const [projectId, setProjectId] = useState<ID | null>(task.projectId ?? projects[0]?.id ?? null);
  const [sectionChoice, setSectionChoice] = useState<ID | null>(task.sectionId);
  const sections = useMemo(() => (projectId ? selectSectionsForProject(data, projectId) : []), [data, projectId]);
  // Fall back to the first section whenever the chosen one is not in the project.
  const sectionId = sections.some((s) => s.id === sectionChoice) ? sectionChoice : (sections[0]?.id ?? null);
  const project = projectId ? data.projects[projectId] : undefined;
  const unchanged = projectId === task.projectId && sectionId === task.sectionId;

  const move = () => {
    if (!project) return;
    const { executions, error } = sectionId ? moveTaskToSection(task.id, sectionId) : moveTaskToProject(task.id, project.id);
    if (error) return;
    const section = sectionId ? data.sections[sectionId] : undefined;
    toast.success(`Moved to ${project.name}`, [section?.name, automationSummary(executions)].filter(Boolean).join(" · ") || undefined);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr("Move to project")}
      description={task.title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={move} disabled={!project || unchanged}>
            {tr("Move")}</Button>
        </>
      }
    >
      {projects.length === 0 ? (
        <p className="text-sm text-fg-muted">{tr("There are no projects yet. Create one first.")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <FormField label={tr("Project")}>
            <ProjectPicker
              value={projectId}
              onChange={(next) => {
                setProjectId(next);
                setSectionChoice(null);
              }}
              allowNone={false}
              fullWidth
            />
          </FormField>
          <FormField
            label={tr("Section")}
            hint={projectId && sections.length === 0 ? tr("This project has no sections yet.") : unchanged ? tr("The task is already in this section.") : undefined}
          >
            <SectionPicker projectId={projectId} value={sectionId} onChange={setSectionChoice} fullWidth />
          </FormField>
        </div>
      )}
    </Dialog>
  );
}
