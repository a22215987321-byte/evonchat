"use client";

import { useState, type KeyboardEvent, type MouseEvent } from "react";
import type { CustomField, CustomFieldValue, ID } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { Checkbox } from "@worker/components/ui/checkbox";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { cn } from "@worker/lib/utils";

const stop = (event: MouseEvent) => event.stopPropagation();

const INPUT_CLASS =
  "h-6 w-full min-w-0 rounded-sm border border-transparent bg-transparent px-1.5 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint hover:bg-surface-hover focus:bg-surface input-ring";

/**
 * Inline editor for one custom-field cell. Text and number inputs are
 * transparent and commit on blur / Enter (Escape reverts); dropdown and
 * checkbox commit immediately.
 */
export function CustomFieldCell({ taskId, field, value }: { taskId: ID; field: CustomField; value: CustomFieldValue | undefined }) {
  const setCustomFieldValue = useWorkspaceStore((s) => s.setCustomFieldValue);
  const set = (next: CustomFieldValue) => setCustomFieldValue(taskId, field.id, next);

  switch (field.type) {
    case "checkbox":
      return (
        <span onClick={stop} className="inline-flex px-1">
          <Checkbox size="sm" checked={value === true} onChange={(event) => set(event.target.checked)} aria-label={field.name} />
        </span>
      );
    case "dropdown": {
      const current = typeof value === "string" && value ? value : null;
      const options: DropdownOption<string>[] = field.options.map((option) => ({ value: option, label: option }));
      if (current && !field.options.includes(current)) options.push({ value: current, label: current });
      return (
        <span onClick={stop} className="flex w-full min-w-0">
          <DropdownSelect
            value={current}
            options={options}
            onChange={(next) => set(next)}
            clearable
            onClear={() => set(null)}
            placeholder="—"
            size="xs"
            variant="ghost"
            fullWidth
            label={field.name}
          />
        </span>
      );
    }
    case "number":
      return (
        <TextEditor
          kind="number"
          label={field.name}
          value={typeof value === "number" ? String(value) : ""}
          onCommit={(raw) => {
            const trimmed = raw.trim();
            if (!trimmed) {
              set(null);
              return;
            }
            const parsed = Number(trimmed);
            if (!Number.isNaN(parsed)) set(parsed);
          }}
        />
      );
    case "text":
    default:
      return <TextEditor kind="text" label={field.name} value={typeof value === "string" ? value : ""} onCommit={(raw) => set(raw.trim() ? raw.trim() : null)} />;
  }
}

function TextEditor({ kind, label, value, onCommit }: { kind: "text" | "number"; label: string; value: string; onCommit: (raw: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  // Adopt external changes (automations, the task panel) while not typing.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(value);
  }

  const commit = () => {
    if (draft !== value) onCommit(draft);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setDraft(value);
    }
  };

  return (
    <span onClick={stop} className="flex w-full min-w-0">
      <input
        type="text"
        inputMode={kind === "number" ? "decimal" : undefined}
        value={draft}
        aria-label={label}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(INPUT_CLASS, kind === "number" && "tabular-nums")}
      />
    </span>
  );
}
