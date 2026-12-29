"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState } from "react";
import { LayoutList, Plus } from "lucide-react";
import type { ID, Task, TaskPriority, TaskStatus } from "@worker/types";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { useLocalPreference, useMediaQuery } from "@worker/hooks";
import { selectCustomFieldsForProject, selectSectionsForProject, selectTasksForProject } from "@worker/lib/selectors";
import { Button } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { Input } from "@worker/components/ui/input";
import { EmptyState } from "@worker/components/ui/misc";
import { DatePicker } from "@worker/components/ui/date-picker";
import { TaskCheckbox } from "@worker/components/task/task-primitives";
import { PriorityPicker, StatusPicker } from "@worker/components/task/task-pickers";
import { TaskFilterBar, AddTaskMenu, useTaskFilters, QuickAddTask, SectionHeader, type TaskGroupKey } from "@worker/features/project/shared";
import { groupTasks } from "@worker/features/project/shared/group-tasks";
import { TaskRowMenu } from "@worker/features/project/shared/task-row-menu";
import { ListHeader, listGridTemplate, listGridMinWidth } from "@worker/features/project/list/list-header";
import { SectionGroup, PlainGroup, GroupHeader } from "@worker/features/project/list/section-group";
import { buildRowMeta } from "@worker/features/project/list/task-row";
import { useListDnd } from "@worker/features/project/list/use-list-dnd";
import { useFillViewport } from "@worker/features/project/list/use-fill-viewport";

const NO_COLLAPSED: string[] = [];
const GROUPS: TaskGroupKey[] = ["section", "status", "priority", "none"];

/** Editable task grid on desktop; full-width task cards on phones. */
export function ProjectListView({ projectId }: { projectId: ID }) {
  const tr = useT();
  const data = useWorkspaceData();
  const filters = useTaskFilters(`project:${projectId}:list`, { defaultGroup: "section" });
  const mobile = useMediaQuery("(max-width: 639px)");
  const ref = useFillViewport<HTMLDivElement>();
  const sections = useMemo(() => selectSectionsForProject(data, projectId), [data, projectId]);
  const tasks = useMemo(() => selectTasksForProject(data, projectId), [data, projectId]);
  const fields = useMemo(() => selectCustomFieldsForProject(data, projectId), [data, projectId]);
  const visible = useMemo(() => filters.apply(tasks), [filters, tasks]);
  const groups = useMemo(() => groupTasks(visible, filters.group, data, { projectId, sections }), [visible, filters.group, data, projectId, sections]);
  const rowMeta = useMemo(() => buildRowMeta(data), [data]);
  const [collapsed, setCollapsed] = useLocalPreference<string[]>(`list:${projectId}:collapsed`, NO_COLLAPSED);
  const [addingSection, setAddingSection] = useState(false);
  const [sectionName, setSectionName] = useState("");
  const moveTask = useWorkspaceStore((s) => s.moveTaskToSection);
  const moveSection = useWorkspaceStore((s) => s.moveSection);
  const addSection = useWorkspaceStore((s) => s.addSection);
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const dnd = useListDnd({
    enabled: filters.group === "section" && filters.sort.key === "manual" && !mobile,
    onMoveTask: (taskId, sectionId, index) => {
      const shown = visible.filter((task) => task.sectionId === sectionId && task.id !== taskId);
      const all = tasks.filter((task) => task.sectionId === sectionId && task.id !== taskId).sort((a, b) => a.order - b.order);
      const before = shown[index];
      moveTask(taskId, sectionId, before ? all.findIndex((task) => task.id === before.id) : all.length);
    },
    onMoveSection: (sectionId, index) => moveSection(sectionId, index),
  });
  const columns = listGridTemplate(fields.length);
  const toggle = (key: string) => setCollapsed((prev) => prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key]);
  const createSection = () => {
    if (!sectionName.trim()) return;
    const action = addSection(projectId, sectionName.trim());
    if (!action.result) return;
    setSectionName("");
    setAddingSection(false);
    toast.success(tr("Section added"));
  };

  return (
    <div ref={ref} className="worker-project-list flex min-h-0 flex-col bg-surface">
      <TaskFilterBar state={filters} groupOptions={GROUPS} right={<AddTaskMenu projectId={projectId} onAddSection={() => setAddingSection(true)} />} />
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        {groups.length ? <div role={mobile ? undefined : "grid"} aria-label={tr("Tasks")} style={mobile ? undefined : { minWidth: listGridMinWidth(fields.length) }}>
          {!mobile ? <ListHeader fields={fields} columns={columns} /> : null}
          {groups.map((group) => {
            const section = group.sectionId ? data.sections[group.sectionId] : null;
            const counts = tasks.filter((task) => task.sectionId === (section?.id ?? null));
            const isCollapsed = collapsed.includes(group.key);
            if (mobile) return <section key={group.key} aria-label={tr(group.label)}>
              {section ? <SectionHeader section={section} count={group.tasks.filter((task) => !task.completed).length} collapsed={isCollapsed} onToggleCollapse={() => toggle(group.key)} onAddTask={(type) => openCreateTask({ projectId, sectionId: section.id, type })} /> : <GroupHeader label={tr(group.label)} count={group.tasks.filter((task) => !task.completed).length} total={group.tasks.length} collapsed={isCollapsed} onToggle={() => toggle(group.key)} />}
              {!isCollapsed ? <><div>{group.tasks.map((task) => <MobileTaskRow key={task.id} task={task} />)}</div><QuickAddTask projectId={projectId} sectionId={section?.id ?? null} assigneeId={data.currentUserId} variant="row" /></> : null}
            </section>;
            return filters.group === "section" ? <SectionGroup key={group.key} projectId={projectId} group={group} section={section ?? null} sectionIndex={sections.findIndex((s) => s.id === section?.id)} counts={{ total: counts.length, incomplete: counts.filter((task) => !task.completed).length }} filtered={Boolean(filters.filters.search || filters.activeFilterCount)} collapsed={isCollapsed} onToggleCollapse={() => toggle(group.key)} dnd={dnd} fields={fields} columns={columns} rowMeta={rowMeta} tasksById={data.tasks} /> : <PlainGroup key={group.key} group={{ ...group, label: tr(group.label) }} collapsed={isCollapsed} onToggleCollapse={() => toggle(group.key)} fields={fields} columns={columns} rowMeta={rowMeta} tasksById={data.tasks} />;
          })}
        </div> : <EmptyState icon={<LayoutList />} title={tr(tasks.length ? "No tasks match the current filters" : "No tasks yet")} description={tr("Add your first task to this project.")} action={<Button variant="primary" icon={<Plus />} onClick={() => openCreateTask({ projectId, assigneeId: data.currentUserId })}>{tr("Add task")}</Button>} />}
        {filters.group !== "section" ? <QuickAddTask projectId={projectId} sectionId={sections[0]?.id ?? null} assigneeId={data.currentUserId} variant="row" /> : null}
      </div>
      <Dialog open={addingSection} onClose={() => setAddingSection(false)} title={tr("Add section")} size="sm" footer={<><Button variant="outline" onClick={() => setAddingSection(false)}>{tr("Cancel")}</Button><Button variant="primary" disabled={!sectionName.trim()} onClick={createSection}>{tr("Add section")}</Button></>}>
        <form onSubmit={(event) => { event.preventDefault(); createSection(); }}><Input value={sectionName} onChange={(event) => setSectionName(event.target.value)} placeholder={tr("Section name")} aria-label={tr("Section name")} data-autofocus /></form>
      </Dialog>
    </div>
  );
}

function MobileTaskRow({ task }: { task: Task }) {
  const tr = useT();
  const openTask = useUIStore((s) => s.openTask);
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const toggleCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  return <article className="border-b border-line-subtle px-3 py-2">
    <div className="flex min-w-0 items-start gap-2"><TaskCheckbox completed={task.completed} type={task.type} onToggle={() => toggleCompleted(task.id)} /><button type="button" onClick={() => openTask(task.id)} className="min-w-0 flex-1 break-words text-left text-md font-medium focus-ring">{task.title}</button><TaskRowMenu task={task} /></div>
    <div className="flex flex-wrap items-center gap-1 pl-1 pt-1"><DatePicker value={task.dueDate} onChange={(dueDate) => updateTask(task.id, { dueDate })} size="xs" variant="ghost" label={tr("Due date")} clearable /><PriorityPicker value={task.priority} onChange={(priority: TaskPriority) => updateTask(task.id, { priority })} size="xs" variant="ghost" /><StatusPicker value={task.status} onChange={(status: TaskStatus) => updateTask(task.id, { status })} size="xs" variant="ghost" /></div>
  </article>;
}
