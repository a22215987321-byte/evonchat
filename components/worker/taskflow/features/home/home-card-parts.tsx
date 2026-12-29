"use client";

import type { KeyboardEvent, ReactNode } from "react";
import Link from "@worker/navigation";
import { ArrowRight } from "lucide-react";
import { cn } from "@worker/lib/utils";
import styles from "./home.module.css";

export function HomeCardHeader({ title, description, action, count, danger }: { title: string; description?: string; action?: ReactNode; count?: number; danger?: boolean }) {
  return <div className={styles.cardHeader}>
    <div className="min-w-0 flex-1">
      <h2 className={cn(styles.cardHeading, danger && "text-danger")}>{title}{count !== undefined ? <HeaderCount count={count} tone={danger ? "danger" : "neutral"} /> : null}</h2>
      {description ? <p className={styles.cardDescription}>{description}</p> : null}
    </div>
    {action ? <div className="flex shrink-0 items-center">{action}</div> : null}
  </div>;
}

/**
 * Small pieces shared by every Home card so rows, counts and links look the
 * same across the dashboard.
 */

/** Dense 36px list row with hover + inset focus ring (safe inside rounded cards). */
export const ROW_CLASS =
  "group relative flex h-9 items-center gap-2.5 border-b border-line-subtle px-4 text-base outline-none transition-colors last:border-b-0 hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

/** Activates a `role="button"` row from the keyboard without hijacking nested controls. */
export function rowKeyHandler(activate: () => void) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  };
}

/** Right-side count for a CardHeader. `tone="danger"` turns it red. */
export function HeaderCount({ count, tone = "neutral", label }: { count: number; tone?: "neutral" | "danger"; label?: string }) {
  return (
    <span
      aria-label={label}
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums",
        tone === "danger" && count > 0 ? "bg-danger-soft text-danger" : "bg-surface-muted text-fg-muted",
      )}
    >
      {count}
    </span>
  );
}

/** Right-side text link for a CardHeader. */
export function HeaderLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-7 items-center gap-1 rounded-sm text-sm font-medium text-primary hover:underline focus-ring">
      {children}
    </Link>
  );
}

/** Count + link combo for headers that show both. */
export function HeaderCountLink({ count, href, children }: { count: number; href: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <HeaderCount count={count} />
      <HeaderLink href={href}>{children}</HeaderLink>
    </span>
  );
}

/** Full-width footer link at the bottom of a card. */
export function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-10 items-center justify-center gap-1 rounded-b-xl border-t border-line-subtle text-sm font-medium text-fg-secondary outline-none transition-colors hover:bg-surface-hover hover:text-fg focus-visible:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
    >
      {children}
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

/** Wraps a card's rows so hover backgrounds respect the rounded corners. */
export function CardList({ children, className, ...rest }: { children: ReactNode; className?: string; role?: string; "aria-label"?: string }) {
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-b-xl", className)} {...rest}>
      {children}
    </div>
  );
}

/** Subtle group heading inside a list (e.g. "Tomorrow"). */
export function GroupHeading({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <div className="flex h-8 items-center gap-2 border-b border-line-subtle bg-surface-muted/60 px-4 text-sm font-medium text-fg-secondary">
      <span className="truncate">{children}</span>
      {count !== undefined ? <span className="text-fg-faint tabular-nums">{count}</span> : null}
    </div>
  );
}
