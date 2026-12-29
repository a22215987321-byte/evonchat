"use client";

import { useT } from "@worker/lib/i18n";

import { useState } from "react";
import { useRouter } from "@worker/navigation";
import { Archive, ArchiveRestore, Ellipsis, ExternalLink, Pencil, SlidersHorizontal, Star, StarOff, Trash } from "lucide-react";
import type { Project } from "@worker/types";
import type { ProjectStats } from "@worker/lib/selectors";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { IconButton } from "@worker/components/ui/button";
import { Menu, MenuItem, MenuSeparator } from "@worker/components/ui/menu";
import { cn } from "@worker/lib/utils";
import { EditProjectDialog, RenameProjectDialog } from "@worker/features/projects/edit-project-dialog";
import { projectHref } from "@worker/features/projects/project-filters";

type OpenDialog = "rename" | "edit" | null;

/**
 * The ⋯ actions menu for a project card / row. Also the keyboard fallback for
 * everything the card exposes through icons (star, open). Wrapped in a span
 * that stops click propagation so the menu, its dialogs (portaled, but React
 * events still bubble through the tree) never trigger the parent's navigation.
 */
export function ProjectMenu({ project, stats, size = "xs", className }: { project: Project; stats: ProjectStats; size?: "xs" | "sm"; className?: string }) {
  const tr = useT();
  const router = useRouter();
  const updateProject = useWorkspaceStore((s) => s.updateProject);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleProjectFavorite);
  const deleteProject = useWorkspaceStore((s) => s.deleteProject);
  const confirm = useUIStore((s) => s.confirm);
  const [dialog, setDialog] = useState<OpenDialog>(null);

  const setArchived = (archived: boolean) => {
    if (updateProject(project.id, { archived }).error) return;
    toast.show({
      title: archived ? "Project archived" : "Project restored",
      description: project.name,
      variant: "success",
      action: { label: "Undo", onClick: () => updateProject(project.id, { archived: !archived }) },
    });
  };

  const remove = async () => {
    const ok = await confirm({
      title: tr('Delete "{name}"?', { name: project.name }),
      description: tr("This permanently removes the project, its {count} tasks, sections and automations. This cannot be undone.", { count: stats.total }),
      confirmLabel: "Delete project",
      danger: true,
    });
    if (!ok) return;
    if (deleteProject(project.id).error) return;
    toast.success(tr("Project deleted"), project.name);
  };

  return (
    <span
      className={cn("inline-flex", className)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      role="presentation"
    >
      <Menu
        placement="bottom-end"
        trigger={
          <IconButton label={tr("{name} actions", { name: project.name })} size={size} className="text-fg-muted hover:text-fg">
            <Ellipsis />
          </IconButton>
        }
      >
        <MenuItem icon={<ExternalLink />} onSelect={() => router.push(projectHref(project.id))}>
          {tr("Open")}</MenuItem>
        <MenuItem icon={<Pencil />} onSelect={() => setDialog("rename")}>
          {tr("Rename")}</MenuItem>
        <MenuItem icon={<SlidersHorizontal />} onSelect={() => setDialog("edit")}>
          {tr("Edit details")}</MenuItem>
        <MenuSeparator />
        <MenuItem icon={project.favorite ? <StarOff /> : <Star />} onSelect={() => toggleFavorite(project.id)}>
          {project.favorite ? tr("Remove from starred") : tr("Add to starred")}
        </MenuItem>
        <MenuItem icon={project.archived ? <ArchiveRestore /> : <Archive />} onSelect={() => setArchived(!project.archived)}>
          {project.archived ? tr("Restore") : tr("Archive")}
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Trash />} danger onSelect={remove}>
          {tr("Delete")}</MenuItem>
      </Menu>
      {dialog === "rename" ? <RenameProjectDialog project={project} onClose={() => setDialog(null)} /> : null}
      {dialog === "edit" ? <EditProjectDialog project={project} onClose={() => setDialog(null)} /> : null}
    </span>
  );
}
