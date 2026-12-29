"use client";

import { useT } from "@worker/lib/i18n";

import { useEffect, type ReactNode } from "react";
import { Sidebar } from "@worker/components/layout/sidebar";
import { Topbar } from "@worker/components/layout/topbar";
import { ConfirmDialogHost } from "@worker/components/ui/dialog";
import { Toaster } from "@worker/components/ui/toaster";
import { Skeleton } from "@worker/components/ui/misc";
import { useKeyboardShortcut } from "@worker/hooks";
import { flushWorkspaceSave, onAutomationExecuted, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { TaskPanel } from "@worker/features/task-panel/task-panel";
import { CreateTaskDialog } from "@worker/features/create/create-task-dialog";
import { CreateProjectDialog } from "@worker/features/create/create-project-dialog";
import { GlobalSearch } from "@worker/features/search/global-search";
import { cn } from "@worker/lib/utils";

const DUE_DATE_CHECK_MS = 60_000;

/**
 * Application chrome: sidebar, top bar, routed content, the task details
 * panel and every global overlay. Also owns workspace hydration and the
 * automation toast bridge.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const tr = useT();
  const hydrated = useWorkspaceStore((s) => s.hydrated);
  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const checkDueDates = useWorkspaceStore((s) => s.checkDueDates);
  const taskPanelId = useUIStore((s) => s.taskPanelId);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
  const openCreateTask = useUIStore((s) => s.openCreateTask);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setInterval(() => checkDueDates(), DUE_DATE_CHECK_MS);
    const flush = () => flushWorkspaceSave();
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [hydrated, checkDueDates]);

  useEffect(
    () =>
      onAutomationExecuted((executions) => {
        for (const execution of executions) {
          toast.show({
            title: `自動化已執行：${execution.automationName}`,
            description: `${execution.taskTitle} — ${execution.summary}`,
            variant: "info",
            durationMs: 5000,
          });
        }
      }),
    [],
  );

  useKeyboardShortcut("k", () => setSearchOpen(true), { meta: true, allowInInputs: true });
  useKeyboardShortcut("c", () => openCreateTask(), {});

  return (
    <div className="worker-shell flex h-full min-h-0 overflow-hidden bg-bg">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <div className="flex min-h-0 flex-1">
          <main className="worker-main relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
            {hydrated ? children : <ShellSkeleton />}
          </main>
          {hydrated && taskPanelId ? (
            <aside
              className={cn(
                "worker-task-panel fixed inset-y-0 right-0 z-40 flex w-full max-w-panel flex-col border-l border-line bg-surface shadow-panel animate-slide-in-right",
                "xl:static xl:z-auto xl:w-panel xl:max-w-none xl:shrink-0 xl:shadow-none",
              )}
              aria-label={tr("Task details")}
            >
              <TaskPanel taskId={taskPanelId} />
            </aside>
          ) : null}
        </div>
      </div>
      {hydrated ? (
        <>
          <CreateTaskDialog />
          <CreateProjectDialog />
          <GlobalSearch />
        </>
      ) : null}
      <ConfirmDialogHost />
      <Toaster />
    </div>
  );
}

function ShellSkeleton() {
  const tr = useT();
  return (
    <div className="px-6 py-4" aria-busy="true" aria-label={tr("Loading workspace")}>
      <Skeleton className="mb-4 h-6 w-48" />
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
