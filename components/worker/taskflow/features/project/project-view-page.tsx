"use client";

import type { ID } from "@worker/types";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { ProjectListView } from "@worker/features/project/views/list-view";
import { ProjectBoardView } from "@worker/features/project/views/board-view";
import { ProjectCalendarView } from "@worker/features/project/views/calendar-view";

import type { ProjectView } from "./project-views";
export { PROJECT_VIEWS, type ProjectView } from "./project-views";

/** Routes `/projects/[id]/[view]` to the matching view component. */
export function ProjectViewPage({ projectId, view }: { projectId: ID; view: ProjectView }) {
  const data = useWorkspaceData();
  if (!data.projects[projectId]) return null;
  switch (view) {
    case "board":
      return <ProjectBoardView projectId={projectId} />;
    case "calendar":
      return <ProjectCalendarView projectId={projectId} />;
    case "list":
    default:
      return <ProjectListView projectId={projectId} />;
  }
}
