"use client";

import { useT } from "@worker/lib/i18n";

import { usePathname } from "@worker/navigation";
import { Calendar, CircleCheck, Gauge, LayoutList, Plus, SquareKanban } from "lucide-react";
import { useUIStore } from "@worker/store/ui-store";
import { PageHeader } from "@worker/components/layout/page-header";
import { Button } from "@worker/components/ui/button";
import { LinkTabs } from "@worker/components/ui/tabs";
import { useMyTasks } from "@worker/features/my-tasks/use-my-tasks";
import { MyTasksListView } from "@worker/features/my-tasks/list-view";
import { MyTasksBoardView } from "@worker/features/my-tasks/board-view";
import { MyTasksCalendarView } from "@worker/features/my-tasks/calendar-view";
import { MyTasksDashboardView } from "@worker/features/my-tasks/dashboard-view";

export type MyTasksView = "list" | "board" | "calendar" | "dashboard";

/** My Tasks: the current user's assigned tasks across projects, in four views. */
export function MyTasksPage({ view }: { view: MyTasksView }) {
  const tr = useT();
  const pathname = usePathname();
  const { me, openCount, currentUserId } = useMyTasks();
  const openCreateTask = useUIStore((s) => s.openCreateTask);

  const tabs = [
    { href: "/my-tasks/list", label: "List", icon: <LayoutList /> },
    { href: "/my-tasks/board", label: "Board", icon: <SquareKanban /> },
    { href: "/my-tasks/calendar", label: "Calendar", icon: <Calendar /> },
    { href: "/my-tasks/dashboard", label: "Dashboard", icon: <Gauge /> },
  ];

  let content: React.ReactNode;
  switch (view) {
    case "board":
      content = <MyTasksBoardView />;
      break;
    case "calendar":
      content = <MyTasksCalendarView />;
      break;
    case "dashboard":
      content = <MyTasksDashboardView />;
      break;
    case "list":
    default:
      content = <MyTasksListView />;
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        title={tr("My Tasks")}
        icon={<CircleCheck />}
        description={tr("{count} open tasks assigned to {name}", { count: openCount, name: me?.name ?? tr("you") })}
        actions={
          <Button variant="primary" size="sm" icon={<Plus />} onClick={() => openCreateTask({ assigneeId: currentUserId })}>
            {tr("Add task")}</Button>
        }
        tabs={<LinkTabs size="sm" items={tabs} current={pathname} />}
      />
      <div className="flex min-h-0 flex-1 flex-col">{content}</div>
    </div>
  );
}
