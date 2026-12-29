"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import type { ReactNode } from "react";
import { CountBadge } from "@worker/components/ui/badge";
import { cn } from "@worker/lib/utils";

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
  count?: number;
  disabled?: boolean;
}

export interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}

/** Underline tabs for switching content within a page. */
export function Tabs<T extends string>({ items, value, onChange, className, size = "md" }: TabsProps<T>) {
  const tr = useT();
  return (
    <div role="tablist" className={cn("flex items-center gap-1 border-b border-line", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            className={cn(
              "-mb-px inline-flex items-center gap-1.5 border-b-2 px-2.5 font-medium transition-colors focus-ring disabled:opacity-50",
              size === "sm" ? "h-8 text-sm" : "h-9 text-base",
              active ? "border-primary text-fg" : "border-transparent text-fg-muted hover:text-fg hover:border-line-strong",
            )}
          >
            {item.icon ? <span className="inline-flex [&>svg]:size-3.5">{item.icon}</span> : null}
            {tr(item.label)}
            {item.count !== undefined ? <CountBadge count={item.count} active={active} /> : null}
          </button>
        );
      })}
    </div>
  );
}

export interface LinkTabItem {
  href: string;
  label: string;
  icon?: ReactNode;
  count?: number;
}

/** Underline tabs that navigate between routes (e.g. project views). */
export function LinkTabs({ items, current, className, size = "md" }: { items: LinkTabItem[]; current: string; className?: string; size?: "sm" | "md" }) {
  const tr = useT();
  return (
    <nav className={cn("flex items-center gap-1 overflow-x-auto no-scrollbar", className)} aria-label={tr("Views")}>
      {items.map((item) => {
        const active = current === item.href || current.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 font-medium transition-colors focus-ring",
              size === "sm" ? "h-8 text-sm" : "h-9 text-base",
              active ? "border-primary text-fg" : "border-transparent text-fg-muted hover:text-fg hover:border-line-strong",
            )}
          >
            {item.icon ? <span className="inline-flex [&>svg]:size-3.5">{item.icon}</span> : null}
            {tr(item.label)}
            {item.count !== undefined ? <CountBadge count={item.count} active={active} /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export interface SegmentedControlProps<T extends string> {
  items: Array<{ value: T; label?: string; icon?: ReactNode; title?: string }>;
  value: T;
  onChange: (value: T) => void;
  size?: "xs" | "sm";
  className?: string;
}

/** Compact toggle group (e.g. List / Board / Calendar). */
export function SegmentedControl<T extends string>({ items, value, onChange, size = "sm", className }: SegmentedControlProps<T>) {
  const tr = useT();
  return (
    <div role="radiogroup" className={cn("inline-flex items-center rounded-md border border-line bg-surface-muted p-0.5", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={item.title ?? item.label}
            aria-label={item.label ?? item.title}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex items-center gap-1 rounded-sm font-medium transition-colors focus-ring [&>svg]:size-3.5",
              size === "xs" ? "h-5 px-1.5 text-xs" : "h-6 px-2 text-sm",
              active ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg",
            )}
          >
            {item.icon}
            {item.label ? <span>{tr(item.label)}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
