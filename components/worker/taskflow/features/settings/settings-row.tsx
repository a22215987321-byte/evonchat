import type { ReactNode } from "react";
import { cn } from "@worker/lib/utils";

/**
 * Small layout helpers shared by the settings cards: a label column next to
 * a control column. Stack rows inside a `Card` with `divide-y divide-line`.
 */

export interface SettingsRowProps {
  label: ReactNode;
  hint?: ReactNode;
  /** When set, the label becomes a real `<label>` for that control id. */
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export function SettingsRow({ label, hint, htmlFor, children, className }: SettingsRowProps) {
  return (
    <div className={cn("grid gap-2 px-4 py-3 sm:grid-cols-[176px_minmax(0,1fr)] sm:gap-4", className)}>
      <div className="min-w-0 sm:pt-1.5">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block text-sm font-medium text-fg-secondary">
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium text-fg-secondary">{label}</p>
        )}
        {hint ? <p className="mt-0.5 text-xs text-fg-muted">{hint}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Read-only value that lines up vertically with an `h-8` control. */
export function SettingsValue({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex min-h-8 flex-wrap items-center gap-1.5 text-base text-fg", className)}>{children}</div>;
}

/** Neutral chip for identifiers such as a storage backend or a version. */
export function SettingsChip({ children, mono, className }: { children: ReactNode; mono?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-sm border border-line bg-surface-muted px-1.5 text-xs font-medium text-fg-secondary",
        mono && "font-mono",
        className,
      )}
    >
      {children}
    </span>
  );
}
