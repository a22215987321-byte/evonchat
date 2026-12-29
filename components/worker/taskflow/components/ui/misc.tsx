import type { HTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@worker/lib/utils";

export function Spinner({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const dim = size === "sm" ? "size-3.5" : size === "lg" ? "size-6" : "size-4";
  return <LoaderCircle className={cn("animate-spin text-fg-muted", dim, className)} aria-label="Loading" role="status" />;
}

export function Skeleton({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("animate-pulse rounded-sm bg-surface-muted", className)} aria-hidden {...rest} />;
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-line bg-surface px-1 font-sans text-2xs font-medium text-fg-muted shadow-xs",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function Divider({ className, vertical }: { className?: string; vertical?: boolean }) {
  return vertical ? (
    <span aria-hidden className={cn("mx-1 inline-block h-4 w-px self-center bg-line", className)} />
  ) : (
    <hr className={cn("my-2 border-0 border-t border-line", className)} />
  );
}

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  size?: "sm" | "md";
}

/** Centered placeholder for empty lists and views. */
export function EmptyState({ icon, title, description, action, className, size = "md" }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", size === "sm" ? "px-4 py-8" : "px-6 py-16", className)}>
      {icon ? (
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-fg-muted [&>svg]:size-5">
          {icon}
        </div>
      ) : null}
      <p className={cn("font-medium text-fg", size === "sm" ? "text-base" : "text-md")}>{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-fg-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export interface ProgressBarProps {
  value: number;
  className?: string;
  /** Tailwind bg class for the filled part. */
  tone?: string;
  size?: "xs" | "sm";
}

export function ProgressBar({ value, className, tone = "bg-primary", size = "xs" }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("w-full overflow-hidden rounded-full bg-surface-active", size === "xs" ? "h-1" : "h-1.5", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-300", tone)} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-lg border border-line bg-surface", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 border-b border-line px-4 py-2.5", className)}>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        {description ? <p className="text-xs text-fg-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/** Colored 8px dot used for projects and enum values. */
export function Dot({ color, className }: { color?: string; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", className)} style={color ? { backgroundColor: color } : undefined} />;
}
