"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { ID, Project, Section, Task, User } from "@worker/types";
import { useWorkspaceData, useWorkspaceHydrated } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { selectCurrentUser, selectProject, selectSectionsForProject, selectTasksForProject, selectUsers } from "@worker/lib/selectors";

export { useWorkspaceData, useWorkspaceHydrated, useWorkspaceActions, useWorkspaceStore } from "@worker/store/workspace-store";
export { useUIStore } from "@worker/store/ui-store";

/** True once the client has loaded the workspace from storage. */
export function useHydrated(): boolean {
  return useWorkspaceHydrated();
}

export function useCurrentUser(): User {
  const data = useWorkspaceData();
  return selectCurrentUser(data);
}

export function useUsers(): User[] {
  const data = useWorkspaceData();
  return useMemo(() => selectUsers(data), [data]);
}

export function useProject(projectId: ID | null | undefined): Project | undefined {
  const data = useWorkspaceData();
  return selectProject(data, projectId);
}

export function useProjectSections(projectId: ID): Section[] {
  const data = useWorkspaceData();
  return useMemo(() => selectSectionsForProject(data, projectId), [data, projectId]);
}

export function useProjectTasks(projectId: ID): Task[] {
  const data = useWorkspaceData();
  return useMemo(() => selectTasksForProject(data, projectId), [data, projectId]);
}

export function useTask(taskId: ID | null | undefined): Task | undefined {
  const data = useWorkspaceData();
  return taskId ? data.tasks[taskId] : undefined;
}

/** Opens the global task details panel. */
export function useOpenTask(): (taskId: ID) => void {
  return useUIStore((state) => state.openTask);
}

export function useToast() {
  return useUIStore((state) => state.toast);
}

export function useConfirm() {
  return useUIStore((state) => state.confirm);
}

/** Keeps a ref pointing at the latest value; read it inside long-lived listeners. */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}

/** Calls `handler` when a pointer event happens outside all given refs. */
export function useClickOutside(refs: Array<RefObject<HTMLElement | null>>, handler: () => void, enabled = true): void {
  const handlerRef = useLatest(handler);
  const refsRef = useLatest(refs);
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      for (const ref of refsRef.current) if (ref.current && ref.current.contains(target)) return;
      handlerRef.current();
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [enabled, handlerRef, refsRef]);
}

/** Global keyboard shortcut, e.g. `useKeyboardShortcut("k", fn, { meta: true })`. Ignores typing inside inputs unless `allowInInputs`. */
export function useKeyboardShortcut(
  key: string,
  handler: (event: KeyboardEvent) => void,
  options?: { meta?: boolean; shift?: boolean; allowInInputs?: boolean; enabled?: boolean },
): void {
  const handlerRef = useLatest(handler);
  const { meta = false, shift = false, allowInInputs = false, enabled = true } = options ?? {};
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key.toLowerCase()) return;
      const wantsMeta = event.metaKey || event.ctrlKey;
      if (meta !== wantsMeta) return;
      if (shift !== event.shiftKey) return;
      if (!allowInInputs) {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      }
      event.preventDefault();
      handlerRef.current(event);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [key, meta, shift, allowInInputs, enabled, handlerRef]);
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (callback: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", callback);
      return () => media.removeEventListener("change", callback);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** Re-renders every `intervalMs` so relative timestamps stay fresh. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

// ---------------------------------------------------------------------------
// Local UI preferences (view settings, collapsed groups) via localStorage
// ---------------------------------------------------------------------------

const prefListeners = new Map<string, Set<() => void>>();
const parsedCache = new Map<string, { raw: string; value: unknown }>();

function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribePref(key: string, callback: () => void): () => void {
  let set = prefListeners.get(key);
  if (!set) {
    set = new Set();
    prefListeners.set(key, set);
  }
  set.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === key) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    set?.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function emitPref(key: string): void {
  prefListeners.get(key)?.forEach((cb) => cb());
}

/**
 * Persisted per-browser UI preference. Server render and first client
 * render use `initial`, then the stored value takes over without a
 * hydration mismatch.
 */
export function useLocalPreference<T>(key: string, initial: T): [T, (value: T | ((prev: T) => T)) => void] {
  const currentUserId = useWorkspaceData().currentUserId;
  const storageKey = `evon-worker:${encodeURIComponent(currentUserId)}:pref:${key}`;
  const raw = useSyncExternalStore(
    (cb) => subscribePref(storageKey, cb),
    () => readPref(storageKey),
    () => null,
  );
  const value = useMemo(() => {
    if (raw === null) return initial;
    const cached = parsedCache.get(storageKey);
    if (cached && cached.raw === raw) return cached.value as T;
    try {
      const parsed = JSON.parse(raw) as T;
      parsedCache.set(storageKey, { raw, value: parsed });
      return parsed;
    } catch {
      return initial;
    }
  }, [raw, initial, storageKey]);
  const valueRef = useLatest(value);
  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === "function" ? (next as (p: T) => T)(valueRef.current) : next;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(resolved));
      } catch {
        // ignore quota / privacy errors
      }
      emitPref(storageKey);
    },
    [storageKey, valueRef],
  );
  return [value, update];
}

/** Simple boolean toggle helper. */
export function useToggle(initial = false): [boolean, () => void, (value: boolean) => void] {
  const [value, setValue] = useState(initial);
  const toggle = useCallback(() => setValue((v) => !v), []);
  return [value, toggle, setValue];
}
