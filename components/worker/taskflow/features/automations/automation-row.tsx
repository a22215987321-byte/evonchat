"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo } from "react";
import { Copy, Ellipsis, Pencil, Trash } from "lucide-react";
import type { Automation } from "@worker/types";
import { formatTimeAgo } from "@worker/lib/dates";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast, useUIStore } from "@worker/store/ui-store";
import { IconButton } from "@worker/components/ui/button";
import { Switch } from "@worker/components/ui/checkbox";
import { Menu, MenuItem, MenuSeparator } from "@worker/components/ui/menu";
import { cn } from "@worker/lib/utils";
import { describeAutomation } from "@worker/features/automations/describe-automation";

function runLabel(rule: Automation): string {
  if (rule.runCount === 0 || !rule.lastRunAt) return "Never run";
  const times = rule.runCount === 1 ? "once" : `${rule.runCount} times`;
  return `Ran ${times} · last run ${formatTimeAgo(rule.lastRunAt)}`;
}

/** One rule in the Automations list: enabled switch, name + summary, run stats, actions menu. */
export function AutomationRow({ rule, onEdit }: { rule: Automation; onEdit: () => void }) {
  const tr = useT();
  const data = useWorkspaceData();
  const toggleAutomation = useWorkspaceStore((s) => s.toggleAutomation);
  const createAutomation = useWorkspaceStore((s) => s.createAutomation);
  const deleteAutomation = useWorkspaceStore((s) => s.deleteAutomation);
  const confirm = useUIStore((s) => s.confirm);
  const summary = useMemo(() => describeAutomation(rule, data), [rule, data]);

  const toggle = () => {
    if (toggleAutomation(rule.id).error) return;
    toast.info(rule.enabled ? "Rule paused" : "Rule enabled", rule.name);
  };

  const duplicate = () => {
    const { result } = createAutomation({
      name: `${rule.name} (copy)`,
      projectId: rule.projectId,
      enabled: rule.enabled,
      trigger: { ...rule.trigger },
      conditions: rule.conditions.map((c) => ({ ...c })),
      actions: rule.actions.map((a) => ({ ...a })),
    });
    if (result) toast.success("Rule duplicated", result.name);
    else toast.error("Couldn't duplicate the rule");
  };

  const remove = async () => {
    const ok = await confirm({
      title: tr('Delete "{name}"?', { name: rule.name }),
      description: "The rule and its run history are removed. Tasks it already changed stay as they are.",
      confirmLabel: "Delete rule",
      danger: true,
    });
    if (!ok) return;
    if (deleteAutomation(rule.id).error) return;
    toast.success("Rule deleted", rule.name);
  };

  return (
    <div className="group flex h-14 items-center gap-3 border-b border-line px-4 transition-colors last:border-b-0 hover:bg-surface-hover">
      <Switch size="sm" checked={rule.enabled} onChange={toggle} label={rule.enabled ? `Pause ${rule.name}` : `Enable ${rule.name}`} />
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 rounded-sm text-left focus-ring" title={tr("Edit rule")}>
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("truncate font-medium", rule.enabled ? "text-fg" : "text-fg-muted")}>{rule.name}</span>
          {!rule.enabled ? (
            <span className="shrink-0 rounded-sm bg-surface-muted px-1.5 py-px text-2xs font-medium uppercase tracking-wide text-fg-muted">{tr("Paused")}</span>
          ) : null}
        </span>
        <span className="block truncate text-sm text-fg-muted">{summary}</span>
      </button>
      <span className="hidden shrink-0 whitespace-nowrap text-xs tabular-nums text-fg-muted sm:inline">{runLabel(rule)}</span>
      <Menu
        placement="bottom-end"
        trigger={
          <IconButton label={tr("Rule actions")} size="sm">
            <Ellipsis />
          </IconButton>
        }
      >
        <MenuItem icon={<Pencil />} onSelect={onEdit}>
          {tr("Edit")}</MenuItem>
        <MenuItem icon={<Copy />} onSelect={duplicate}>
          {tr("Duplicate")}</MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Trash />} danger onSelect={() => void remove()}>
          {tr("Delete")}</MenuItem>
      </Menu>
    </div>
  );
}
