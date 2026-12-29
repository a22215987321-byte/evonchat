"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, SquareKanban } from "lucide-react";
import type { ID, Task } from "@worker/types";
import { selectSectionsForProject, selectTasksForProject } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { useLocalPreference } from "@worker/hooks";
import { Button } from "@worker/components/ui/button";
import { EmptyState } from "@worker/components/ui/misc";
import { AddTaskMenu, TaskFilterBar, useTaskFilters, type TaskGroupKey, type TaskSortKey } from "@worker/features/project/shared";
import { AddColumn } from "@worker/features/project/board/add-column";
import type { CardMeta } from "@worker/features/project/board/board-card";
import { BoardColumn, COLUMN_WIDTH } from "@worker/features/project/board/board-column";
import { useBoardDnd } from "@worker/features/project/board/use-board-dnd";
import { useFillHeight } from "@worker/features/project/board/use-fill-height";

const NO_IDS: ID[] = [];
const GROUP_OPTIONS: TaskGroupKey[] = ["section"];
const SORT_OPTIONS: TaskSortKey[] = ["manual", "dueDate", "priority", "createdAt", "title"];

/** Kanban board: one column per section, cards draggable between and within columns. */
export function ProjectBoardView({ projectId }: { projectId: ID }) {
  const tr = useT();
  const data = useWorkspaceData();
  const project = data.projects[projectId];
  const filters = useTaskFilters(`project:${projectId}:board`, { defaultGroup: "section" });
  const openTaskId = useUIStore((s) => s.taskPanelId);
  const [collapsedIds, setCollapsedIds] = useLocalPreference<ID[]>(`board:${projectId}:collapsed`, NO_IDS);
  const [addingSection, setAddingSection] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useFillHeight(rootRef, { revision: project?.archived });

  const sections = useMemo(() => selectSectionsForProject(data, projectId), [data, projectId]);
  const tasks = useMemo(() => selectTasksForProject(data, projectId), [data, projectId]);
  const { apply } = filters;
  const visible = useMemo(() => apply(tasks), [apply, tasks]);

  const tasksBySection = useMemo(() => {
    const map = new Map<ID, Task[]>();
    for (const task of visible) {
      if (!task.sectionId) continue;
      const list = map.get(task.sectionId);
      if (list) list.push(task);
      else map.set(task.sectionId, [task]);
    }
    return map;
  }, [visible]);

  const cardMeta = useMemo(() => {
    const map = new Map<ID, CardMeta>();
    const get = (id: ID): CardMeta => {
      let meta = map.get(id);
      if (!meta) {
        meta = { subtasksDone: 0, subtasksTotal: 0, comments: 0 };
        map.set(id, meta);
      }
      return meta;
    };
    for (const subtask of Object.values(data.subtasks)) {
      const meta = get(subtask.taskId);
      meta.subtasksTotal += 1;
      if (subtask.completed) meta.subtasksDone += 1;
    }
    for (const comment of Object.values(data.comments)) get(comment.taskId).comments += 1;
    return map;
  }, [data.subtasks, data.comments]);

  const dnd = useBoardDnd({ sections, visibleTasks: tasksBySection });

  const toggleCollapsed = (id: ID) => setCollapsedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  if (!project) return null;

  const showEmpty = sections.length === 0 && !addingSection;

  // Section drop lines use indexes that ignore the column being dragged.
  const columns: ReactNode[] = [];
  let slot = 0;
  for (let index = 0; index < sections.length; index += 1) {
    const section = sections[index];
    const dragging = dnd.draggingSectionId === section.id;
    if (!dragging && dnd.sectionInsertIndex === slot) columns.push(<ColumnDropLine key={`line-${section.id}`} />);
    if (!dragging) slot += 1;
    columns.push(
      <BoardColumn
        key={section.id}
        section={section}
        index={index}
        total={sections.length}
        tasks={tasksBySection.get(section.id) ?? []}
        cardMeta={cardMeta}
        collapsed={collapsedIds.includes(section.id)}
        onToggleCollapse={() => toggleCollapsed(section.id)}
        openTaskId={openTaskId}
        dnd={dnd}
      />,
    );
  }
  if (dnd.sectionInsertIndex !== null && dnd.sectionInsertIndex >= slot) columns.push(<ColumnDropLine key="line-end" />);

  return (
    <div ref={rootRef} className="flex min-h-0 flex-col">
      <TaskFilterBar
        state={filters}
        groupOptions={GROUP_OPTIONS}
        sortOptions={SORT_OPTIONS}
        right={<AddTaskMenu projectId={projectId} onAddSection={() => setAddingSection(true)} />}
      />
      {showEmpty ? (
        <EmptyState
          className="flex-1"
          icon={<SquareKanban />}
          title={tr("No sections yet")}
          description={tr("Board columns are the project sections. Add one to start placing tasks.")}
          action={
            <Button variant="primary" icon={<Plus />} onClick={() => setAddingSection(true)}>
              {tr("Add section")}</Button>
          }
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden bg-bg">
          <div {...dnd.boardProps} className="flex h-full min-w-max items-start gap-3 px-6 py-4">
            {columns}
            <AddColumn projectId={projectId} open={addingSection} onOpenChange={setAddingSection} width={COLUMN_WIDTH} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Vertical 2px line shown between columns while a section is dragged; negative margins keep the layout from shifting. */
function ColumnDropLine() {
  return <div aria-hidden className="-mx-[7px] w-0.5 shrink-0 self-stretch rounded-full bg-primary" />;
}
