"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import { Users } from "lucide-react";
import type { ID, ISODate, Task } from "@worker/types";
import { useLocalPreference } from "@worker/hooks";
import { formatRelativeDate } from "@worker/lib/dates";
import { selectSectionsForProject, selectTasksForProject, selectUsers } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { SegmentedControl } from "@worker/components/ui/tabs";
import { TaskCalendar } from "@worker/features/calendar/task-calendar";

type Scope = "all" | "incomplete";

const ALL_ASSIGNEES = "__all__";
const UNASSIGNED = "__unassigned__";

interface CalendarPrefs {
  scope: Scope;
  assignee: string;
}

const DEFAULT_PREFS: CalendarPrefs = { scope: "all", assignee: ALL_ASSIGNEES };
const SCOPE_ITEMS: Array<{ value: Scope; label: string }> = [
  { value: "all", label: "All" },
  { value: "incomplete", label: "Incomplete" },
];

/** Project calendar: every task of the project laid out by due date. */
export function ProjectCalendarView({ projectId }: { projectId: ID }) {
  const tr = useT();
  const data = useWorkspaceData();
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const openTask = useUIStore((s) => s.openTask);
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const [prefs, setPrefs] = useLocalPreference<CalendarPrefs>(`project-calendar:${projectId}`, DEFAULT_PREFS);
  const scope: Scope = prefs.scope ?? "all";
  const assignee = prefs.assignee ?? ALL_ASSIGNEES;

  const users = useMemo(() => selectUsers(data), [data]);
  const sections = useMemo(() => selectSectionsForProject(data, projectId), [data, projectId]);
  const tasks = useMemo(
    () =>
      selectTasksForProject(data, projectId).filter((task) => {
        if (scope === "incomplete" && task.completed) return false;
        if (assignee === ALL_ASSIGNEES) return true;
        if (assignee === UNASSIGNED) return task.assigneeId === null;
        return task.assigneeId === assignee;
      }),
    [data, projectId, scope, assignee],
  );

  const assigneeOptions: DropdownOption<string>[] = [
    { value: ALL_ASSIGNEES, label: "All assignees", icon: <Users /> },
    ...users.map((user) => ({ value: user.id, label: user.name, icon: <Avatar user={user} size="sm" />, description: tr(user.title) })),
    { value: UNASSIGNED, label: "Unassigned", icon: <Avatar user={null} size="sm" /> },
  ];

  const onDayClick = (date: ISODate) => openCreateTask({ projectId, sectionId: sections[0]?.id ?? null, dueDate: date });

  const onTaskDrop = (taskId: ID, date: ISODate) => {
    const task = data.tasks[taskId];
    if (!task || task.dueDate === date) return;
    if (updateTask(taskId, { dueDate: date }).error) return;
    toast.success("Due date updated", formatRelativeDate(date));
  };

  const filtered = scope !== "all" || assignee !== ALL_ASSIGNEES;

  return (
    <div className="flex min-h-full flex-col">
      <TaskCalendar
        tasks={tasks}
        className="flex-1"
        showAssignee
        onTaskClick={(task: Task) => openTask(task.id)}
        onDayClick={onDayClick}
        onTaskDrop={onTaskDrop}
        toolbarLeft={<SegmentedControl<Scope> items={SCOPE_ITEMS} value={scope} onChange={(next) => setPrefs((prev) => ({ ...DEFAULT_PREFS, ...prev, scope: next }))} size="sm" />}
        toolbarRight={
          <DropdownSelect<string>
            value={assignee}
            options={assigneeOptions}
            onChange={(next) => setPrefs((prev) => ({ ...DEFAULT_PREFS, ...prev, assignee: next }))}
            size="sm"
            label={tr("Filter by assignee")}
            placement="bottom-end"
          />
        }
        emptyHint={
          filtered
            ? "No matching tasks are due this month. Adjust the filters or click a day to add one."
            : "No tasks are due this month. Click a day to add one, or drag tasks here from another month."
        }
      />
    </div>
  );
}
