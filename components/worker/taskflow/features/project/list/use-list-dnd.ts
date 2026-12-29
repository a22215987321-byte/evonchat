"use client";

import { useCallback, useMemo, type DragEvent } from "react";
import type { ID } from "@worker/types";
import { useLatest } from "@worker/hooks";
import { SECTION_MIME, TASK_MIME, computeInsertIndex, getDragData, hasDragType, setDragData, useDragState } from "@worker/features/project/shared/dnd";

/** Drop-target key for tasks without a section (`sectionId === null`). */
export const NO_SECTION_KEY = "__none__";
const HEADER_PREFIX = "header:";
const ROW_SELECTOR = "[data-task-row]";

export const sectionKey = (sectionId: ID | null | undefined): string => sectionId ?? NO_SECTION_KEY;
const fromKey = (key: string): ID | null => (key === NO_SECTION_KEY ? null : key);

type Handler = (event: DragEvent<HTMLElement>) => void;

export interface ListDndOptions {
  enabled: boolean;
  /** `visibleIndex` is the insertion index among the rows currently shown in that section. */
  onMoveTask: (taskId: ID, sectionId: ID | null, visibleIndex: number) => void;
  onMoveSection: (sectionId: ID, targetIndex: number) => void;
}

export interface ListDnd {
  enabled: boolean;
  draggingTaskId: ID | null;
  /** Section key whose body is hovered by a task drag. */
  overBodyKey: string | null;
  /** Insertion index inside the hovered body (among non-dragging rows). */
  insertIndex: number | null;
  draggingSectionId: ID | null;
  /** Section key whose header is hovered by a task or section drag. */
  overHeaderKey: string | null;
  task: { onDragStart: (event: DragEvent<HTMLElement>, taskId: ID) => void; onDragEnd: () => void };
  section: { onDragStart: (event: DragEvent<HTMLElement>, sectionId: ID) => void; onDragEnd: () => void };
  /** Spread onto a section body carrying `data-section-key`. */
  body: { onDragOver: Handler; onDrop: Handler; onDragLeave: Handler };
  /** Spread onto a section header wrapper carrying `data-section-key` and `data-section-index`. */
  header: { onDragOver: Handler; onDrop: Handler; onDragLeave: Handler };
}

function leavesElement(event: DragEvent<HTMLElement>): boolean {
  const next = event.relatedTarget as Node | null;
  return !(next && event.currentTarget.contains(next));
}

/**
 * Native drag-and-drop orchestration for the list view: task rows move
 * between/within section bodies, section headers reorder sections.
 * All handlers are stable; per-target data comes from `data-*` attributes
 * so memoised rows never receive fresh closures.
 */
export function useListDnd(options: ListDndOptions): ListDnd {
  const latest = useLatest(options);
  const taskDrag = useDragState();
  const sectionDrag = useDragState();
  const { setDragging: setTaskDragging, setOver: setTaskOver, clear: clearTask } = taskDrag;
  const { setDragging: setSectionDragging, setOver: setSectionOver, clear: clearSection } = sectionDrag;

  const onTaskDragStart = useCallback(
    (event: DragEvent<HTMLElement>, taskId: ID) => {
      setDragData(event, TASK_MIME, taskId);
      // Defer so the browser snapshots the row at full opacity for the drag image.
      window.setTimeout(() => setTaskDragging(taskId), 0);
    },
    [setTaskDragging],
  );

  const onTaskDragEnd = useCallback(() => clearTask(), [clearTask]);

  const onSectionDragStart = useCallback(
    (event: DragEvent<HTMLElement>, sectionId: ID) => {
      setDragData(event, SECTION_MIME, sectionId);
      const header = event.currentTarget.closest<HTMLElement>("[data-section-header]");
      if (header) {
        const rect = header.getBoundingClientRect();
        event.dataTransfer.setDragImage(header, event.clientX - rect.left, event.clientY - rect.top);
      }
      window.setTimeout(() => setSectionDragging(sectionId), 0);
    },
    [setSectionDragging],
  );

  const onSectionDragEnd = useCallback(() => clearSection(), [clearSection]);

  const onBodyDragOver = useCallback<Handler>(
    (event) => {
      if (!latest.current.enabled || !hasDragType(event, TASK_MIME)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const key = event.currentTarget.dataset.sectionKey ?? NO_SECTION_KEY;
      setTaskOver(key, computeInsertIndex(event.currentTarget, event.clientY, ROW_SELECTOR));
    },
    [latest, setTaskOver],
  );

  const onBodyDrop = useCallback<Handler>(
    (event) => {
      const taskId = getDragData(event, TASK_MIME);
      if (!taskId || !latest.current.enabled) return;
      event.preventDefault();
      event.stopPropagation();
      const key = event.currentTarget.dataset.sectionKey ?? NO_SECTION_KEY;
      const index = computeInsertIndex(event.currentTarget, event.clientY, ROW_SELECTOR);
      latest.current.onMoveTask(taskId, fromKey(key), index);
      clearTask();
    },
    [latest, clearTask],
  );

  const onBodyDragLeave = useCallback<Handler>(
    (event) => {
      if (leavesElement(event)) setTaskOver(null, null);
    },
    [setTaskOver],
  );

  const onHeaderDragOver = useCallback<Handler>(
    (event) => {
      if (!latest.current.enabled) return;
      const key = event.currentTarget.dataset.sectionKey ?? NO_SECTION_KEY;
      if (hasDragType(event, SECTION_MIME)) {
        if (key === NO_SECTION_KEY) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setSectionOver(key, null);
      } else if (hasDragType(event, TASK_MIME)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setTaskOver(`${HEADER_PREFIX}${key}`, null);
      }
    },
    [latest, setSectionOver, setTaskOver],
  );

  const onHeaderDrop = useCallback<Handler>(
    (event) => {
      if (!latest.current.enabled) return;
      const key = event.currentTarget.dataset.sectionKey ?? NO_SECTION_KEY;
      const sectionId = getDragData(event, SECTION_MIME);
      if (sectionId) {
        event.preventDefault();
        event.stopPropagation();
        const targetIndex = Number(event.currentTarget.dataset.sectionIndex ?? "-1");
        if (targetIndex >= 0 && key !== NO_SECTION_KEY && sectionId !== key) latest.current.onMoveSection(sectionId, targetIndex);
        clearSection();
        return;
      }
      const taskId = getDragData(event, TASK_MIME);
      if (taskId) {
        event.preventDefault();
        event.stopPropagation();
        // Dropping on a header files the task at the top of that section.
        latest.current.onMoveTask(taskId, fromKey(key), 0);
        clearTask();
      }
    },
    [latest, clearSection, clearTask],
  );

  const onHeaderDragLeave = useCallback<Handler>(
    (event) => {
      if (!leavesElement(event)) return;
      setSectionOver(null, null);
      setTaskOver(null, null);
    },
    [setSectionOver, setTaskOver],
  );

  const taskOverKey = taskDrag.overKey;
  const overHeaderKey = sectionDrag.overKey ?? (taskOverKey && taskOverKey.startsWith(HEADER_PREFIX) ? taskOverKey.slice(HEADER_PREFIX.length) : null);
  const overBodyKey = taskOverKey && !taskOverKey.startsWith(HEADER_PREFIX) ? taskOverKey : null;

  return useMemo<ListDnd>(
    () => ({
      enabled: options.enabled,
      draggingTaskId: taskDrag.draggingId,
      overBodyKey,
      insertIndex: overBodyKey ? taskDrag.insertIndex : null,
      draggingSectionId: sectionDrag.draggingId,
      overHeaderKey,
      task: { onDragStart: onTaskDragStart, onDragEnd: onTaskDragEnd },
      section: { onDragStart: onSectionDragStart, onDragEnd: onSectionDragEnd },
      body: { onDragOver: onBodyDragOver, onDrop: onBodyDrop, onDragLeave: onBodyDragLeave },
      header: { onDragOver: onHeaderDragOver, onDrop: onHeaderDrop, onDragLeave: onHeaderDragLeave },
    }),
    [
      options.enabled,
      taskDrag.draggingId,
      taskDrag.insertIndex,
      sectionDrag.draggingId,
      overBodyKey,
      overHeaderKey,
      onTaskDragStart,
      onTaskDragEnd,
      onSectionDragStart,
      onSectionDragEnd,
      onBodyDragOver,
      onBodyDrop,
      onBodyDragLeave,
      onHeaderDragOver,
      onHeaderDrop,
      onHeaderDragLeave,
    ],
  );
}
