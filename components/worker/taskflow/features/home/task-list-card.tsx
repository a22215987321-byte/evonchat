"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type ReactNode } from "react";
import { CalendarClock, CircleCheck, ListTodo, Plus } from "lucide-react";
import type { ID, ISODate, Project, Task } from "@worker/types";
import { TASK_STATUS_META } from "@worker/lib/constants";
import { daysBetween } from "@worker/lib/dates";
import { cn } from "@worker/lib/utils";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button } from "@worker/components/ui/button";
import { Avatar } from "@worker/components/ui/avatar";
import { Card, EmptyState } from "@worker/components/ui/misc";
import { DueDateLabel, PriorityBadge, ProjectChip, TaskCheckbox, TaskTypeIcon } from "@worker/components/task/task-primitives";
import { CardList, FooterLink, GroupHeading, HeaderLink, HomeCardHeader } from "./home-card-parts";
import { UPCOMING_DAYS, UPCOMING_LIMIT, groupTasksByDay } from "./home-selectors";
import { useOpenTaskAnywhere } from "./open-task";
import styles from "./home.module.css";

const MY_TASKS_HREF = "/my-tasks/list";
export type ProjectLookup = (projectId: ID | null) => Project | undefined;

interface HomeTaskRowProps {
  task: Task;
  project: Project | undefined;
  showDue?: boolean;
  trailing?: ReactNode;
}

/** Independent native controls keep task opening, completion and project navigation distinct. */
export function HomeTaskRow({ task, project, showDue = true, trailing }: HomeTaskRowProps) {
  const tr = useT();
  const open = useOpenTaskAnywhere();
  const toggleCompleted = useWorkspaceStore((s) => s.toggleTaskCompleted);
  const assignee = useWorkspaceStore((s) => task.assigneeId ? s.data.users[task.assigneeId] : undefined);
  const status = TASK_STATUS_META[task.status];
  const toggle = () => {
    toggleCompleted(task.id);
    toast.show({
      title: task.completed ? "Task reopened" : "Task completed",
      description: task.title,
      variant: "success",
      durationMs: 6000,
      action: { label: "View task", onClick: () => open(task) },
    });
  };
  return <div className={styles.taskRow} role="group" aria-label={task.title}>
    <TaskCheckbox size="lg" completed={task.completed} type={task.type} onToggle={toggle} />
    <div className="min-w-0">
      <button type="button" className={cn(styles.taskTitle, "focus-ring", task.completed && "text-fg-muted line-through")} onClick={() => open(task)} title={task.title}>
        {task.type !== "task" ? <TaskTypeIcon type={task.type} completed={task.completed} className="mr-1.5 inline-block" /> : null}
        {task.title}
      </button>
      <div className={styles.taskMeta}>
        <ProjectChip project={project} className="max-w-full" />
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap" title={tr("Status: {status}", { status: tr(status.label) })}><span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden />{tr(status.label)}</span>
      </div>
    </div>
    <div className={styles.taskAside}>
      <span className="inline-flex items-center gap-2"><PriorityBadge priority={task.priority} /><Avatar user={assignee} size="md" title={assignee ? tr("Assigned to {name}", { name: assignee.name }) : tr("Unassigned")} /></span>
      {showDue ? <span title={task.dueDate ? tr("Due {date}", { date: task.dueDate }) : tr("No due date")}><DueDateLabel dueDate={task.dueDate} completed={task.completed} placeholder={tr("No due date")} /></span> : null}
      {trailing}
    </div>
  </div>;
}

export function TodayTasksCard({ tasks, projectOf, onAdd }: { tasks: Task[]; projectOf: ProjectLookup; onAdd: () => void }) {
  const tr = useT();
  return <Card id="today-tasks" tabIndex={-1} className={styles.card}>
    <HomeCardHeader title={tr("My tasks today")} count={tasks.length} description={tr("Due today or in your “Do today” list")} action={<HeaderLink href={MY_TASKS_HREF}>{tr("My tasks →")}</HeaderLink>} />
    <CardList>
      {tasks.length === 0 ? <EmptyState size="sm" icon={<CircleCheck />} title={tr("Your today list is clear")} description={tr("Tasks due today or in “Do today” will appear here.")} action={<Button variant="outline" size="md" icon={<Plus />} onClick={onAdd}>{tr("Add a task for today")}</Button>} /> : tasks.map((task) => <HomeTaskRow key={task.id} task={task} project={projectOf(task.projectId)} />)}
    </CardList>
  </Card>;
}

export function UpcomingCard({ tasks, today, projectOf }: { tasks: Task[]; today: ISODate; projectOf: ProjectLookup }) {
  const dates = useDateFormat();
  const tr = useT();
  const groups = useMemo(() => groupTasksByDay(tasks.slice(0, UPCOMING_LIMIT), today), [tasks, today]);
  const hidden = Math.max(0, tasks.length - UPCOMING_LIMIT);
  return <Card className={styles.card}>
    <HomeCardHeader title={tr("Upcoming")} count={tasks.length} description={tr("Plan ahead · next {days} days", { days: UPCOMING_DAYS })} action={<HeaderLink href={MY_TASKS_HREF}>{tr("View all →")}</HeaderLink>} />
    <CardList>
      {groups.length === 0 ? <EmptyState size="sm" icon={<CalendarClock />} title={tr("Nothing coming up")} description={tr("No tasks assigned to you are due in the next {days} days.", { days: UPCOMING_DAYS })} /> : groups.map((group) => <div key={group.date}>
        <GroupHeading count={group.tasks.length}>{dates.formatRelativeDate(group.date)}</GroupHeading>
        {group.tasks.map((task) => <HomeTaskRow key={task.id} task={task} project={projectOf(task.projectId)} showDue={false} />)}
      </div>)}
      {hidden > 0 ? <FooterLink href={MY_TASKS_HREF}>{tr("{count} more in My Tasks", { count: hidden })}</FooterLink> : null}
    </CardList>
  </Card>;
}

export function OverdueCard({ tasks, today, projectOf }: { tasks: Task[]; today: ISODate; projectOf: ProjectLookup }) {
  const tr = useT();
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const moveToToday = (task: Task) => {
    updateTask(task.id, { dueDate: today });
    toast.show({
      title: "Moved to today",
      description: task.title,
      variant: "success",
      durationMs: 8000,
      action: { label: "Undo", onClick: () => {
        const current = useWorkspaceStore.getState().data.tasks[task.id];
        if (!current || current.dueDate !== today) {
          toast.info("Task has changed", "Open the task to review its current due date.");
          return;
        }
        updateTask(task.id, { dueDate: task.dueDate });
        toast.success("Previous due date restored");
      } },
    });
  };
  return <Card id="overdue-tasks" tabIndex={-1} className={styles.card}>
    <HomeCardHeader title={tr("Overdue")} count={tasks.length} danger={tasks.length > 0} description={tasks.length ? tr("Review these first, or give them a new due date.") : tr("Everything is on schedule.")} />
    <CardList>
      {tasks.length === 0 ? <div className="flex items-center gap-2 px-4 py-5 text-sm text-fg-muted"><CircleCheck className="size-4 text-success" aria-hidden />{tr("No overdue tasks. You’re all caught up.")}</div> : tasks.map((task) => <HomeTaskRow key={task.id} task={task} project={projectOf(task.projectId)} showDue={false} trailing={<>
        <span className="text-sm font-medium text-danger tabular-nums" title={tr("Due {date}", { date: task.dueDate ?? "" })}>{tr("{count} days overdue", { count: Math.max(1, daysBetween(task.dueDate ?? today, today)) })}</span>
        <Button size="sm" variant="outline" title={tr("Change the due date to today")} aria-label={tr("Move {name} to today", { name: task.title })} onClick={() => moveToToday(task)}>{tr("Move to today")}</Button>
      </>} />)}
    </CardList>
  </Card>;
}

export function RecentlyUpdatedCard({ tasks, projectOf, now }: { tasks: Task[]; projectOf: ProjectLookup; now: Date }) {
  const dates = useDateFormat();
  const tr = useT();
  const open = useOpenTaskAnywhere();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? tasks : tasks.slice(0, 4);
  return <Card className={styles.card}>
    <HomeCardHeader title={tr("Recently updated")} description={tr("Latest task changes across the workspace")} />
    <CardList>
      {tasks.length === 0 ? <EmptyState size="sm" icon={<ListTodo />} title={tr("No recent changes")} description={tr("Task updates will appear here.")} /> : shown.map((task) => <button key={task.id} type="button" className={styles.recentRow} onClick={() => open(task)} title={task.title}>
        <TaskTypeIcon type={task.type} completed={task.completed} className="mt-1" />
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate-2 text-base font-medium", task.completed && "text-fg-muted line-through")}>{task.title}</span>
          <span className="mt-1 flex min-w-0 items-center justify-between gap-2">
            <ProjectChip project={projectOf(task.projectId)} link={false} />
            <span className="shrink-0 text-sm text-fg-muted">{dates.formatTimeAgo(task.updatedAt, now)}</span>
          </span>
        </span>
      </button>)}
      {tasks.length > 4 ? <button className="min-h-10 border-t border-line-subtle text-sm font-medium text-fg-secondary hover:bg-surface-hover focus-ring" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? tr("Show fewer updates") : tr("Show all {count} updates", { count: tasks.length })}</button> : null}
    </CardList>
  </Card>;
}
