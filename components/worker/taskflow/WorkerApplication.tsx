"use client";

import { useEffect } from "react";

import { AppShell } from "@worker/components/layout/app-shell";
import { LanguageSync } from "@worker/components/layout/language-sync";
import { HomePage } from "@worker/features/home/home-page";
import { MyTasksPage, type MyTasksView } from "@worker/features/my-tasks/my-tasks-page";
import { ProjectsPage } from "@worker/features/projects/projects-page";
import { ProjectLayout } from "@worker/features/project/project-layout";
import { ProjectViewPage, type ProjectView } from "@worker/features/project/project-view-page";
import { InboxPage } from "@worker/features/inbox/inbox-page";
import { TemplatesPage } from "@worker/features/templates/templates-page";
import { AutomationsPage } from "@worker/features/automations/automations-page";
import { SettingsPage } from "@worker/features/settings/settings-page";
import { WorkerRouter, usePathname, useSearchParams } from "@worker/navigation";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";

function WorkerScreen() {
  const pathname = usePathname();
  const taskId = useSearchParams().get("task");
  const openTask = useUIStore((s) => s.openTask);
  useEffect(() => { if (taskId && useWorkspaceStore.getState().data.tasks[taskId]) openTask(taskId); }, [taskId, openTask]);
  const parts = pathname.split("/").filter(Boolean);
  switch (parts[0]) {
    case "my-tasks": {
      const view = ["list", "board", "calendar", "dashboard"].includes(parts[1]) ? parts[1] as MyTasksView : "list";
      return <MyTasksPage view={view} />;
    }
    case "projects": {
      if (!parts[1]) return <ProjectsPage />;
      let projectId: string;
      try { projectId = decodeURIComponent(parts[1]); } catch { return <ProjectsPage />; }
      const view: ProjectView = parts[2] === "board" || parts[2] === "calendar" ? parts[2] : "list";
      return <ProjectLayout key={projectId} projectId={projectId}><ProjectViewPage projectId={projectId} view={view} /></ProjectLayout>;
    }
    case "inbox": return <InboxPage />;
    case "templates": return <TemplatesPage />;
    case "automations": return <AutomationsPage />;
    case "settings": return <SettingsPage />;
    default: return <HomePage />;
  }
}

/** The host prepares the authenticated repository before mounting this UI. */
export function WorkerApplication() {
  return <WorkerRouter><LanguageSync /><AppShell><WorkerScreen /></AppShell></WorkerRouter>;
}

export default WorkerApplication;
