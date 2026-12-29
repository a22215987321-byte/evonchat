"use client";

import { useT } from "@worker/lib/i18n";

import { useState, type KeyboardEvent } from "react";
import type { Task } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { Kbd } from "@worker/components/ui/misc";
import { AutoTextarea } from "@worker/features/task-panel/auto-textarea";
import { PanelSection, SectionHeading } from "@worker/features/task-panel/panel-primitives";

/**
 * Description editor. Saves on blur and on Ctrl/Cmd+Enter; the ghost
 * textarea keeps newlines and only shows its border while focused.
 */
export function Description({ task }: { task: Task }) {
  const tr = useT();
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const [draft, setDraft] = useState(task.description);
  const [synced, setSynced] = useState(task.description);

  // Adopt external changes (e.g. another view edited the task) while keeping local typing intact.
  if (task.description !== synced) {
    setSynced(task.description);
    setDraft(task.description);
  }

  const dirty = draft.trim() !== task.description.trim();

  const commit = () => {
    const next = draft.trim();
    if (next === task.description) {
      setDraft(task.description);
      return;
    }
    updateTask(task.id, { description: next });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setDraft(task.description);
      event.currentTarget.blur();
    }
  };

  return (
    <PanelSection>
      <SectionHeading>{tr("Description")}</SectionHeading>
      <div className="-mx-2">
        <AutoTextarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
          placeholder={tr("Add a description…")}
          aria-label={tr("Description")}
          minRows={2}
        />
      </div>
      {dirty ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-fg-muted" aria-live="polite">
          {tr("Unsaved changes · press")}{" "}<Kbd>Ctrl</Kbd>
          <Kbd>Enter</Kbd> {tr("or click outside to save")}</p>
      ) : null}
    </PanelSection>
  );
}
