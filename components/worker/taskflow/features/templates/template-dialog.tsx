"use client";

import { useT } from "@worker/lib/i18n";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, X } from "lucide-react";
import type { TaskPriority, TaskType, TemplateTask } from "@worker/types";
import { PALETTE } from "@worker/lib/constants";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { FormField, Input, Textarea } from "@worker/components/ui/input";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { PriorityPicker, TaskTypePicker } from "@worker/components/task/task-pickers";
import { cn } from "@worker/lib/utils";
import { TEMPLATE_ICON_NAMES, TemplateIcon, type TemplateIconName } from "@worker/features/templates/template-icon";

interface SectionDraft {
  id: number;
  name: string;
}

interface TaskDraft {
  id: number;
  title: string;
  /** References `SectionDraft.id` so reordering sections never breaks tasks. */
  sectionId: number;
  type: TaskType;
  priority: TaskPriority;
  /** Kept as text while editing; parsed on submit. */
  dueOffsetDays: string;
}

interface Errors {
  name?: string;
  sections?: string;
}

const DEFAULT_SECTIONS = ["To do", "In progress", "Done"];

/**
 * "New template" form. Mount it only while open so every open starts with a
 * fresh draft (no state resets in effects).
 */
export function TemplateDialog({ onClose }: { onClose: () => void }) {
  const tr = useT();
  const createTemplate = useWorkspaceStore((s) => s.createTemplate);
  const idRef = useRef(DEFAULT_SECTIONS.length);
  const nextId = () => {
    idRef.current += 1;
    return idRef.current;
  };

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState<TemplateIconName>("Blocks");
  const [color, setColor] = useState<string>(PALETTE[0]);
  const [sections, setSections] = useState<SectionDraft[]>(() => DEFAULT_SECTIONS.map((sectionName, index) => ({ id: index + 1, name: sectionName })));
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const [errors, setErrors] = useState<Errors>({});

  // --- sections -----------------------------------------------------------
  const updateSection = (id: number, sectionName: string) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, name: sectionName } : s)));
    if (errors.sections) setErrors((prev) => ({ ...prev, sections: undefined }));
  };
  const moveSection = (index: number, delta: number) =>
    setSections((prev) => {
      const to = index + delta;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(to, 0, item);
      return next;
    });
  const removeSection = (id: number) => {
    if (sections.length <= 1) return;
    const remaining = sections.filter((s) => s.id !== id);
    const fallback = remaining[0].id;
    setSections(remaining);
    setTasks((prev) => prev.map((t) => (t.sectionId === id ? { ...t, sectionId: fallback } : t)));
  };
  const addSection = () => setSections((prev) => [...prev, { id: nextId(), name: "" }]);

  // --- starter tasks --------------------------------------------------------
  const addTask = () => {
    const first = sections[0];
    if (!first) return;
    setTasks((prev) => [...prev, { id: nextId(), title: "", sectionId: first.id, type: "task", priority: "medium", dueOffsetDays: "" }]);
  };
  const updateTask = (id: number, patch: Partial<TaskDraft>) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const removeTask = (id: number) => setTasks((prev) => prev.filter((t) => t.id !== id));

  const sectionOptions: DropdownOption<string>[] = sections.map((s, index) => ({
    value: String(s.id),
    label: s.name.trim() || `Section ${index + 1}`,
  }));

  // --- submit ---------------------------------------------------------------
  const submit = () => {
    const nextErrors: Errors = {};
    if (!name.trim()) nextErrors.name = "Give the template a name.";
    const cleanSections = sections.filter((s) => s.name.trim());
    if (!cleanSections.length) nextErrors.sections = "Add at least one section.";
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.sections) return;

    const starterTasks: TemplateTask[] = tasks
      .filter((t) => t.title.trim())
      .map((t) => {
        const index = cleanSections.findIndex((s) => s.id === t.sectionId);
        const raw = t.dueOffsetDays.trim();
        const parsed = raw === "" ? null : Number(raw);
        return {
          title: t.title.trim(),
          sectionIndex: index >= 0 ? index : 0,
          type: t.type,
          priority: t.priority,
          dueOffsetDays: parsed === null || Number.isNaN(parsed) ? null : Math.round(parsed),
        };
      });

    const action = createTemplate({
      name: name.trim(),
      description: description.trim(),
      icon,
      color,
      sections: cleanSections.map((s) => s.name.trim()),
      tasks: starterTasks,
    });
    if (!action.result) return;
    toast.success("Template created", `"${name.trim()}" is ready in the gallery.`);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr("New template")}
      description={tr("Reusable sections and starter tasks for new projects.")}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={submit}>
            {tr("Create template")}</Button>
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
          <FormField label={tr("Template name")} required error={errors.name}>
            <Input
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder={tr("e.g. Product launch")}
              invalid={Boolean(errors.name)}
              data-autofocus
            />
          </FormField>
          <FormField label={tr("Icon")}>
            <div className="flex min-h-8 flex-wrap items-center gap-1">
              {TEMPLATE_ICON_NAMES.map((iconName) => (
                <button
                  key={iconName}
                  type="button"
                  aria-label={`${iconName} icon`}
                  aria-pressed={iconName === icon}
                  onClick={() => setIcon(iconName)}
                  className={cn(
                    "rounded-md border p-0.5 transition-colors focus-ring",
                    iconName === icon ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-hover",
                  )}
                >
                  <TemplateIcon icon={iconName} color={color} size="sm" />
                </button>
              ))}
            </div>
          </FormField>
        </div>

        <FormField label={tr("Description")}>
          <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder={tr("When should someone use this template?")} minRows={2} />
        </FormField>

        <FormField label={tr("Color")}>
          <div className="flex flex-wrap gap-1.5">
            {PALETTE.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                aria-pressed={swatch === color}
                onClick={() => setColor(swatch)}
                className={cn("flex size-6 items-center justify-center rounded-md text-white focus-ring", swatch === color && "ring-2 ring-primary ring-offset-2")}
                style={{ backgroundColor: swatch }}
              >
                {swatch === color ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </button>
            ))}
          </div>
        </FormField>

        <FormField label={tr("Sections")} required error={errors.sections} hint={errors.sections ? undefined : "Tasks land in these sections, in this order."}>
          <div className="flex flex-col gap-1.5">
            {sections.map((section, index) => (
              <div key={section.id} className="flex items-center gap-1.5">
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-fg-faint">{index + 1}.</span>
                <div className="min-w-0 flex-1">
                  <Input
                    size="sm"
                    value={section.name}
                    onChange={(event) => updateSection(section.id, event.target.value)}
                    placeholder={tr("Section name")}
                    aria-label={`Section ${index + 1} name`}
                  />
                </div>
                <IconButton type="button" label={tr("Move section up")} size="xs" disabled={index === 0} onClick={() => moveSection(index, -1)}>
                  <ArrowUp />
                </IconButton>
                <IconButton type="button" label={tr("Move section down")} size="xs" disabled={index === sections.length - 1} onClick={() => moveSection(index, 1)}>
                  <ArrowDown />
                </IconButton>
                <IconButton type="button" label={tr("Remove section")} size="xs" disabled={sections.length <= 1} onClick={() => removeSection(section.id)}>
                  <X />
                </IconButton>
              </div>
            ))}
            <div>
              <Button type="button" variant="ghost" size="sm" icon={<Plus />} onClick={addSection}>
                {tr("Add section")}</Button>
            </div>
          </div>
        </FormField>

        <FormField label={tr("Starter tasks")} hint={tr("Optional. Due offsets are days after the project start date.")}>
          <div className="flex flex-col gap-1.5">
            {tasks.length ? (
              tasks.map((task) => (
                <div key={task.id} className="flex flex-wrap items-center gap-1.5 rounded-md border border-line p-1.5">
                  <div className="min-w-40 flex-1">
                    <Input
                      size="sm"
                      value={task.title}
                      onChange={(event) => updateTask(task.id, { title: event.target.value })}
                      placeholder={tr("Task title")}
                      aria-label={tr("Task title")}
                    />
                  </div>
                  <DropdownSelect
                    value={String(task.sectionId)}
                    options={sectionOptions}
                    onChange={(value) => updateTask(task.id, { sectionId: Number(value) })}
                    size="sm"
                    label={tr("Section")}
                    className="max-w-36"
                  />
                  <TaskTypePicker value={task.type} onChange={(type) => updateTask(task.id, { type })} size="sm" />
                  <PriorityPicker value={task.priority} onChange={(priority) => updateTask(task.id, { priority })} size="sm" />
                  <div className="w-24">
                    <Input
                      size="sm"
                      type="number"
                      inputMode="numeric"
                      value={task.dueOffsetDays}
                      onChange={(event) => updateTask(task.id, { dueOffsetDays: event.target.value })}
                      placeholder={tr("Due +days")}
                      aria-label={tr("Due offset in days")}
                    />
                  </div>
                  <IconButton type="button" label={tr("Remove task")} size="xs" onClick={() => removeTask(task.id)}>
                    <X />
                  </IconButton>
                </div>
              ))
            ) : (
              <p className="rounded-md border border-dashed border-line px-3 py-3 text-center text-xs text-fg-muted">
                {tr("No starter tasks. Projects created from this template start empty.")}</p>
            )}
            <div>
              <Button type="button" variant="ghost" size="sm" icon={<Plus />} onClick={addTask} disabled={!sections.length}>
                {tr("Add starter task")}</Button>
            </div>
          </div>
        </FormField>
      </form>
    </Dialog>
  );
}
