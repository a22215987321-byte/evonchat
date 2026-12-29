"use client";

import type { ReactNode } from "react";
import type { AutomationExecution } from "@worker/types";
import { cn } from "@worker/lib/utils";

/** Toast description such as "2 automations ran"; `undefined` when nothing fired. */
export function automationSummary(executions: AutomationExecution[]): string | undefined {
  if (!executions.length) return undefined;
  return `${executions.length} automation${executions.length > 1 ? "s" : ""} ran`;
}

/**
 * Small layout helpers shared by every section of the task details panel so
 * headings, paddings and field rows stay identical from top to bottom.
 */

/** A vertical block of the panel: 20px horizontal padding, top divider. */
export function PanelSection({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("border-t border-line px-5 py-4", className)}>
      {children}
    </section>
  );
}

/** Uppercase section heading with an optional count and right-aligned action. */
export function SectionHeading({
  children,
  count,
  action,
  className,
}: {
  children: ReactNode;
  count?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-2 flex min-h-6 items-center gap-2", className)}>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-faint">{children}</h3>
      {count !== undefined ? <span className="text-xs tabular-nums text-fg-faint">{count}</span> : null}
      {action ? <div className="ml-auto flex items-center gap-1">{action}</div> : null}
    </div>
  );
}

/** Label (112px) + value row used by the fields grid and custom fields. */
export function FieldRow({
  label,
  children,
  align = "center",
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  /** `start` for multi-line values such as the dependency list. */
  align?: "center" | "start";
  className?: string;
}) {
  return (
    <div className={cn("worker-field-row flex min-h-8 gap-2", align === "center" ? "items-center" : "items-start", className)}>
      <span className={cn("w-28 shrink-0 text-sm text-fg-muted", align === "start" && "pt-1.5")}>{label}</span>
      <div className={cn("flex min-w-0 flex-1 items-center", align === "start" && "min-h-8 flex-col items-stretch justify-center")}>{children}</div>
    </div>
  );
}
