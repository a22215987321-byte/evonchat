"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import type { ID, User } from "@worker/types";
import { selectCurrentUser, selectUsers } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { Avatar } from "@worker/components/ui/avatar";
import { Button } from "@worker/components/ui/button";
import { Kbd } from "@worker/components/ui/misc";
import { AutoTextarea } from "@worker/features/task-panel/auto-textarea";
import { cn } from "@worker/lib/utils";

interface MentionState {
  /** Index of the `@` in the body. */
  start: number;
  /** Text typed after the `@` so far. */
  query: string;
}

/** `@` at the start or after whitespace, followed by the partial name up to the caret. */
const MENTION_PATTERN = /(^|\s)@([\w-]*)$/;
const MAX_SUGGESTIONS = 6;

function detectMention(value: string, caret: number): MentionState | null {
  const before = value.slice(0, caret);
  const match = MENTION_PATTERN.exec(before);
  if (!match) return null;
  const query = match[2];
  return { start: before.length - query.length - 1, query };
}

/**
 * Sticky footer composer. Ctrl/Cmd+Enter posts; typing `@` opens an inline
 * mention list rendered above the textarea (arrow keys + Enter/Tab to pick).
 */
export function CommentComposer({ taskId }: { taskId: ID }) {
  const tr = useT();
  const data = useWorkspaceData();
  const addComment = useWorkspaceStore((s) => s.addComment);
  const me = selectCurrentUser(data);
  const users = useMemo(() => selectUsers(data), [data]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [body, setBody] = useState("");
  const [mention, setMention] = useState<MentionState | null>(null);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return users.filter((user) => !q || user.name.toLowerCase().includes(q) || user.initials.toLowerCase().startsWith(q)).slice(0, MAX_SUGGESTIONS);
  }, [mention, users]);
  const activeIndex = Math.min(active, Math.max(matches.length - 1, 0));
  const showSuggestions = mention !== null && matches.length > 0;
  const canPost = body.trim().length > 0;

  const syncMention = (el: HTMLTextAreaElement) => {
    const next = detectMention(el.value, el.selectionStart ?? el.value.length);
    if (next?.query !== mention?.query) setActive(0);
    setMention(next);
  };

  const onChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setBody(event.target.value);
    syncMention(event.target);
  };

  const insertMention = (user: User) => {
    if (!mention) return;
    const before = body.slice(0, mention.start);
    const after = body.slice(mention.start + 1 + mention.query.length);
    const inserted = `@${user.name} `;
    const caret = before.length + inserted.length;
    setBody(before + inserted + after);
    setMention(null);
    setActive(0);
    const el = textareaRef.current;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  const submit = () => {
    const text = body.trim();
    if (!text) return;
    const action = addComment(taskId, text);
    if (!action.result) return;
    setBody("");
    setMention(null);
    textareaRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((i) => (i + 1) % matches.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((i) => (i - 1 + matches.length) % matches.length);
        return;
      }
      if ((event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.shiftKey) || event.key === "Tab") {
        event.preventDefault();
        insertMention(matches[activeIndex]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMention(null);
        return;
      }
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="shrink-0 border-t border-line bg-surface p-3">
      <div className="flex items-start gap-2.5">
        <Avatar user={me} size="md" className="mt-1" />
        <div className="relative min-w-0 flex-1">
          {showSuggestions ? (
            <ul
              role="listbox"
              aria-label={tr("Mention someone")}
              className="absolute bottom-full left-0 z-20 mb-1 w-64 max-w-full overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-lg"
            >
              {matches.map((user, index) => (
                <li key={user.id} role="option" aria-selected={index === activeIndex}>
                  <button
                    type="button"
                    // Keep focus in the textarea so blur doesn't dismiss the list before the click lands.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => insertMention(user)}
                    className={cn("flex h-8 w-full items-center gap-2 px-2 text-left text-base", index === activeIndex && "bg-surface-hover")}
                  >
                    <Avatar user={user} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-fg">{user.name}</span>
                    <span className="truncate text-xs text-fg-muted">{tr(user.title)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <AutoTextarea
            ref={textareaRef}
            value={body}
            onChange={onChange}
            onKeyDown={onKeyDown}
            onKeyUp={(event) => syncMention(event.currentTarget)}
            onClick={(event) => syncMention(event.currentTarget)}
            onBlur={() => setMention(null)}
            placeholder={tr("Ask a question or post an update… Type @ to mention")}
            aria-label={tr("Write a comment")}
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            minRows={2}
            className="border-line"
          />
          <p className="mt-1 text-xs text-fg-faint">{tr("Comments are private workspace notes; mentions do not invite or notify other EVON accounts.")}</p>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between pl-[34px]">
        <span className="inline-flex items-center gap-1 text-xs text-fg-faint">
          <Kbd>Ctrl</Kbd>
          <Kbd>Enter</Kbd> {tr("to post")}</span>
        <Button variant="primary" size="sm" onClick={submit} disabled={!canPost}>
          {tr("Comment")}</Button>
      </div>
    </div>
  );
}
