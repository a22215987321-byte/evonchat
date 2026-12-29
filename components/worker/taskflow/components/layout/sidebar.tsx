"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import { usePathname } from "@worker/navigation";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  Blocks,
  ChevronsLeft,
  CircleCheck,
  FolderKanban,
  House,
  Inbox,
  Settings,
  Star,
  X,
  Zap,
} from "lucide-react";
import { APP } from "@worker/lib/app-config";
import { selectCurrentUser, selectFavoriteProjects, selectUnreadCount } from "@worker/lib/selectors";
import { useWorkspaceData } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { Avatar } from "@worker/components/ui/avatar";
import { IconButton } from "@worker/components/ui/button";
import { Tooltip } from "@worker/components/ui/tooltip";
import { cn } from "@worker/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

function NavLink({ item, collapsed, active, onNavigate }: { item: NavItem; collapsed: boolean; active: boolean; onNavigate?: () => void }) {
  const tr = useT();
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-7 items-center gap-2 rounded-md px-2 text-base transition-colors focus-ring",
        active ? "bg-surface-active font-medium text-fg" : "text-fg-secondary hover:bg-surface-hover hover:text-fg",
        collapsed && "justify-center px-0",
      )}
    >
      <span className={cn("inline-flex shrink-0 [&>svg]:size-4", active ? "text-fg" : "text-fg-muted group-hover:text-fg")}>{item.icon}</span>
      {!collapsed ? <span className="min-w-0 flex-1 truncate">{tr(item.label)}</span> : null}
      {!collapsed && item.badge ? (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs font-semibold text-white tabular-nums">
          {item.badge > 99 ? "99+" : item.badge}
        </span>
      ) : null}
      {collapsed && item.badge ? <span className="absolute right-2 top-1 size-1.5 rounded-full bg-primary" /> : null}
    </Link>
  );
  return collapsed ? (
    <Tooltip content={tr(item.label)} placement="right-start">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

function NavGroup({ title, collapsed, children }: { title: string; collapsed: boolean; children: ReactNode }) {
  const tr = useT();
  return (
    <div className="flex flex-col gap-0.5">
      {!collapsed ? <p className="mb-1 mt-3 px-2 text-2xs font-semibold uppercase tracking-wider text-fg-faint">{tr(title)}</p> : <div className="my-2 border-t border-line" />}
      {children}
    </div>
  );
}

export function Sidebar() {
  const tr = useT();
  const pathname = usePathname();
  const data = useWorkspaceData();
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const mobileOpen = useUIStore((s) => s.mobileSidebarOpen);
  const setMobileOpen = useUIStore((s) => s.setMobileSidebarOpen);
  const unread = useMemo(() => selectUnreadCount(data), [data]);
  const favorites = useMemo(() => selectFavoriteProjects(data), [data]);
  const user = selectCurrentUser(data);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const drawer = drawerRef.current;
    const focusable = () => Array.from(drawer?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]') ?? []).filter((el) => el.offsetParent !== null);
    const frame = requestAnimationFrame(() => focusable()[0]?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setMobileOpen(false); }
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [mobileOpen, setMobileOpen]);

  const work: NavItem[] = [
    { href: "/home", label: "Home", icon: <House /> },
    { href: "/inbox", label: "Inbox", icon: <Inbox />, badge: unread },
    { href: "/my-tasks", label: "My Tasks", icon: <CircleCheck /> },
    { href: "/projects", label: "Projects", icon: <FolderKanban /> },
  ];
  const workflow: NavItem[] = [
    { href: "/automations", label: "Automations", icon: <Zap /> },
    { href: "/templates", label: "Project Templates", icon: <Blocks /> },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const closeMobile = () => setMobileOpen(false);

  const content = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-topbar shrink-0 items-center border-b border-line", isCollapsed ? "justify-center px-0" : "gap-2 px-3")}>
        <Link href="/home" className="flex min-w-0 items-center gap-2 focus-ring rounded-md" onClick={closeMobile}>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-2xs font-bold text-white">{APP.shortName}</span>
          {!isCollapsed ? (
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold leading-4 text-fg">{APP.name}</span>
              <span className="block truncate text-2xs leading-3 text-fg-muted">{data.workspaceName}</span>
            </span>
          ) : null}
        </Link>
        {!isCollapsed ? (
          <>
            <IconButton label={tr("Collapse sidebar")} size="xs" className="ml-auto hidden text-fg-faint lg:inline-flex" onClick={toggleSidebar}>
              <ChevronsLeft />
            </IconButton>
            <IconButton label={tr("Close menu")} size="xs" className="ml-auto lg:hidden" onClick={closeMobile}>
              <X />
            </IconButton>
          </>
        ) : null}
      </div>

      <nav className={cn("flex-1 overflow-y-auto py-2", isCollapsed ? "px-2" : "px-2")} aria-label={tr("Main")}>
        <NavGroup title={tr("Work")} collapsed={isCollapsed}>
          {work.map((item) => (
            <NavLink key={item.href} item={item} collapsed={isCollapsed} active={isActive(item.href)} onNavigate={closeMobile} />
          ))}
        </NavGroup>
        <NavGroup title={tr("Workflow")} collapsed={isCollapsed}>
          {workflow.map((item) => (
            <NavLink key={item.href} item={item} collapsed={isCollapsed} active={isActive(item.href)} onNavigate={closeMobile} />
          ))}
        </NavGroup>
        {favorites.length && !isCollapsed ? (
          <NavGroup title={tr("Starred")} collapsed={false}>
            {favorites.map((project) => {
              const active = pathname.startsWith(`/projects/${project.id}`);
              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}/list`}
                  onClick={closeMobile}
                  className={cn(
                    "flex h-7 items-center gap-2 rounded-md px-2 text-base transition-colors focus-ring",
                    active ? "bg-surface-active font-medium text-fg" : "text-fg-secondary hover:bg-surface-hover hover:text-fg",
                  )}
                >
                  <span aria-hidden className="ml-0.5 size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: project.color }} />
                  <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  <Star className="size-3 shrink-0 fill-current text-warning" aria-hidden />
                </Link>
              );
            })}
          </NavGroup>
        ) : null}
      </nav>

      <div className={cn("shrink-0 border-t border-line p-2", isCollapsed && "flex flex-col items-center gap-1")}>
        <NavLink item={{ href: "/settings", label: "Settings", icon: <Settings /> }} collapsed={isCollapsed} active={isActive("/settings")} onNavigate={closeMobile} />
        <Link
          href="/settings"
          onClick={closeMobile}
          className={cn("mt-1 flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface-hover focus-ring", isCollapsed && "justify-center px-0")}
          title={user.name}
        >
          <Avatar user={user} size="md" />
          {!isCollapsed ? (
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium leading-4 text-fg">{user.name}</span>
              <span className="block truncate text-2xs leading-3 text-fg-muted">{user.title ? tr(user.title) : user.email}</span>
            </span>
          ) : null}
        </Link>
        {isCollapsed ? (
          <IconButton label={tr("Expand sidebar")} size="xs" className="text-fg-faint" onClick={toggleSidebar}>
            <ChevronsLeft className="rotate-180" />
          </IconButton>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          "relative hidden h-full shrink-0 border-r border-line bg-sidebar transition-[width] duration-150 lg:block",
          collapsed ? "w-sidebar-collapsed" : "w-sidebar",
        )}
      >
        {content(collapsed)}
      </aside>
      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="worker-drawer fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={tr("Main")}>
          <div className="absolute inset-0 bg-overlay animate-fade-in" onClick={closeMobile} aria-hidden />
          <aside ref={drawerRef} className="absolute inset-y-0 left-0 w-sidebar max-w-[88vw] bg-sidebar shadow-lg animate-slide-in-right">{content(false)}</aside>
        </div>
      ) : null}
    </>
  );
}
