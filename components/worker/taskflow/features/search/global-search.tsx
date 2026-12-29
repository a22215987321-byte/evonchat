"use client";

import { useT } from "@worker/lib/i18n";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "@worker/navigation";
import { createPortal } from "react-dom";
import { CornerDownRight, FolderKanban, Search } from "lucide-react";
import { selectSearchHits, type SearchHit } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Kbd } from "@worker/components/ui/misc";
import { TaskTypeIcon } from "@worker/components/task/task-primitives";
import { cn } from "@worker/lib/utils";

/**
 * Command-palette style global search (Ctrl/Cmd+K). Searches projects,
 * tasks, milestones and approvals; Enter opens the selected result.
 * The palette mounts fresh every time it opens.
 */
export function GlobalSearch() {
  const open = useUIStore((s) => s.searchOpen);
  if (!open) return null;
  return <SearchPalette />;
}

function SearchPalette() {
  const tr = useT();
  const setOpen = useUIStore((s) => s.setSearchOpen);
  const openTask = useUIStore((s) => s.openTask);
  const data = useWorkspaceData();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const hits = useMemo(() => selectSearchHits(data, query, 30), [data, query]);
  const activeIndex = Math.min(index, Math.max(0, hits.length - 1));

  useEffect(() => {
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const go = (hit: SearchHit) => {
    setOpen(false);
    if (hit.kind === "project") {
      router.push(`/projects/${hit.id}/list`);
      return;
    }
    if (hit.projectId) router.push(`/projects/${hit.projectId}/list`);
    else router.push("/my-tasks/list");
    openTask(hit.id);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setIndex(Math.min(hits.length - 1, activeIndex + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setIndex(Math.max(0, activeIndex - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const hit = hits[activeIndex];
      if (hit) go(hit);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  };

  const grouped = {
    project: hits.filter((h) => h.kind === "project"),
    task: hits.filter((h) => h.kind !== "project"),
  };
  let running = -1;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 sm:pt-[12vh]" role="presentation">
      <div className="fixed inset-0 bg-overlay animate-fade-in" onMouseDown={() => setOpen(false)} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={tr("Search")} className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-lg animate-scale-in">
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search className="size-4 shrink-0 text-fg-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={tr("Search tasks, projects, milestones…")}
            className="h-11 w-full bg-transparent text-md outline-none placeholder:text-fg-faint"
            role="combobox"
            aria-expanded={hits.length > 0}
            aria-controls="global-search-results"
            aria-activedescendant={hits[activeIndex] ? `search-hit-${hits[activeIndex].id}` : undefined}
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id="global-search-results" role="listbox" className="max-h-[50vh] overflow-y-auto py-1">
          {!query.trim() ? (
            <p className="px-4 py-6 text-center text-sm text-fg-muted">{tr("Type to search across projects, tasks, approvals and milestones.")}</p>
          ) : hits.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-fg-muted">No results for “{query}”.</p>
          ) : (
            (["project", "task"] as const).map((group) => {
              const items = grouped[group];
              if (!items.length) return null;
              return (
                <div key={group}>
                  <p className="px-3 pb-1 pt-2 text-2xs font-semibold uppercase tracking-wide text-fg-faint">{group === "project" ? tr("Projects") : tr("Tasks")}</p>
                  {items.map((hit) => {
                    running += 1;
                    const i = running;
                    const active = i === activeIndex;
                    return (
                      <button
                        key={`${hit.kind}-${hit.id}`}
                        id={`search-hit-${hit.id}`}
                        data-index={i}
                        role="option"
                        aria-selected={active}
                        type="button"
                        onMouseEnter={() => setIndex(i)}
                        onClick={() => go(hit)}
                        className={cn("mx-1 flex w-[calc(100%-8px)] items-center gap-2.5 rounded-md px-2 py-1.5 text-left", active ? "bg-surface-active" : "hover:bg-surface-hover")}
                      >
                        <span className="inline-flex size-5 shrink-0 items-center justify-center text-fg-muted">
                          {hit.kind === "project" ? <FolderKanban className="size-4" /> : <TaskTypeIcon type={hit.kind === "task" ? "task" : hit.kind} className="size-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base text-fg">{hit.title}</span>
                          <span className="block truncate text-xs text-fg-muted">{hit.subtitle}</span>
                        </span>
                        {active ? <CornerDownRight className="size-3.5 shrink-0 text-fg-faint" /> : null}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center gap-3 border-t border-line px-3 py-1.5 text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> {tr("navigate")}</span>
          <span className="inline-flex items-center gap-1">
            <Kbd>↵</Kbd> {tr("open")}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
