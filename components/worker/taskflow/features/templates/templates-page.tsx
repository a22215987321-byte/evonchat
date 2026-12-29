"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState } from "react";
import { Blocks, Info, Plus } from "lucide-react";
import { selectTemplates } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { PageBody, PageHeader } from "@worker/components/layout/page-header";
import { Button } from "@worker/components/ui/button";
import { Card, EmptyState } from "@worker/components/ui/misc";
import { TemplateCard } from "@worker/features/templates/template-card";
import { TemplateDialog } from "@worker/features/templates/template-dialog";

export function TemplatesPage() {
  const tr = useT();
  const data = useWorkspaceData();
  const templates = useMemo(() => selectTemplates(data), [data]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const customCount = templates.filter((t) => !t.builtIn).length;

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        title={tr("Project Templates")}
        icon={<Blocks />}
        description={tr("Start projects faster with reusable sections and starter tasks.")}
        actions={
          <Button variant="primary" size="sm" icon={<Plus />} onClick={() => setDialogOpen(true)}>
            {tr("New template")}</Button>
        }
      />
      <PageBody className="flex flex-col gap-4">
        <Card className="flex items-start gap-2.5 bg-surface-muted px-4 py-2.5">
          <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
          <p className="text-sm text-fg-secondary">
            {tr("Tip: any project&apos;s ⋯ menu has &quot;Save as template&quot; to turn its sections into a template.")}</p>
        </Card>

        {templates.length ? (
          <>
            <p className="text-xs text-fg-muted">
              {templates.length - customCount} {tr("built-in ·")}{" "}{customCount} {tr("custom")}</p>
            <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,300px),1fr))" }}>
              {templates.map((template) => (
                <TemplateCard key={template.id} template={template} />
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            icon={<Blocks />}
            title={tr("No templates yet")}
            description={tr("Create a template to reuse a set of sections and starter tasks for new projects.")}
            action={
              <Button variant="primary" icon={<Plus />} onClick={() => setDialogOpen(true)}>
                {tr("New template")}</Button>
            }
          />
        )}
      </PageBody>
      {dialogOpen ? <TemplateDialog onClose={() => setDialogOpen(false)} /> : null}
    </div>
  );
}
