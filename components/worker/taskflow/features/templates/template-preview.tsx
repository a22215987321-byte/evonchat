"use client";

import { useT } from "@worker/lib/i18n";

import type { ProjectTemplate, TemplateTask } from "@worker/types";
import { Button } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { PriorityBadge, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { TemplateIcon } from "@worker/features/templates/template-icon";

/** "Day +3" style hint for a starter task's due offset. */
export function formatDayOffset(offset: number | null): string | null {
  if (offset === null || Number.isNaN(offset)) return null;
  return offset >= 0 ? `Day +${offset}` : `Day ${offset}`;
}

function plural(n: number, word: string) {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}

/** Read-only walkthrough of a template's sections and starter tasks. */
export function TemplatePreviewDialog({ template, onClose, onUse }: { template: ProjectTemplate; onClose: () => void; onUse: () => void }) {
  const tr = useT();
  const groups = template.sections.map((name, index) => ({
    name,
    tasks: template.tasks.filter((task) => task.sectionIndex === index),
  }));
  const orphans = template.tasks.filter((task) => task.sectionIndex < 0 || task.sectionIndex >= template.sections.length);

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={
        <span className="inline-flex items-center gap-2">
          <TemplateIcon icon={template.icon} color={template.color} size="sm" />
          {template.name}
        </span>
      }
      description={template.description || undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Close")}</Button>
          <Button variant="primary" onClick={onUse}>
            {tr("Use template")}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs text-fg-muted">
          {plural(template.sections.length, "section")} · {plural(template.tasks.length, "starter task")} {tr("· due dates are relative to the project start date.")}</p>
        {groups.length ? (
          groups.map((group, index) => <SectionGroup key={`${group.name}-${index}`} name={group.name} tasks={group.tasks} />)
        ) : (
          <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-sm text-fg-muted">{tr("This template has no sections.")}</p>
        )}
        {orphans.length ? <SectionGroup name="Unsectioned" tasks={orphans} /> : null}
      </div>
    </Dialog>
  );
}

function SectionGroup({ name, tasks }: { name: string; tasks: TemplateTask[] }) {
  const tr = useT();
  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted px-3 py-1.5">
        <span className="truncate text-sm font-semibold text-fg">{name}</span>
        <span className="shrink-0 text-xs tabular-nums text-fg-muted">{plural(tasks.length, "task")}</span>
      </div>
      {tasks.length ? (
        <ul>
          {tasks.map((task, index) => (
            <TemplateTaskRow key={`${task.title}-${index}`} task={task} />
          ))}
        </ul>
      ) : (
        <p className="px-3 py-2 text-xs text-fg-faint">{tr("No starter tasks")}</p>
      )}
    </div>
  );
}

function TemplateTaskRow({ task }: { task: TemplateTask }) {
  const tr = useT();
  const hint = formatDayOffset(task.dueOffsetDays);
  return (
    <li className="flex h-8 items-center gap-2 border-b border-line px-3 last:border-b-0">
      <TaskTypeIcon type={task.type} />
      <span className="min-w-0 flex-1 truncate text-base text-fg">{task.title}</span>
      <PriorityBadge priority={task.priority} size="xs" />
      <span className="w-14 shrink-0 text-right text-xs tabular-nums text-fg-muted" title={hint ? "Days after the project start date" : tr("No due date")}>
        {hint ?? "—"}
      </span>
    </li>
  );
}
