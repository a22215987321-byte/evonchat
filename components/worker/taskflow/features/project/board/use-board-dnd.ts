"use client";

import { useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import type { ID, Section, Task } from "@worker/types";
import { selectTasksForSection } from "@worker/lib/selectors";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { useLatest } from "@worker/hooks";
import {
  SECTION_MIME,
  TASK_MIME,
  computeInsertIndex,
  computeInsertIndexX,
  getDragData,
  hasDragType,
  setDragData,
  useDragState,
} from "@worker/features/project/shared";

/** Cards carry this attribute so insertion indexes can be computed from the DOM. */
export const CARD_SELECTOR = "[data-board-card]";
/** Column roots (expanded and collapsed) carry this attribute for section reordering. */
export const COLUMN_SELECTOR = "[data-board-column]";
const BOARD_KEY = "__board__";

type DragHandler = (event: DragEvent<HTMLElement>) => void;

export interface DropTargetProps {
  onDragEnter: DragHandler;
  onDragOver: DragHandler;
  onDragLeave: DragHandler;
  onDrop: DragHandler;
}

export interface DragSourceProps {
  onDragStart: DragHandler;
  onDragEnd: DragHandler;
}

export interface BoardDnd {
  draggingTaskId: ID | null;
  draggingSectionId: ID | null;
  /** Section whose column is hovered by a card drag. */
  overSectionId: ID | null;
  /** Visual insertion index (ignoring the dragged card) inside the hovered column. */
  insertIndex: number | null;
  /** Column index (ignoring the dragged column) where a dragged section would land. */
  sectionInsertIndex: number | null;
  cardProps: (taskId: ID) => DragSourceProps & { draggable: true };
  /** Drop handlers for a column; `append` drops at the end without computing an index (collapsed strips). */
  columnProps: (sectionId: ID, options?: { append?: boolean }) => DropTargetProps;
  /** Drag-source handlers for a column header; the caller decides when it is `draggable`. */
  columnHandleProps: (sectionId: ID) => DragSourceProps;
  /** Drop handlers for the row of columns (section reordering). */
  boardProps: DropTargetProps;
}

/**
 * Native drag & drop for the board: cards between/within columns and
 * columns along the row. Visual indexes are translated to store indexes so
 * filtered or re-sorted columns still drop in the right place.
 */
export function useBoardDnd({ sections, visibleTasks }: { sections: Section[]; visibleTasks: Map<ID, Task[]> }): BoardDnd {
  const moveTaskToSection = useWorkspaceStore((s) => s.moveTaskToSection);
  const moveSection = useWorkspaceStore((s) => s.moveSection);
  const { draggingId, overKey, insertIndex, setDragging, setOver, clear } = useDragState();
  const [draggingSectionId, setDraggingSectionId] = useState<ID | null>(null);
  const [sectionInsertIndex, setSectionInsertIndex] = useState<number | null>(null);
  const sectionsRef = useLatest(sections);
  const visibleRef = useLatest(visibleTasks);
  const overRef = useLatest(overKey);
  // dragenter/dragleave depth per target so leaving a child does not clear the highlight.
  const depthRef = useRef(new Map<string, number>());

  const bump = useCallback((key: string, delta: number): number => {
    const next = Math.max(0, (depthRef.current.get(key) ?? 0) + delta);
    depthRef.current.set(key, next);
    return next;
  }, []);

  const resetTaskDrag = useCallback(() => {
    depthRef.current.clear();
    clear();
  }, [clear]);

  const resetSectionDrag = useCallback(() => {
    depthRef.current.delete(BOARD_KEY);
    setDraggingSectionId(null);
    setSectionInsertIndex(null);
  }, []);

  const dropTask = useCallback(
    (taskId: ID, sectionId: ID, visualIndex: number | undefined) => {
      const data = useWorkspaceStore.getState().data;
      const task = data.tasks[taskId];
      const section = data.sections[sectionId];
      if (!task || !section) return;
      const siblings = selectTasksForSection(data, sectionId);
      const destination = siblings.filter((t) => t.id !== taskId);
      let index: number | undefined;
      if (visualIndex !== undefined) {
        // The card the drop lands above, in the column as the user sees it (filters/sort applied).
        const visible = (visibleRef.current.get(sectionId) ?? []).filter((t) => t.id !== taskId);
        const before = visible[visualIndex];
        const at = before ? destination.findIndex((t) => t.id === before.id) : -1;
        index = at >= 0 ? at : destination.length;
      }
      const changedSection = task.sectionId !== sectionId;
      if (!changedSection) {
        const current = siblings.findIndex((t) => t.id === taskId);
        if (index === undefined || index === current) return;
      }
      moveTaskToSection(taskId, sectionId, index);
      if (changedSection) toast.info(`Moved to ${section.name}`);
    },
    [moveTaskToSection, visibleRef],
  );

  const cardProps = useCallback(
    (taskId: ID): DragSourceProps & { draggable: true } => ({
      draggable: true,
      onDragStart: (event) => {
        setDragData(event, TASK_MIME, taskId);
        // Let the browser snapshot the drag image before the card re-renders muted.
        window.setTimeout(() => setDragging(taskId), 0);
      },
      onDragEnd: () => resetTaskDrag(),
    }),
    [setDragging, resetTaskDrag],
  );

  const columnProps = useCallback(
    (sectionId: ID, options?: { append?: boolean }): DropTargetProps => ({
      onDragEnter: (event) => {
        if (!hasDragType(event, TASK_MIME)) return;
        event.preventDefault();
        bump(sectionId, 1);
      },
      onDragOver: (event) => {
        if (!hasDragType(event, TASK_MIME)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        setOver(sectionId, options?.append ? 0 : computeInsertIndex(event.currentTarget, event.clientY, CARD_SELECTOR));
      },
      onDragLeave: () => {
        if (bump(sectionId, -1) === 0 && overRef.current === sectionId) setOver(null, null);
      },
      onDrop: (event) => {
        const taskId = getDragData(event, TASK_MIME);
        if (!taskId) return;
        event.preventDefault();
        event.stopPropagation();
        dropTask(taskId, sectionId, options?.append ? undefined : computeInsertIndex(event.currentTarget, event.clientY, CARD_SELECTOR));
        resetTaskDrag();
      },
    }),
    [bump, setOver, overRef, dropTask, resetTaskDrag],
  );

  const columnHandleProps = useCallback(
    (sectionId: ID): DragSourceProps => ({
      onDragStart: (event) => {
        setDragData(event, SECTION_MIME, sectionId);
        window.setTimeout(() => setDraggingSectionId(sectionId), 0);
      },
      onDragEnd: () => resetSectionDrag(),
    }),
    [resetSectionDrag],
  );

  const boardProps = useMemo<DropTargetProps>(
    () => ({
      onDragEnter: (event) => {
        if (!hasDragType(event, SECTION_MIME)) return;
        event.preventDefault();
        bump(BOARD_KEY, 1);
      },
      onDragOver: (event) => {
        if (!hasDragType(event, SECTION_MIME)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setSectionInsertIndex(computeInsertIndexX(event.currentTarget, event.clientX, COLUMN_SELECTOR));
      },
      onDragLeave: () => {
        if (bump(BOARD_KEY, -1) === 0) setSectionInsertIndex(null);
      },
      onDrop: (event) => {
        const sectionId = getDragData(event, SECTION_MIME);
        if (!sectionId) return;
        event.preventDefault();
        const toIndex = computeInsertIndexX(event.currentTarget, event.clientX, COLUMN_SELECTOR);
        const current = sectionsRef.current.findIndex((s) => s.id === sectionId);
        if (current !== -1 && toIndex !== current) moveSection(sectionId, toIndex);
        resetSectionDrag();
      },
    }),
    [bump, moveSection, sectionsRef, resetSectionDrag],
  );

  return {
    draggingTaskId: draggingId,
    draggingSectionId,
    overSectionId: overKey,
    insertIndex,
    sectionInsertIndex,
    cardProps,
    columnProps,
    columnHandleProps,
    boardProps,
  };
}
