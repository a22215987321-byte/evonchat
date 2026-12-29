"use client";

import { useT } from "@worker/lib/i18n";

import { useState } from "react";
import { Check } from "lucide-react";
import type { ISODate, Project, ProjectStatus } from "@worker/types";
import { PROJECT_STATUSES } from "@worker/types";
import { PALETTE, PROJECT_STATUS_META } from "@worker/lib/constants";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { DatePicker } from "@worker/components/ui/date-picker";
import { FormField, Input, Textarea } from "@worker/components/ui/input";
import { DropdownSelect } from "@worker/components/ui/menu";
import { cn } from "@worker/lib/utils";

/**
 * Small dialogs opened from the project ⋯ menu. Both mount fresh every time
 * they open (the menu renders them conditionally), so the draft state is
 * seeded from the project once and never needs syncing.
 */

export function RenameProjectDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const tr = useT();
  const updateProject = useWorkspaceStore((s) => s.updateProject);
  const [name, setName] = useState(project.name);
  const trimmed = name.trim();
  const canSave = trimmed.length > 0 && trimmed !== project.name;

  const submit = () => {
    if (!canSave) return;
    const action = updateProject(project.id, { name: trimmed });
    if (action.error) return;
    toast.success("Project renamed", `“${project.name}” is now “${trimmed}”`);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr("Rename project")}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={submit} disabled={!canSave}>
            {tr("Rename")}</Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FormField label={tr("Project name")} htmlFor="rename-project-name" hint={trimmed.length === 0 ? "A name is required." : undefined}>
          <div className="flex items-center gap-2">
            <span aria-hidden className="size-4 shrink-0 rounded-sm" style={{ backgroundColor: project.color }} />
            <Input
              id="rename-project-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              placeholder={tr("Project name")}
              invalid={trimmed.length === 0}
              data-autofocus
            />
          </div>
        </FormField>
      </form>
    </Dialog>
  );
}

const STATUS_OPTIONS = PROJECT_STATUSES.map((status) => ({
  value: status,
  label: PROJECT_STATUS_META[status].label,
  icon: <span aria-hidden className={cn("size-2 rounded-full", PROJECT_STATUS_META[status].dot)} />,
}));

export function EditProjectDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const tr = useT();
  const updateProject = useWorkspaceStore((s) => s.updateProject);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [startDate, setStartDate] = useState<ISODate | null>(project.startDate);
  const [dueDate, setDueDate] = useState<ISODate | null>(project.dueDate);
  const [color, setColor] = useState(project.color);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    name.trim() !== project.name ||
    description !== project.description ||
    status !== project.status ||
    startDate !== project.startDate ||
    dueDate !== project.dueDate ||
    color !== project.color;

  const submit = () => {
    if (!name.trim()) {
      setError("Give the project a name.");
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError("The due date must be on or after the start date.");
      return;
    }
    if (dirty) {
      const action = updateProject(project.id, { name: name.trim(), description, status, startDate, dueDate, color });
      if (action.error) { setError(action.error); return; }
      toast.success("Project updated", name.trim());
    }
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr("Edit project details")}
      description={project.name}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={submit} disabled={!dirty}>
            {tr("Save changes")}</Button>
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
        <FormField label={tr("Project name")} htmlFor="edit-project-name" required error={error}>
          <div className="flex items-center gap-2">
            <span aria-hidden className="size-4 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
            <Input
              id="edit-project-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
              placeholder={tr("Project name")}
              invalid={Boolean(error) && !name.trim()}
              data-autofocus
            />
          </div>
        </FormField>
        <FormField label={tr("Description")} htmlFor="edit-project-description">
          <Textarea
            id="edit-project-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={tr("What is this project about?")}
            minRows={3}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label={tr("Status")}>
            <DropdownSelect<ProjectStatus> value={status} options={STATUS_OPTIONS} onChange={setStatus} label={tr("Project status")} fullWidth />
          </FormField>
          <FormField label={tr("Start date")}>
            <DatePicker
              value={startDate}
              onChange={(next) => {
                setStartDate(next);
                if (error) setError(null);
              }}
              placeholder={tr("No start date")}
              label={tr("Start date")}
              quickOptions={false}
              className="w-full"
            />
          </FormField>
          <FormField label={tr("Due date")}>
            <DatePicker
              value={dueDate}
              onChange={(next) => {
                setDueDate(next);
                if (error) setError(null);
              }}
              placeholder={tr("No due date")}
              label={tr("Due date")}
              quickOptions={false}
              rangeStart={startDate}
              className="w-full"
            />
          </FormField>
        </div>
        <FormField label={tr("Color")}>
          <div className="flex flex-wrap gap-1.5">
            {PALETTE.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                aria-pressed={swatch === color}
                onClick={() => setColor(swatch)}
                className={cn(
                  "flex size-6 items-center justify-center rounded-md text-white transition-shadow focus-ring hover:opacity-90",
                  swatch === color && "ring-2 ring-primary ring-offset-2",
                )}
                style={{ backgroundColor: swatch }}
              >
                {swatch === color ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </button>
            ))}
          </div>
        </FormField>
      </form>
    </Dialog>
  );
}
