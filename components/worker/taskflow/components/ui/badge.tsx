import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@worker/lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Tailwind bg/text/ring classes, usually from an EnumMeta `badge`. */
  tone?: string;
  /** Tailwind bg class for a leading 6px dot, usually from an EnumMeta `dot`. */
  dot?: string;
  icon?: ReactNode;
  size?: "xs" | "sm";
  /** Neutral outline style when no tone is given. */
  variant?: "soft" | "outline";
}

/** Compact status chip. Keep text short (1–2 words). */
export function Badge({ tone, dot, icon, size = "sm", variant = "soft", className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-sm font-medium ring-1 ring-inset",
        size === "xs" ? "h-4 px-1 text-2xs" : "h-5 px-1.5 text-xs",
        tone ?? (variant === "outline" ? "bg-surface text-fg-secondary ring-line" : "bg-surface-muted text-fg-secondary ring-line-subtle"),
        className,
      )}
      {...rest}
    >
      {dot ? <span aria-hidden className={cn("size-1.5 rounded-full", dot)} /> : null}
      {icon ? <span className="inline-flex [&>svg]:size-3">{icon}</span> : null}
      {children}
    </span>
  );
}

/** Small numeric count, e.g. next to a tab label. */
export function CountBadge({ count, className, active }: { count: number; className?: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-2xs font-medium tabular-nums",
        active ? "bg-primary-soft text-primary" : "bg-surface-muted text-fg-muted",
        className,
      )}
    >
      {count}
    </span>
  );
}
