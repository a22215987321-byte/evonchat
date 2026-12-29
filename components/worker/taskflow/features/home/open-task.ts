"use client";

import { useCallback } from "react";
import { useRouter } from "@worker/navigation";
import type { ID } from "@worker/types";
import { useUIStore } from "@worker/store/ui-store";

export interface OpenableTask {
  id: ID;
  projectId: ID | null;
}

/**
 * Opens a task from anywhere in the app: navigates to the view that hosts it
 * (its project list, or My Tasks for project-less tasks) and then opens the
 * global task details panel.
 */
export function useOpenTaskAnywhere(): (task: OpenableTask) => void {
  const router = useRouter();
  const openTask = useUIStore((s) => s.openTask);
  return useCallback(
    (task: OpenableTask) => {
      if (task.projectId) router.push(`/projects/${task.projectId}/list`);
      else router.push("/my-tasks/list");
      openTask(task.id);
    },
    [router, openTask],
  );
}
