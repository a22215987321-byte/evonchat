"use client";

import { useT } from "@worker/lib/i18n";

import { useState, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import type { ID } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { cn } from "@worker/lib/utils";

export interface AddColumnProps {
  projectId: ID;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  width?: number;
  onCreated?: (sectionId: ID) => void;
  className?: string;
}

/** Ghost "+ Add section" column that turns into an inline name input. */
export function AddColumn({ projectId, open, onOpenChange, width = 280, onCreated, className }: AddColumnProps) {
  const tr = useT();
  const addSection = useWorkspaceStore((s) => s.addSection);
  const [name, setName] = useState("");

  const cancel = () => {
    setName("");
    onOpenChange(false);
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const { result } = addSection(projectId, trimmed);
    if (!result) return;
    setName("");
    onOpenChange(false);
    toast.success(tr("Section added"), trimmed);
    onCreated?.(result.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        style={{ width }}
        className={cn(
          "flex h-10 shrink-0 items-center gap-2 rounded-lg border border-dashed border-line-strong px-3 text-sm font-medium text-fg-muted transition-colors hover:border-primary hover:bg-surface hover:text-fg focus-ring",
          className,
        )}
      >
        <Plus className="size-3.5" aria-hidden />
        {tr("Add section")}</button>
    );
  }

  return (
    <div style={{ width }} className={cn("shrink-0 rounded-lg border border-primary bg-surface p-2 shadow-xs", className)}>
      <input
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!name.trim()) cancel();
        }}
        placeholder={tr("Section name")}
        aria-label={tr("New section name")}
        className="h-8 w-full rounded-md border border-line bg-surface px-2 text-base text-fg outline-none input-ring placeholder:text-fg-faint"
      />
      <div className="mt-2 flex items-center gap-1.5">
        <Button variant="primary" size="xs" onClick={submit} disabled={!name.trim()}>
          {tr("Add section")}</Button>
        <Button variant="ghost" size="xs" onClick={cancel}>
          {tr("Cancel")}</Button>
        <span className="ml-auto text-2xs text-fg-faint">{tr("Enter to add · Esc to close")}</span>
      </div>
    </div>
  );
}
