"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type KeyboardEvent } from "react";
import type { CustomField, CustomFieldValue, Task } from "@worker/types";
import { selectCustomFieldsForProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { Checkbox } from "@worker/components/ui/checkbox";
import { DropdownSelect } from "@worker/components/ui/menu";
import { FieldRow, PanelSection, SectionHeading } from "@worker/features/task-panel/panel-primitives";
import { cn } from "@worker/lib/utils";

/**
 * Project custom fields. Rendered only when the task's project has fields
 * enabled; every control writes through `setCustomFieldValue`.
 */
export function CustomFields({ task }: { task: Task }) {
  const tr = useT();
  const data = useWorkspaceData();
  const fields = useMemo(() => selectCustomFieldsForProject(data, task.projectId), [data, task.projectId]);
  const setCustomFieldValue = useWorkspaceStore((s) => s.setCustomFieldValue);

  if (!fields.length) return null;

  return (
    <PanelSection>
      <SectionHeading count={fields.length}>{tr("Fields")}</SectionHeading>
      <div className="flex flex-col gap-0.5">
        {fields.map((field) => (
          <FieldRow key={field.id} label={<span title={field.description || undefined}>{field.name}</span>}>
            <CustomFieldControl
              field={field}
              value={task.customFieldValues[field.id] ?? null}
              onChange={(value) => setCustomFieldValue(task.id, field.id, value)}
            />
          </FieldRow>
        ))}
      </div>
    </PanelSection>
  );
}

function CustomFieldControl({ field, value, onChange }: { field: CustomField; value: CustomFieldValue; onChange: (value: CustomFieldValue) => void }) {
  const tr = useT();
  switch (field.type) {
    case "text":
      return <CommitInput key={String(value ?? "")} initial={typeof value === "string" ? value : ""} onCommit={(next) => onChange(next.trim() ? next.trim() : null)} placeholder={tr("Add text…")} label={field.name} />;
    case "number":
      return (
        <CommitInput
          key={String(value ?? "")}
          initial={typeof value === "number" ? String(value) : ""}
          onCommit={(next) => {
            const trimmed = next.trim();
            if (!trimmed) {
              onChange(null);
              return;
            }
            const parsed = Number(trimmed);
            if (Number.isFinite(parsed)) onChange(parsed);
          }}
          placeholder="0"
          label={field.name}
          numeric
        />
      );
    case "dropdown":
      return (
        <DropdownSelect<string>
          value={typeof value === "string" && field.options.includes(value) ? value : null}
          options={field.options.map((option) => ({ value: option, label: option }))}
          onChange={(next) => onChange(next)}
          placeholder={tr("Select…")}
          size="sm"
          variant="ghost"
          label={field.name}
          clearable
          onClear={() => onChange(null)}
          className="-ml-2 max-w-full"
        />
      );
    case "checkbox":
      return <Checkbox size="md" checked={value === true} onChange={(event) => onChange(event.target.checked)} aria-label={field.name} label={value === true ? tr("Yes") : tr("No")} className="text-sm" />;
    default:
      return null;
  }
}

/** Transparent input that commits on blur / Enter and restores on Escape. Remount with `key` to reset. */
function CommitInput({
  initial,
  onCommit,
  placeholder,
  label,
  numeric,
}: {
  initial: string;
  onCommit: (value: string) => void;
  placeholder?: string;
  label: string;
  numeric?: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const commit = () => {
    if (draft === initial) return;
    onCommit(draft);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setDraft(initial);
      event.currentTarget.blur();
    }
  };
  return (
    <input
      type={numeric ? "number" : "text"}
      inputMode={numeric ? "decimal" : undefined}
      step={numeric ? "any" : undefined}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      aria-label={label}
      className={cn(
        "-ml-2 h-7 w-full max-w-full rounded-md border border-transparent bg-transparent px-2 text-base text-fg placeholder:text-fg-faint transition-colors",
        "hover:border-line focus:border-primary focus:bg-surface focus:outline-none focus:shadow-[0_0_0_3px_rgba(67,97,238,0.18)]",
        numeric && "tabular-nums",
      )}
    />
  );
}
