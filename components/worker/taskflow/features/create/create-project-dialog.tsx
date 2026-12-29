"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState } from "react";
import { useRouter } from "@worker/navigation";
import { Check } from "lucide-react";
import type { ID, ISODate, ProjectInput } from "@worker/types";
import { PALETTE, pickColor } from "@worker/lib/constants";
import { selectTemplates } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Checkbox } from "@worker/components/ui/checkbox";
import { Dialog } from "@worker/components/ui/dialog";
import { DatePicker } from "@worker/components/ui/date-picker";
import { FormField, Input, Textarea } from "@worker/components/ui/input";
import { cn } from "@worker/lib/utils";

const BLANK = "__blank__";

/**
 * Global "Create project" dialog. Lets the user start blank (default
 * To Do / In Progress / Done sections) or from a template. The form mounts
 * fresh each time the dialog opens.
 */
export function CreateProjectDialog() {
  const modal = useUIStore((s) => s.createModal);
  if (modal?.kind !== "project") return null;
  return <CreateProjectForm defaults={modal.defaults ?? {}} />;
}

function CreateProjectForm({ defaults }: { defaults: Partial<ProjectInput> }) {
  const tr = useT();
  const close = useUIStore((s) => s.closeCreateModal);
  const createProject = useWorkspaceStore((s) => s.createProject);
  const data = useWorkspaceData();
  const router = useRouter();
  const templates = useMemo(() => selectTemplates(data), [data]);

  const [name, setName] = useState(defaults.name ?? "");
  const [description, setDescription] = useState(defaults.description ?? "");
  const [startDate, setStartDate] = useState<ISODate | null>(defaults.startDate ?? null);
  const [dueDate, setDueDate] = useState<ISODate | null>(defaults.dueDate ?? null);
  const [templateId, setTemplateId] = useState<string>(defaults.templateId ?? BLANK);
  const [includeTasks, setIncludeTasks] = useState(defaults.includeTemplateTasks ?? true);
  const [color, setColor] = useState<string>(() => defaults.color ?? pickColor(defaults.name ?? String(Math.random())));
  const [error, setError] = useState<string | null>(null);

  const selectedTemplate = templateId === BLANK ? null : data.templates[templateId];

  const submit = () => {
    if (!name.trim()) {
      setError("Give the project a name.");
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError("The due date must be after the start date.");
      return;
    }
    const { result: project, error: saveError } = createProject({
      name,
      description,
      startDate,
      dueDate,
      color,
      templateId: selectedTemplate ? (selectedTemplate.id as ID) : null,
      includeTemplateTasks: includeTasks,
    });
    if (!project) { setError(saveError ?? tr("Couldn't save project. Your draft is still here.")); return; }
    close();
    toast.success("Project created", selectedTemplate ? `Using the ${selectedTemplate.name} template` : undefined);
    router.push(`/projects/${project.id}/list`);
  };

  return (
    <Dialog
      open
      onClose={close}
      title={tr("New project")}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={submit}>
            {tr("Create project")}</Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FormField label={tr("Project name")} required error={error}>
          <div className="flex items-center gap-2">
            <span aria-hidden className="size-4 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={tr("e.g. Website redesign")}
              data-autofocus
              invalid={Boolean(error)}
            />
          </div>
        </FormField>
        <FormField label={tr("Description")}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tr("What is this project about?")} minRows={2} />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={tr("Start date")}>
            <DatePicker value={startDate} onChange={setStartDate} placeholder={tr("Start date")} label={tr("Start date")} quickOptions={false} />
          </FormField>
          <FormField label={tr("Due date")}>
            <DatePicker value={dueDate} onChange={setDueDate} placeholder={tr("Due date")} label={tr("Due date")} quickOptions={false} rangeStart={startDate} />
          </FormField>
        </div>
        <FormField label={tr("Color")}>
          <div className="flex flex-wrap gap-1.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={c === color}
                onClick={() => setColor(c)}
                className={cn("flex size-6 items-center justify-center rounded-md text-white focus-ring", c === color && "ring-2 ring-offset-2 ring-primary")}
                style={{ backgroundColor: c }}
              >
                {c === color ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label={tr("Template")}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <TemplateOption
              selected={templateId === BLANK}
              onSelect={() => setTemplateId(BLANK)}
              title={tr("Blank project")}
              description={tr("To Do · In Progress · Done")}
              color="#9ca3af"
            />
            {templates.map((template) => (
              <TemplateOption
                key={template.id}
                selected={templateId === template.id}
                onSelect={() => {
                  setTemplateId(template.id);
                  setColor(template.color);
                }}
                title={template.name}
                description={template.sections.join(" · ")}
                color={template.color}
              />
            ))}
          </div>
          {selectedTemplate && selectedTemplate.tasks.length ? (
            <Checkbox
              className="mt-2"
              checked={includeTasks}
              onChange={(e) => setIncludeTasks(e.target.checked)}
              label={`Include ${selectedTemplate.tasks.length} starter tasks from the template`}
            />
          ) : null}
        </FormField>
      </form>
    </Dialog>
  );
}

function TemplateOption({ selected, onSelect, title, description, color }: { selected: boolean; onSelect: () => void; title: string; description: string; color: string }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3 py-2 text-left transition-colors focus-ring",
        selected ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-hover",
      )}
    >
      <span aria-hidden className="mt-1 size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
      <span className="min-w-0">
        <span className="block text-base font-medium text-fg">{title}</span>
        <span className="block truncate text-xs text-fg-muted">{description}</span>
      </span>
    </button>
  );
}
