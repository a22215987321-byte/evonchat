"use client";

import { useT } from "@worker/lib/i18n";

import { Fragment, useState } from "react";
import { Ellipsis, Eye, Trash } from "lucide-react";
import type { ProjectTemplate } from "@worker/types";
import { useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { Badge } from "@worker/components/ui/badge";
import { Button, IconButton } from "@worker/components/ui/button";
import { Menu, MenuItem } from "@worker/components/ui/menu";
import { Card } from "@worker/components/ui/misc";
import { TemplateIcon } from "@worker/features/templates/template-icon";
import { TemplatePreviewDialog } from "@worker/features/templates/template-preview";

export function TemplateCard({ template }: { template: ProjectTemplate }) {
  const tr = useT();
  const openCreateProject = useUIStore((s) => s.openCreateProject);
  const confirm = useUIStore((s) => s.confirm);
  const deleteTemplate = useWorkspaceStore((s) => s.deleteTemplate);
  const [previewOpen, setPreviewOpen] = useState(false);

  const use = () => {
    setPreviewOpen(false);
    openCreateProject({ templateId: template.id });
  };

  const remove = async () => {
    const ok = await confirm({
      title: tr('Delete "{name}"?', { name: template.name }),
      description: "Projects already created from this template are not affected.",
      confirmLabel: "Delete template",
      danger: true,
    });
    if (!ok) return;
    if (deleteTemplate(template.id).error) return;
    toast.success("Template deleted", template.name);
  };

  const taskCount = template.tasks.length;

  return (
    <Card className="flex flex-col p-4 transition-shadow hover:shadow-sm">
      <div className="flex items-start gap-3">
        <TemplateIcon icon={template.icon} color={template.color} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="min-w-0 truncate text-md font-semibold text-fg">{template.name}</h3>
            {template.builtIn ? <Badge size="xs">{tr("Built-in")}</Badge> : null}
          </div>
          <p className="mt-0.5 text-sm text-fg-muted truncate-2">{template.description || "No description"}</p>
        </div>
        {!template.builtIn ? (
          <Menu
            placement="bottom-end"
            trigger={
              <IconButton label={tr("Template actions")} size="xs" className="-mr-1 -mt-1">
                <Ellipsis />
              </IconButton>
            }
          >
            <MenuItem icon={<Trash />} danger onSelect={remove}>
              {tr("Delete")}</MenuItem>
          </Menu>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1">
        {template.sections.length ? (
          template.sections.map((section, index) => (
            <Fragment key={`${section}-${index}`}>
              {index > 0 ? (
                <span aria-hidden className="text-xs text-fg-faint">
                  ›
                </span>
              ) : null}
              <Badge variant="outline" size="xs">
                {section}
              </Badge>
            </Fragment>
          ))
        ) : (
          <span className="text-xs text-fg-faint">{tr("No sections")}</span>
        )}
      </div>
      <p className="mt-2 text-xs text-fg-muted">
        {taskCount} {tr("starter")}{" "}{taskCount === 1 ? tr("task") : "tasks"}
      </p>

      <div className="mt-auto flex items-center gap-2 border-t border-line pt-3 [margin-top:calc(var(--spacing)*4)]">
        <Button variant="primary" size="sm" onClick={use}>
          {tr("Use template")}</Button>
        <Button variant="outline" size="sm" icon={<Eye />} onClick={() => setPreviewOpen(true)}>
          {tr("Preview")}</Button>
      </div>

      {previewOpen ? <TemplatePreviewDialog template={template} onClose={() => setPreviewOpen(false)} onUse={use} /> : null}
    </Card>
  );
}
