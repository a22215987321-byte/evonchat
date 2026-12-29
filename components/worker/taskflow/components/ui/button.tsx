"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@worker/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "danger-ghost" | "link";
export type ButtonSize = "xs" | "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover active:bg-primary-active shadow-xs border border-transparent",
  secondary: "bg-surface-muted text-fg hover:bg-surface-hover active:bg-surface-active border border-transparent",
  outline: "bg-surface text-fg border border-line hover:bg-surface-hover active:bg-surface-active shadow-xs",
  ghost: "bg-transparent text-fg-secondary hover:bg-surface-hover hover:text-fg active:bg-surface-active border border-transparent",
  danger: "bg-danger text-white hover:bg-danger-hover border border-transparent shadow-xs",
  "danger-ghost": "bg-transparent text-danger hover:bg-danger-soft border border-transparent",
  link: "bg-transparent text-primary hover:underline border border-transparent px-0",
};

const SIZE: Record<ButtonSize, string> = {
  xs: "h-6 px-2 text-xs gap-1 rounded-sm",
  sm: "h-7 px-2.5 text-sm gap-1.5 rounded-md",
  md: "h-8 px-3 text-base gap-2 rounded-md",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "sm", loading = false, icon, iconRight, fullWidth, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center font-medium whitespace-nowrap select-none transition-colors duration-100 focus-ring",
        "disabled:opacity-50 disabled:pointer-events-none",
        VARIANT[variant],
        SIZE[size],
        fullWidth && "w-full",
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : icon ? <span className="inline-flex shrink-0 [&>svg]:size-3.5">{icon}</span> : null}
      {children}
      {iconRight ? <span className="inline-flex shrink-0 [&>svg]:size-3.5">{iconRight}</span> : null}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: ButtonSize;
  variant?: "ghost" | "outline" | "primary" | "danger-ghost";
  active?: boolean;
  loading?: boolean;
}

const ICON_SIZE: Record<ButtonSize, string> = {
  xs: "size-6 rounded-sm [&>svg]:size-3.5",
  sm: "size-7 rounded-md [&>svg]:size-4",
  md: "size-8 rounded-md [&>svg]:size-4",
};

/** Square icon-only button; `label` is used for the accessible name and native tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = "sm", variant = "ghost", active, loading, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center shrink-0 transition-colors duration-100 focus-ring disabled:opacity-50 disabled:pointer-events-none",
        VARIANT[variant],
        ICON_SIZE[size],
        active && "bg-surface-active text-fg",
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : children}
    </button>
  );
});
