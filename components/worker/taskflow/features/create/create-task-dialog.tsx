"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState } from "react";
import { useRouter } from "@worker/navigation";
import type { ID, ISODate, TaskInput, TaskPriority, TaskStatus, TaskType } from "@worker/types";
import { TASK_TYPE_META } from "@worker/lib/constants";
import { selectSectionsForProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { FormField, Input, Textarea } from "@worker/components/ui/input";
import { DatePicker } from "@worker/components/ui/date-picker";
import { AssigneePicker, PriorityPicker, ProjectPicker, SectionPicker, StatusPicker, TaskTypePicker } from "@worker/components/task/task-pickers";

/**
 * Global "Create task" dialog opened from the top bar (or `C`). Also used
 * for approvals and milestones via the type picker. Defaults can be passed
 * through `useUIStore().openCreateTask({...})`. The form mounts fresh each
 * time the dialog opens, so no state reset is needed.
 */
export function CreateTaskDialog() {
  const modal = useUIStore((s) => s.createModal);
  if (modal?.kind !== "task") return null;
  return <CreateTaskForm defaults={modal.defaults ?? {}} />;
}

function CreateTaskForm({ defaults }: { defaults: Partial<TaskInput> }) {
  const tr = useT();
  const close = useUIStore((s) => s.closeCreateModal);
  const openTask = useUIStore((s) => s.openTask);
  const createTask = useWorkspaceStore((s) => s.createTask);
  const data = useWorkspaceData();
  const router = useRouter();

  const [title, setTitle] = useState(defaults.title ?? "");
  const [description, setDescription] = useState(defaults.description ?? "");
  const [type, setType] = useState<TaskType>(defaults.type ?? "task");
  const [projectId, setProjectId] = useState<ID | null>(defaults.projectId ?? null);
  const [sectionChoice, setSectionChoice] = useState<ID | null>(defaults.sectionId ?? null);
  const [assigneeId, setAssigneeId] = useState<ID | null>(defaults.assigneeId === undefined ? data.currentUserId : defaults.assigneeId);
  const [approverId, setApproverId] = useState<ID | null>(defaults.approverId ?? null);
  const [priority, setPriority] = useState<TaskPriority>(defaults.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(defaults.status ?? "not_started");
  const [startDate, setStartDate] = useState<ISODate | null>(defaults.startDate ?? null);
  const [dueDate, setDueDate] = useState<ISODate | null>(defaults.dueDate ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sections = useMemo(() => (projectId ? selectSectionsForProject(data, projectId) : []), [data, projectId]);
  // Fall back to the first section whenever the chosen one is not in the project.
  const sectionId = sections.some((s) => s.id === sectionChoice) ? sectionChoice : (sections[0]?.id ?? null);

  const typeLabel = TASK_TYPE_META[type].label;

  const submit = (openAfter: boolean) => {
    if (!title.trim()) {
      setError("Give the task a name.");
      return;
    }
    setSubmitting(true);
    const { result: task, executions, error: saveError } = createTask({
      title,
      description,
      type,
      projectId,
      sectionId,
      assigneeId,
      approverId: type === "approval" ? (approverId ?? data.currentUserId) : null,
      priority,
      status,
      startDate,
      dueDate,
    });
    if (!task) { setSubmitting(false); setError(saveError ?? tr("Couldn't save task. Your draft is still here.")); return; }
    close();
    toast.success(tr("{type} created", { type: tr(typeLabel) }), executions.length ? tr("{count} automations ran", { count: executions.length }) : undefined);
    if (openAfter) {
      if (task.projectId) router.push(`/projects/${task.projectId}/list`);
      openTask(task.id);
    }
  };

  return (
    <Dialog
      open
      onClose={close}
      title={tr("New {type}", { type: tr(typeLabel).toLowerCase() })}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={close} disabled={submitting}>
            {tr("Cancel")}</Button>
          <Button variant="secondary" onClick={() => submit(true)} loading={submitting}>
            {tr("Create & open")}</Button>
          <Button variant="primary" onClick={() => submit(false)} loading={submitting}>
            {tr("Create {type}", { type: tr(typeLabel).toLowerCase() })}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit(false);
        }}
      >
        <div className="flex items-center gap-2">
          <TaskTypePicker value={type} onChange={setType} size="sm" />
          <span className="text-xs text-fg-muted">{tr(TASK_TYPE_META[type].hint ?? "")}</span>
        </div>
        <FormField error={error ? tr(error) : undefined}>
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder={tr(type === "milestone" ? "Milestone name, e.g. Beta completed" : type === "approval" ? "What needs approval?" : "Task name")}
            className="h-9 text-md font-medium"
            data-autofocus
            invalid={Boolean(error)}
            aria-label={tr("Task name")}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={tr("Project")}>
            <ProjectPicker
              value={projectId}
              onChange={(next) => {
                setProjectId(next);
                setSectionChoice(null);
              }}
              fullWidth
            />
          </FormField>
          <FormField label={tr("Section")}>
            <SectionPicker projectId={projectId} value={sectionId} onChange={setSectionChoice} fullWidth />
          </FormField>
          <FormField label={tr("Assignee")}>
            <AssigneePicker value={assigneeId} onChange={setAssigneeId} fullWidth />
          </FormField>
          {type === "approval" ? (
            <FormField label={tr("Approver")} hint={tr("Defaults to you.")}>
              <AssigneePicker value={approverId} onChange={setApproverId} placeholder={tr("Select approver")} fullWidth />
            </FormField>
          ) : (
            <FormField label={tr("Status")}>
              <StatusPicker value={status} onChange={setStatus} fullWidth />
            </FormField>
          )}
          <FormField label={tr("Priority")}>
            <PriorityPicker value={priority} onChange={setPriority} fullWidth />
          </FormField>
          <FormField label={tr("Dates")}>
            <div className="worker-date-range flex items-center gap-1.5">
              <DatePicker value={startDate} onChange={setStartDate} placeholder={tr("Start")} label={tr("Start date")} />
              <span className="text-fg-faint">→</span>
              <DatePicker value={dueDate} onChange={setDueDate} placeholder={tr("Due")} label={tr("Due date")} rangeStart={startDate} />
            </div>
          </FormField>
        </div>
        <FormField label={tr("Description")}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tr("Add more detail…")} minRows={3} />
        </FormField>
      </form>
    </Dialog>
  );
}
