"use client";

import { useCallback, useState, type DragEvent } from "react";

/**
 * Native HTML5 drag-and-drop helpers shared by the list, board and
 * My Tasks views. Keep all DnD logic on these primitives so behaviour is
 * identical everywhere.
 */

export const TASK_MIME = "text/task-id";
export const SECTION_MIME = "text/section-id";

export function setDragData(event: DragEvent, mime: string, id: string): void {
  event.dataTransfer.setData(mime, id);
  // Plain-text fallback keeps Playwright / Safari happy.
  event.dataTransfer.setData("text/plain", `${mime}:${id}`);
  event.dataTransfer.effectAllowed = "move";
}

export function getDragData(event: DragEvent, mime: string): string | null {
  const direct = event.dataTransfer.getData(mime);
  if (direct) return direct;
  const fallback = event.dataTransfer.getData("text/plain");
  if (fallback && fallback.startsWith(`${mime}:`)) return fallback.slice(mime.length + 1);
  return null;
}

/** True when the drag carries the given mime (usable during dragover, where data is not readable). */
export function hasDragType(event: DragEvent, mime: string): boolean {
  return Array.from(event.dataTransfer.types).includes(mime);
}

/**
 * Index at which a dragged item should be inserted inside `container`,
 * based on the vertical midpoints of the children matching `itemSelector`.
 */
export function computeInsertIndex(container: HTMLElement, clientY: number, itemSelector: string): number {
  const items = Array.from(container.querySelectorAll<HTMLElement>(itemSelector)).filter((el) => !el.dataset.dragging);
  for (let i = 0; i < items.length; i += 1) {
    const rect = items[i].getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) return i;
  }
  return items.length;
}

/** Horizontal variant for column reordering. */
export function computeInsertIndexX(container: HTMLElement, clientX: number, itemSelector: string): number {
  const items = Array.from(container.querySelectorAll<HTMLElement>(itemSelector)).filter((el) => !el.dataset.dragging);
  for (let i = 0; i < items.length; i += 1) {
    const rect = items[i].getBoundingClientRect();
    if (clientX < rect.left + rect.width / 2) return i;
  }
  return items.length;
}

export interface DragState {
  /** Id of the item currently being dragged (task or section). */
  draggingId: string | null;
  /** Key of the container currently hovered (e.g. a section id). */
  overKey: string | null;
  /** Insertion index inside the hovered container. */
  insertIndex: number | null;
  setDragging: (id: string | null) => void;
  setOver: (key: string | null, index: number | null) => void;
  clear: () => void;
}

/** Minimal shared UI state for one drag interaction. */
export function useDragState(): DragState {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [insertIndex, setInsertIndex] = useState<number | null>(null);

  const setDragging = useCallback((id: string | null) => setDraggingId(id), []);
  const setOver = useCallback((key: string | null, index: number | null) => {
    setOverKey(key);
    setInsertIndex(index);
  }, []);
  const clear = useCallback(() => {
    setDraggingId(null);
    setOverKey(null);
    setInsertIndex(null);
  }, []);

  return { draggingId, overKey, insertIndex, setDragging, setOver, clear };
}
