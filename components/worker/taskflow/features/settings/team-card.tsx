"use client";

import { BarChart3, Clapperboard, Megaphone, Scissors, type LucideIcon } from "lucide-react";
import { Avatar } from "@worker/components/ui/avatar";
import { Card, CardHeader } from "@worker/components/ui/misc";
import { useT } from "@worker/lib/i18n";
import { YOUTUBE_TEAM_GROUPS, type TeamRoleGroup } from "@worker/lib/team-roles";
import { cn } from "@worker/lib/utils";
import { useWorkspaceData } from "@worker/store/workspace-store";
import type { User } from "@worker/types";

const GROUP_VISUALS: Record<TeamRoleGroup["id"], { icon: LucideIcon; iconClass: string }> = {
  strategy: { icon: BarChart3, iconClass: "bg-primary-soft text-primary" },
  creative: { icon: Clapperboard, iconClass: "bg-info-soft text-info" },
  post: { icon: Scissors, iconClass: "bg-warning-soft text-warning" },
  growth: { icon: Megaphone, iconClass: "bg-success-soft text-success" },
};

export function TeamCard() {
  const tr = useT();
  const data = useWorkspaceData();
  const groups = YOUTUBE_TEAM_GROUPS.map((group) => ({
    ...group,
    members: group.userIds.map((id) => data.users[id]).filter((user): user is User => Boolean(user)),
  })).filter((group) => group.members.length > 0);
  const roleCount = groups.reduce((total, group) => total + group.members.length, 0);

  return (
    <Card id="team" className="scroll-mt-20">
      <CardHeader
        title={tr("YouTube production team")}
        description={tr("A complete channel team, organised around the work from strategy to growth.")}
        action={
          <span className="inline-flex h-6 items-center rounded-md border border-line bg-surface-muted px-2 text-xs font-medium text-fg-secondary tabular-nums">
            {tr("{count} roles", { count: roleCount })} · {tr("{count} groups", { count: groups.length })}
          </span>
        }
      />

      <div className="divide-y divide-line">
        {groups.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm font-medium text-fg">{tr("No YouTube team roles in this workspace")}</p>
            <p className="mt-1 text-xs text-fg-muted">{tr("Import or restore the demo workspace to view the production team.")}</p>
          </div>
        ) : null}
        {groups.map((group) => {
          const visual = GROUP_VISUALS[group.id];
          const Icon = visual.icon;

          return (
            <section key={group.id} aria-labelledby={`team-group-${group.id}`} className="grid gap-3 px-4 py-4 sm:grid-cols-[176px_minmax(0,1fr)] sm:gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md [&>svg]:size-4", visual.iconClass)} aria-hidden>
                    <Icon />
                  </span>
                  <h4 id={`team-group-${group.id}`} className="text-sm font-semibold text-fg">
                    {tr(group.label)}
                  </h4>
                </div>
                <p className="mt-1.5 text-xs leading-4 text-fg-muted">{tr(group.description)}</p>
              </div>

              <ul className="grid min-w-0 gap-2 md:grid-cols-2">
                {group.members.map((user) => (
                  <li key={user.id} className="flex min-w-0 items-center gap-2.5 rounded-md border border-line bg-surface px-3 py-2.5 transition-colors hover:bg-surface-hover">
                    <Avatar user={user} size="lg" />
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium text-fg">{user.name}</p>
                      <p className="truncate text-xs text-fg-muted" title={tr(user.title)}>
                        {tr(user.title)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Card>
  );
}
