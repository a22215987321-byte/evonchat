"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import type { ID, Task } from "@worker/types";

import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { DatePicker } from "@worker/components/ui/date-picker";
import { ApprovalBadge } from "@worker/components/task/task-primitives";
import { AssigneePicker, PriorityPicker, ProjectPicker, SectionPicker, StatusPicker, TaskTypePicker } from "@worker/components/task/task-pickers";
import { FieldRow, automationSummary } from "@worker/features/task-panel/panel-primitives";

/** Ghost pickers carry 8px of horizontal padding; pull them back so text lines up with the label column. */
const GHOST = "-ml-2 max-w-full";

/** Label + inline picker rows for every core task field. */
export function FieldsGrid({ task }: { task: Task }) {
  const dates = useDateFormat();
  const tr = useT();
  const data = useWorkspaceData();
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const moveTaskToSection = useWorkspaceStore((s) => s.moveTaskToSection);
  const moveTaskToProject = useWorkspaceStore((s) => s.moveTaskToProject);
  const creator = task.createdBy ? data.users[task.createdBy] : undefined;

  const changeProject = (projectId: ID | null) => {
    if (projectId === task.projectId) return;
    const { executions, error } = moveTaskToProject(task.id, projectId);
    if (error) return;
    if (!projectId) {
      toast.success("Removed from project");
      return;
    }
    toast.success(`Moved to ${data.projects[projectId]?.name ?? "project"}`, automationSummary(executions));
  };

  const changeSection = (sectionId: ID) => {
    if (sectionId === task.sectionId) return;
    const { executions, error } = moveTaskToSection(task.id, sectionId);
    if (error) return;
    toast.success(`Moved to ${data.sections[sectionId]?.name ?? "section"}`, automationSummary(executions));
  };

  return (
    <div className="flex flex-col gap-0.5 px-5 pb-4">
      <FieldRow label={tr("Assignee")}>
        <AssigneePicker value={task.assigneeId} onChange={(assigneeId) => updateTask(task.id, { assigneeId })} variant="ghost" size="sm" className={GHOST} />
      </FieldRow>
      <FieldRow label={tr("Due date")}>
        <DatePicker
          value={task.dueDate}
          onChange={(dueDate) => updateTask(task.id, { dueDate })}
          variant="ghost"
          size="sm"
          overdue={!task.completed}
          rangeStart={task.startDate}
          label={tr("Due date")}
          placeholder={tr("No due date")}
          className={GHOST}
        />
      </FieldRow>
      <FieldRow label={tr("Start date")}>
        <DatePicker
          value={task.startDate}
          onChange={(startDate) => updateTask(task.id, { startDate })}
          variant="ghost"
          size="sm"
          label={tr("Start date")}
          placeholder={tr("No start date")}
          className={GHOST}
        />
      </FieldRow>
      <FieldRow label={tr("Priority")}>
        <PriorityPicker value={task.priority} onChange={(priority) => updateTask(task.id, { priority })} variant="ghost" size="sm" className={GHOST} />
      </FieldRow>
      <FieldRow label={tr("Status")}>
        <StatusPicker value={task.status} onChange={(status) => updateTask(task.id, { status })} variant="ghost" size="sm" className={GHOST} />
        {task.type === "approval" && task.approvalStatus ? <ApprovalBadge status={task.approvalStatus} size="xs" className="ml-2 shrink-0" /> : null}
      </FieldRow>
      <FieldRow label={tr("Project")}>
        <ProjectPicker value={task.projectId} onChange={changeProject} variant="ghost" size="sm" className={GHOST} />
      </FieldRow>
      <FieldRow label={tr("Section")}>
        {task.projectId ? (
          <SectionPicker projectId={task.projectId} value={task.sectionId} onChange={changeSection} variant="ghost" size="sm" className={GHOST} />
        ) : (
          <span className="text-sm text-fg-faint">{tr("Pick a project first")}</span>
        )}
      </FieldRow>
      <FieldRow label={tr("Type")}>
        <TaskTypePicker value={task.type} onChange={(type) => updateTask(task.id, { type })} variant="ghost" size="sm" className={GHOST} />
      </FieldRow>
      <FieldRow label={tr("Created")}>
        <span className="truncate text-sm text-fg-muted" title={task.createdAt}>
          {creator?.name ?? "System"} · {dates.formatDateTime(task.createdAt)}
        </span>
      </FieldRow>
    </div>
  );
}
