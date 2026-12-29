"use client";

import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "@worker/lib/utils";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  indeterminate?: boolean;
  label?: string;
  size?: "sm" | "md";
}

/** Square checkbox for forms and bulk selection. Use `TaskCheckbox` for completing tasks. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { indeterminate, label, size = "md", className, checked, disabled, ...rest },
  ref,
) {
  const box = size === "sm" ? "size-3.5 [&>svg]:size-2.5" : "size-4 [&>svg]:size-3";
  return (
    <label className={cn("inline-flex items-center gap-2 select-none", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer", className)}>
      <span className="relative inline-flex">
        <input ref={ref} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} {...rest} />
        <span
          aria-hidden
          className={cn(
            "inline-flex items-center justify-center rounded-xs border border-line-strong bg-surface text-white transition-colors",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40",
            (checked || indeterminate) && "border-primary bg-primary",
            box,
          )}
        >
          {indeterminate ? <Minus strokeWidth={3} /> : checked ? <Check strokeWidth={3} /> : null}
        </span>
      </span>
      {label ? <span className="text-base text-fg">{label}</span> : null}
    </label>
  );
});

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  size?: "sm" | "md";
}

/** Toggle switch for on/off settings (e.g. automation enabled). */
export function Switch({ checked, onChange, label, size = "md", className, disabled, ...rest }: SwitchProps) {
  const track = size === "sm" ? "h-4 w-7" : "h-5 w-9";
  const knob = size === "sm" ? "size-3 translate-x-0.5" : "size-4 translate-x-0.5";
  const knobOn = size === "sm" ? "translate-x-3.5" : "translate-x-4.5";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full border border-transparent transition-colors focus-ring",
        checked ? "bg-primary" : "bg-line-strong",
        disabled && "opacity-50 cursor-not-allowed",
        track,
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden
        className={cn("inline-block rounded-full bg-white shadow-sm transition-transform", knob, checked && knobOn)}
      />
    </button>
  );
}
