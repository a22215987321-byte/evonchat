"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@worker/lib/utils";

export interface InlineEditProps {
  value: string;
  onCommit: (value: string) => void;
  placeholder?: string;
  /** Render as a textarea that grows with content (titles, descriptions). */
  multiline?: boolean;
  className?: string;
  inputClassName?: string;
  /** Start in edit mode (e.g. right after creating an item). */
  autoEdit?: boolean;
  disabled?: boolean;
  /** Called when the user cancels without changes (e.g. Escape on a new item). */
  onCancel?: () => void;
  as?: "span" | "div" | "h1" | "h2";
  selectOnFocus?: boolean;
}

/**
 * Click-to-edit text. Enter commits (Shift+Enter inserts a newline when
 * multiline), Escape cancels, blur commits. Keeps the same box metrics in
 * both states so nothing jumps.
 */
export function InlineEdit({
  value,
  onCommit,
  placeholder = "Untitled",
  multiline,
  className,
  inputClassName,
  autoEdit,
  disabled,
  onCancel,
  as: Tag = "span",
  selectOnFocus = true,
}: InlineEditProps) {
  const [editing, setEditing] = useState(Boolean(autoEdit));
  const [draft, setDraft] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  // Adopt external changes while not editing (state adjusted during render).
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (!editing) setDraft(value);
  }

  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      if (selectOnFocus) ref.current.select();
      if (multiline) {
        ref.current.style.height = "auto";
        ref.current.style.height = `${ref.current.scrollHeight}px`;
      }
    }
  }, [editing, multiline, selectOnFocus]);

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next && next !== value) onCommit(next);
    else if (!next && !value) onCancel?.();
    else setDraft(value);
  };

  const cancel = () => {
    setEditing(false);
    setDraft(value);
    onCancel?.();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (!multiline || !event.shiftKey)) {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    }
  };

  const shared = cn(
    "w-full rounded-sm border border-transparent bg-transparent px-1 -mx-1 outline-none",
    "focus:border-primary focus:bg-surface focus:shadow-[0_0_0_3px_rgba(67,97,238,0.18)]",
    inputClassName,
  );

  if (editing && !disabled) {
    return multiline ? (
      <textarea
        ref={ref}
        rows={1}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => {
          setDraft(event.target.value);
          event.target.style.height = "auto";
          event.target.style.height = `${event.target.scrollHeight}px`;
        }}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(shared, "resize-none overflow-hidden", className)}
      />
    ) : (
      <input
        ref={ref}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(shared, className)}
      />
    );
  }

  return (
    <Tag
      role={disabled ? undefined : "button"}
      tabIndex={disabled ? undefined : 0}
      onClick={disabled ? undefined : () => setEditing(true)}
      onKeyDown={
        disabled
          ? undefined
          : (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setEditing(true);
              }
            }
      }
      className={cn(
        "block w-full rounded-sm border border-transparent px-1 -mx-1 whitespace-pre-wrap break-words",
        !disabled && "cursor-text hover:border-line focus-ring",
        !value && "text-fg-faint",
        className,
      )}
    >
      {value || placeholder}
    </Tag>
  );
}
