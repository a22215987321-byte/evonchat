"use client";

import { useT } from "@worker/lib/i18n";

import { Star } from "lucide-react";
import type { Project } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { IconButton } from "@worker/components/ui/button";
import { cn } from "@worker/lib/utils";

/** Star / unstar toggle shared by the grid card and the list row. */
export function ProjectStarButton({ project, size = "xs", className }: { project: Project; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const toggleFavorite = useWorkspaceStore((s) => s.toggleProjectFavorite);
  return (
    <IconButton
      label={project.favorite ? tr("Remove from starred") : tr("Add to starred")}
      size={size}
      active={project.favorite}
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        toggleFavorite(project.id);
      }}
      className={cn("text-fg-faint hover:text-fg", className)}
    >
      <Star className={cn(project.favorite && "fill-current text-warning")} />
    </IconButton>
  );
}
