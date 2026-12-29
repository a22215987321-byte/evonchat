"use client";

import { useDateFormat } from "@worker/lib/i18n/use-date-format";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type ReactNode } from "react";
import Link from "@worker/navigation";
import { usePathname, useRouter, workerHref } from "@worker/navigation";
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  Copy,
  Ellipsis,
  FolderKanban,
  LayoutList,
  Link2,
  Pencil,
  SlidersHorizontal,
  SquareKanban,
  Star,
  Trash,
  Zap,
} from "lucide-react";
import type { ID, ProjectStatus } from "@worker/types";
import { PROJECT_STATUSES } from "@worker/types";
import { PROJECT_STATUS_META } from "@worker/lib/constants";

import { selectProjectStats, selectUser } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { useUIStore, toast } from "@worker/store/ui-store";
import { PageBody } from "@worker/components/layout/page-header";
import { Avatar } from "@worker/components/ui/avatar";
import { Button, IconButton } from "@worker/components/ui/button";
import { DropdownSelect, Menu, MenuItem, MenuSeparator } from "@worker/components/ui/menu";
import { EmptyState, ProgressBar } from "@worker/components/ui/misc";
import { InlineEdit } from "@worker/components/ui/inline-edit";
import { LinkTabs } from "@worker/components/ui/tabs";
import { cn } from "@worker/lib/utils";
import { EditProjectDialog } from "@worker/features/projects/edit-project-dialog";

/**
 * Project shell: sticky header (name, favorite, status, share, customize)
 * plus the Overview / List / Board / Timeline / Dashboard / Calendar tabs.
 * Individual views render as `children`.
 */
export function ProjectLayout({ projectId, children }: { projectId: ID; children: ReactNode }) {
  const dates = useDateFormat();
  const tr = useT();
  const data = useWorkspaceData();
  const project = data.projects[projectId];
  const pathname = usePathname();
  const router = useRouter();
  const updateProject = useWorkspaceStore((s) => s.updateProject);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleProjectFavorite);
  const deleteProject = useWorkspaceStore((s) => s.deleteProject);
  const createTemplateFromProject = useWorkspaceStore((s) => s.createTemplateFromProject);
  const confirm = useUIStore((s) => s.confirm);
  const stats = useMemo(() => (project ? selectProjectStats(data, projectId) : null), [data, project, projectId]);
  const owner = selectUser(data, project?.ownerId);
  const [editing, setEditing] = useState(false);

  if (!project || !stats) {
    return (
      <PageBody>
        <EmptyState
          icon={<FolderKanban />}
          title={tr("Project not found")}
          description={tr("It may have been deleted.")}
          action={
            <Button variant="primary" onClick={() => router.push("/projects")}>
              {tr("Back to projects")}</Button>
          }
        />
      </PageBody>
    );
  }

  const base = `/projects/${project.id}`;
  const tabs = [
    { href: `${base}/list`, label: "List", icon: <LayoutList /> },
    { href: `${base}/board`, label: "Board", icon: <SquareKanban /> },
    { href: `${base}/calendar`, label: "Calendar", icon: <Calendar /> },
  ];

  const statusOptions = PROJECT_STATUSES.map((status) => ({
    value: status,
    label: tr(PROJECT_STATUS_META[status].label),
    icon: <span aria-hidden className={cn("size-2 rounded-full", PROJECT_STATUS_META[status].dot)} />,
  }));

  const share = async () => {
    const url = workerHref(`${base}/list`);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", url);
    } catch {
      toast.info("Project link", url);
    }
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
    toast.success("Project deleted");
    router.push("/projects");
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-20 shrink-0 border-b border-line bg-surface">
        <div className="worker-project-heading flex min-h-14 items-center gap-3 px-6 py-2">
          <span aria-hidden className="size-6 shrink-0 rounded-md" style={{ backgroundColor: project.color }} />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <InlineEdit
                value={project.name}
                onCommit={(name) => updateProject(project.id, { name })}
                as="h1"
                className="min-w-0 max-w-xl truncate text-lg font-semibold leading-6 text-fg"
              />
              <IconButton
                label={project.favorite ? tr("Remove from starred") : tr("Add to starred")}
                size="xs"
                active={project.favorite}
                onClick={() => toggleFavorite(project.id)}
                className={project.favorite ? "text-warning" : "text-fg-faint"}
              >
                <Star className={cn(project.favorite && "fill-current")} />
              </IconButton>
            </div>
            <div className="flex items-center gap-3 text-xs text-fg-muted">
              {owner ? (
                <span className="inline-flex items-center gap-1">
                  <Avatar user={owner} size="xs" /> {owner.name}
                </span>
              ) : null}
              {project.startDate || project.dueDate ? <span>{dates.formatDateRange(project.startDate, project.dueDate)}</span> : null}
              <span className="inline-flex items-center gap-1.5">
                <ProgressBar value={stats.progress} className="w-16" tone={stats.progress === 100 ? "bg-success" : "bg-primary"} />
                {stats.completed}/{stats.total} {tr("done")}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <DropdownSelect<ProjectStatus>
              value={project.status}
              options={statusOptions}
              onChange={(status) => updateProject(project.id, { status })}
              size="sm"
              label={tr("Project status")}
            />
            <Button variant="outline" size="sm" icon={<Link2 />} onClick={share} className="hidden sm:inline-flex">
              {tr("Copy private link")}</Button>
            <Menu
              placement="bottom-end"
              trigger={
                <Button variant="outline" size="sm" icon={<SlidersHorizontal />} className="hidden sm:inline-flex">
                  {tr("Customize")}</Button>
              }
            >
              <MenuItem icon={<Zap />} onSelect={() => router.push(`/automations?project=${project.id}`)}>
                {tr("Automations")}</MenuItem>
              <MenuItem icon={<Pencil />} onSelect={() => setEditing(true)}>
                {tr("Edit details")}</MenuItem>
            </Menu>
            <Menu
              placement="bottom-end"
              trigger={
                <IconButton label={tr("Project actions")} variant="outline">
                  <Ellipsis />
                </IconButton>
              }
            >
              <MenuItem icon={<Link2 />} onSelect={share}>
                {tr("Copy private link")}</MenuItem>
              <MenuItem icon={<Pencil />} onSelect={() => setEditing(true)}>
                {tr("Edit details")}</MenuItem>
              <MenuItem icon={<Zap />} onSelect={() => router.push(`/automations?project=${project.id}`)}>
                {tr("Automations")}</MenuItem>
              <MenuItem
                icon={<Copy />}
                onSelect={() => {
                  const action = createTemplateFromProject(project.id, `${project.name} ${tr("Template")}`);
                  if (!action.result) return;
                  toast.success("Saved as template", "Find it under Project Templates.");
                }}
              >
                {tr("Save as template")}</MenuItem>
              <MenuItem
                icon={project.archived ? <ArchiveRestore /> : <Archive />}
                onSelect={() => {
                  if (updateProject(project.id, { archived: !project.archived }).error) return;
                  toast.success(project.archived ? "Project restored" : "Project archived");
                }}
              >
                {project.archived ? tr("Restore project") : tr("Archive project")}
              </MenuItem>
              <MenuSeparator />
              <MenuItem icon={<Trash />} danger onSelect={remove}>
                {tr("Delete project")}</MenuItem>
            </Menu>
          </div>
        </div>
        <div className="px-6">
          <LinkTabs items={tabs} current={pathname} size="sm" />
        </div>
      </div>
      {project.archived ? (
        <div className="flex items-center gap-2 border-b border-warning/30 bg-warning-soft px-6 py-1.5 text-sm text-warning">
          <Archive className="size-3.5" /> {tr("This project is archived.")}<Link href="#" onClick={(e) => { e.preventDefault(); updateProject(project.id, { archived: false }); }} className="font-medium underline">
            {tr("Restore")}</Link>
          <Check className="ml-auto hidden" />
        </div>
      ) : null}
      <div className="min-h-0 flex-1">{children}</div>
      {editing ? <EditProjectDialog project={project} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}
