"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type DragEvent } from "react";
import { Plus } from "lucide-react";
import type { MyTasksSection, Task } from "@worker/types";
import { MY_TASKS_SECTIONS } from "@worker/types";
import { MY_TASKS_SECTION_META } from "@worker/lib/constants";
import { useLocalPreference } from "@worker/hooks";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Toolbar } from "@worker/components/layout/page-header";
import { IconButton } from "@worker/components/ui/button";
import { SegmentedControl } from "@worker/components/ui/tabs";
import { QuickAddTask } from "@worker/features/project/shared/quick-add-task";
import { TASK_MIME, computeInsertIndex, getDragData, hasDragType, useDragState, type DragState } from "@worker/features/project/shared/dnd";
import { MyTaskCard } from "@worker/features/my-tasks/task-card";
import { bucketTasks, useMyTasks } from "@worker/features/my-tasks/use-my-tasks";
import { cn } from "@worker/lib/utils";

type Scope = "all" | "incomplete";

interface BoardPrefs {
  scope: Scope;
}

const DEFAULT_PREFS: BoardPrefs = { scope: "all" };
const SCOPE_ITEMS: Array<{ value: Scope; label: string }> = [
  { value: "all", label: "All" },
  { value: "incomplete", label: "Incomplete" },
];

/** My Tasks board: one 260px column per bucket, cards draggable between and within columns. */
export function MyTasksBoardView() {
  const tr = useT();
  const { tasks, currentUserId } = useMyTasks();
  const [prefs, setPrefs] = useLocalPreference<BoardPrefs>("my-tasks:board", DEFAULT_PREFS);
  const scope: Scope = prefs.scope ?? "all";
  const moveTaskInMyTasks = useWorkspaceStore((s) => s.moveTaskInMyTasks);
  const openTask = useUIStore((s) => s.openTask);
  const drag = useDragState();
  const [quickAdd, setQuickAdd] = useState<{ bucket: MyTasksSection; nonce: number } | null>(null);

  const visible = useMemo(() => (scope === "incomplete" ? tasks.filter((task) => !task.completed) : tasks), [tasks, scope]);
  const buckets = useMemo(() => bucketTasks(visible), [visible]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Toolbar
        right={
          <span className="text-xs tabular-nums text-fg-muted">
            {visible.length} {tr("task")}{visible.length === 1 ? "" : "s"}
          </span>
        }
      >
        <SegmentedControl<Scope> items={SCOPE_ITEMS} value={scope} onChange={(next) => setPrefs({ scope: next })} size="sm" />
      </Toolbar>
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-6 py-4">
        {MY_TASKS_SECTIONS.map((bucket) => (
          <BoardColumn
            key={bucket}
            bucket={bucket}
            tasks={buckets[bucket]}
            drag={drag}
            currentUserId={currentUserId}
            quickAddNonce={quickAdd?.bucket === bucket ? quickAdd.nonce : 0}
            onOpenQuickAdd={() => setQuickAdd((prev) => ({ bucket, nonce: (prev?.nonce ?? 0) + 1 }))}
            onCloseQuickAdd={() => setQuickAdd((prev) => (prev?.bucket === bucket ? null : prev))}
            onTaskClick={(task) => openTask(task.id)}
            onDrop={(taskId, index) => moveTaskInMyTasks(taskId, bucket, index)}
          />
        ))}
      </div>
    </div>
  );
}

interface BoardColumnProps {
  bucket: MyTasksSection;
  tasks: Task[];
  drag: DragState;
  currentUserId: string;
  quickAddNonce: number;
  onOpenQuickAdd: () => void;
  onCloseQuickAdd: () => void;
  onTaskClick: (task: Task) => void;
  onDrop: (taskId: string, index: number) => void;
}

function BoardColumn({ bucket, tasks, drag, currentUserId, quickAddNonce, onOpenQuickAdd, onCloseQuickAdd, onTaskClick, onDrop }: BoardColumnProps) {
  const tr = useT();
  const key = `bucket:${bucket}`;
  const isOver = drag.overKey === key;
  const incomplete = tasks.filter((task) => !task.completed).length;

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!hasDragType(event, TASK_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const index = computeInsertIndex(event.currentTarget, event.clientY, "[data-task-card]");
    if (drag.overKey !== key || drag.insertIndex !== index) drag.setOver(key, index);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (drag.overKey === key) drag.setOver(null, null);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    const taskId = getDragData(event, TASK_MIME);
    if (!taskId) return;
    event.preventDefault();
    const index = drag.overKey === key && drag.insertIndex !== null ? drag.insertIndex : tasks.length;
    drag.clear();
    onDrop(taskId, index);
  };

  return (
    <section aria-label={tr(MY_TASKS_SECTION_META[bucket].label)} className="flex w-[260px] shrink-0 flex-col rounded-lg border border-line bg-surface-muted/60">
      <div className="group/column flex h-9 shrink-0 items-center gap-1.5 px-3">
        <h3 className="truncate text-base font-semibold text-fg">{tr(MY_TASKS_SECTION_META[bucket].label)}</h3>
        <span className="text-xs tabular-nums text-fg-muted" title={tr("{count} incomplete", { count: incomplete })}>
          {tasks.length}
        </span>
        <IconButton label={tr("Add task to {name}", { name: tr(MY_TASKS_SECTION_META[bucket].label) })} size="xs" onClick={onOpenQuickAdd} className="ml-auto opacity-0 transition-opacity group-hover/column:opacity-100 focus-visible:opacity-100">
          <Plus />
        </IconButton>
      </div>
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={handleDrop}
        className={cn("flex min-h-24 flex-1 flex-col gap-1.5 rounded-b-lg p-2 pt-0 transition-colors", isOver && "drag-over")}
      >
        {tasks.map((task, index) => (
          <MyTaskCard
            key={task.id}
            task={task}
            dragging={drag.draggingId === task.id}
            dropIndicator={isOver && drag.insertIndex === index}
            onClick={onTaskClick}
            onDragStart={drag.setDragging}
            onDragEnd={drag.clear}
          />
        ))}
        {tasks.length === 0 ? (
          <p className="flex h-12 items-center justify-center rounded-md border border-dashed border-line text-xs text-fg-faint">{tr("No tasks")}</p>
        ) : null}
        <QuickAddTask
          key={quickAddNonce}
          projectId={null}
          sectionId={null}
          variant="card"
          assigneeId={currentUserId}
          myTasksSection={bucket}
          autoFocus={quickAddNonce > 0}
          onCancel={onCloseQuickAdd}
          className={cn(isOver && drag.insertIndex === tasks.length && "drop-indicator")}
        />
      </div>
    </section>
  );
}
