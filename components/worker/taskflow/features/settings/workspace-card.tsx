"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState } from "react";
import type { ID, User } from "@worker/types";
import { APP } from "@worker/lib/app-config";
import { selectUsers } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { Button } from "@worker/components/ui/button";
import { Input } from "@worker/components/ui/input";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { Card, CardHeader } from "@worker/components/ui/misc";
import { SettingsRow } from "@worker/features/settings/settings-row";

const NAME_MAX_LENGTH = 60;

export function WorkspaceCard() {
  const tr = useT();
  const data = useWorkspaceData();
  const renameWorkspace = useWorkspaceStore((s) => s.renameWorkspace);
  const setCurrentUser = useWorkspaceStore((s) => s.setCurrentUser);
  const currentUser: User | undefined = data.users[data.currentUserId];
  const users = useMemo(() => selectUsers(data), [data]);
  const userOptions = useMemo<DropdownOption<ID>[]>(
    () =>
      users.map((user) => ({
        value: user.id,
        label: user.name,
        description: tr(user.title),
        icon: <Avatar user={user} size="xs" />,
      })),
    [tr, users],
  );

  const saveName = (name: string) => {
    renameWorkspace(name);
    toast.success("Workspace renamed", name);
  };

  const switchUser = (userId: ID) => {
    if (userId === data.currentUserId) return;
    const user = data.users[userId];
    if (!user) return;
    setCurrentUser(userId);
    toast.info("Switched user", tr("You are now browsing as {name}.", { name: user.name }));
  };

  return (
    <Card id="workspace" className="scroll-mt-20">
      <CardHeader title={tr("Workspace")} description={tr("Name, product and the user you are browsing as.")} />
      <div className="divide-y divide-line">
        <SettingsRow label={tr("Workspace name")} hint={tr("Shown in the sidebar and page titles.")} htmlFor="workspace-name">
          {/* Keyed on the stored name so the draft resets after a save or an import. */}
          <WorkspaceNameForm key={data.workspaceName} initial={data.workspaceName} onSave={saveName} />
        </SettingsRow>

        <SettingsRow label={tr("Product name")} hint={tr("Configured in src/lib/app-config.ts")} htmlFor="product-name">
          <Input id="product-name" value={APP.name} readOnly className="max-w-xs bg-surface-muted text-fg-muted" />
        </SettingsRow>

        <SettingsRow label={tr("Current user")} hint={tr("My Tasks, notifications and approvals are scoped to this user.")}>
          {currentUser ? (
            <div className="flex items-center gap-3">
              <Avatar user={currentUser} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-medium text-fg">{currentUser.name}</p>
                <p className="truncate text-xs text-fg-muted">{currentUser.email}</p>
                {currentUser.title ? <p className="truncate text-xs text-fg-muted">{tr(currentUser.title)}</p> : null}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Avatar user={null} size="lg" fallback="icon" title={tr("No user")} />
              <p className="text-sm text-fg-muted">{tr("No user selected.")}</p>
            </div>
          )}
        </SettingsRow>

        <SettingsRow label={tr("Switch user (demo)")} hint={tr("Preview the workspace as another team member.")}>
          <div className="max-w-xs">
            <DropdownSelect<ID>
              value={currentUser ? data.currentUserId : null}
              options={userOptions}
              onChange={switchUser}
              size="md"
              fullWidth
              label={tr("Switch user")}
              placeholder={tr("Choose a user")}
              disabled={userOptions.length === 0}
            />
          </div>
          <p className="mt-2 text-xs text-fg-faint">{tr("User editing is not available in this version.")}</p>
        </SettingsRow>
      </div>
    </Card>
  );
}

function WorkspaceNameForm({ initial, onSave }: { initial: string; onSave: (name: string) => void }) {
  const tr = useT();
  const [name, setName] = useState(initial);
  const trimmed = name.trim();
  const dirty = trimmed !== initial;
  const empty = trimmed.length === 0;
  const canSave = dirty && !empty;

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) onSave(trimmed);
      }}
    >
      <Input
        id="workspace-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={NAME_MAX_LENGTH}
        placeholder={tr("Workspace name")}
        autoComplete="off"
        invalid={dirty && empty}
        className="max-w-xs"
      />
      <Button type="submit" variant="primary" size="md" disabled={!canSave}>
        {tr("Save")}</Button>
      {dirty ? (
        <Button type="button" variant="ghost" size="md" onClick={() => setName(initial)}>
          {tr("Cancel")}</Button>
      ) : null}
      {dirty && empty ? <p className="basis-full text-xs text-danger">{tr("The workspace name cannot be empty.")}</p> : null}
    </form>
  );
}
