import type { ReactNode } from "react";
import { cn } from "@worker/lib/utils";

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /** Right-aligned controls (buttons, view switchers). */
  actions?: ReactNode;
  /** Second row, usually `LinkTabs` or a toolbar. */
  tabs?: ReactNode;
  /** Small text above the title (e.g. "Projects"). */
  eyebrow?: ReactNode;
  className?: string;
  /** Remove the bottom border when the page body starts with its own toolbar. */
  flush?: boolean;
}

/**
 * Sticky page header shared by every top-level view. Title row is 56px;
 * an optional tabs/toolbar row sits below it.
 */
export function PageHeader({ title, description, icon, actions, tabs, eyebrow, className, flush }: PageHeaderProps) {
  return (
    <div className={cn("worker-page-header sticky top-0 z-20 shrink-0 bg-surface", !flush && "border-b border-line", className)}>
      <div className="worker-page-heading flex min-h-14 items-center gap-3 px-6 py-2.5">
        {icon ? <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-fg-secondary [&>svg]:size-4">{icon}</span> : null}
        <div className="min-w-0 flex-1">
          {eyebrow ? <p className="text-2xs font-medium uppercase tracking-wide text-fg-faint">{eyebrow}</p> : null}
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="min-w-0 truncate text-lg font-semibold leading-6 text-fg">{title}</h1>
          </div>
          {description ? <p className="truncate text-sm text-fg-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      {tabs ? <div className="px-6">{tabs}</div> : null}
    </div>
  );
}

/** Standard page body padding. */
export function PageBody({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <div className={cn("worker-page-body min-w-0", padded && "px-6 py-4", className)}>{children}</div>;
}

/** Toolbar row for filters/sort/group controls under a header. */
export function Toolbar({ children, className, right }: { children?: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <div className={cn("worker-toolbar flex min-h-10 items-center gap-2 border-b border-line bg-surface px-6 py-1.5", className)}>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">{children}</div>
      {right ? <div className="flex shrink-0 items-center gap-1.5">{right}</div> : null}
    </div>
  );
}
