"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import { useMemo } from "react";
import { Bell, ChevronDown, FolderPlus, ListPlus, Menu as MenuIcon, PanelLeft, Plus, Search, Settings, LockKeyhole } from "lucide-react";
import { selectCurrentUser, selectUnreadCount } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { Button, IconButton } from "@worker/components/ui/button";
import { Kbd } from "@worker/components/ui/misc";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@worker/components/ui/menu";
import { cn } from "@worker/lib/utils";
import { useRouter } from "@worker/navigation";

export function Topbar() {
  const tr = useT();
  const data = useWorkspaceData();
  const user = selectCurrentUser(data);
  const router = useRouter();
  const unread = useMemo(() => selectUnreadCount(data), [data]);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const setMobileOpen = useUIStore((s) => s.setMobileSidebarOpen);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
  const openCreateTask = useUIStore((s) => s.openCreateTask);
  const openCreateProject = useUIStore((s) => s.openCreateProject);

  return (
    <header className="worker-topbar flex h-topbar shrink-0 items-center gap-2 border-b border-line bg-surface px-3">
      <span className="lg:hidden"><IconButton label={tr("Open menu")} onClick={() => setMobileOpen(true)}>
        <MenuIcon />
      </IconButton></span>
      <span className="hidden lg:inline-flex"><IconButton label={tr("Toggle sidebar")} onClick={toggleSidebar}>
        <PanelLeft />
      </IconButton></span>

      <Menu
        trigger={
          <Button variant="primary" size="sm" className="worker-create-button" icon={<Plus />} iconRight={<ChevronDown />} aria-label={tr("Create")}>
            <span className="hidden sm:inline">{tr("Create")}</span></Button>
        }
      >
        <MenuItem icon={<ListPlus />} onSelect={() => openCreateTask()} shortcut="C">
          {tr("Task")}</MenuItem>
        <MenuItem icon={<FolderPlus />} onSelect={() => openCreateProject()}>
          {tr("Project")}</MenuItem>
      </Menu>

      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className={cn(
          "mx-auto flex h-8 min-w-0 w-full max-w-md items-center gap-2 rounded-md border border-line bg-surface-muted px-2.5 text-sm text-fg-muted transition-colors hover:bg-surface-hover focus-ring",
        )}
        aria-label={tr("Search")}
      >
        <Search className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left"><span className="sm:hidden">{tr("Search")}</span><span className="hidden sm:inline">{tr("Search tasks, projects…")}</span></span>
        <span className="hidden items-center gap-0.5 sm:inline-flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <Link href="/inbox" className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-md text-fg-secondary hover:bg-surface-hover hover:text-fg focus-ring" aria-label={tr("Inbox, {count} unread", { count: unread })}>
        <Bell className="size-4" />
        {unread ? <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary ring-2 ring-surface" /> : null}
      </Link>

      <Menu
        placement="bottom-end"
        trigger={
          <button type="button" className="worker-account-button inline-flex shrink-0 items-center gap-1 rounded-md p-0.5 hover:bg-surface-hover focus-ring" aria-label={tr("Account menu")}>
            <Avatar user={user} size="md" />
            <ChevronDown className="size-3.5 text-fg-faint" />
          </button>
        }
      >
        <MenuLabel>{tr("Signed in as")}</MenuLabel>
        <div className="px-3 pb-1.5">
          <p className="text-base font-medium text-fg">{user.name}</p>
          <p className="text-xs text-fg-muted">{user.email}</p>
        </div>
        <MenuSeparator />
        <div className="flex max-w-xs items-start gap-2 px-3 py-2 text-xs text-fg-muted">
          <LockKeyhole className="mt-0.5 size-3.5 shrink-0" />
          <p>{tr("Private workspace for your EVON account.")}</p>
        </div>
        <MenuItem icon={<Settings />} onSelect={() => router.push("/settings")}>
          {tr("Settings")}
        </MenuItem>
      </Menu>
    </header>
  );
}
