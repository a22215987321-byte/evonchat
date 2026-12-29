"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, type TextareaHTMLAttributes } from "react";
import { cn } from "@worker/lib/utils";

export interface AutoTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  minRows?: number;
}

/**
 * Borderless, auto-growing textarea used by the description editor and the
 * comment composer. Shows a border only while hovered/focused so it reads as
 * plain text until the user interacts with it.
 */
export const AutoTextarea = forwardRef<HTMLTextAreaElement, AutoTextareaProps>(function AutoTextarea(
  { minRows = 2, className, value, onInput, ...rest },
  ref,
) {
  const innerRef = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => innerRef.current as HTMLTextAreaElement);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={innerRef}
      rows={minRows}
      value={value}
      onInput={(event) => {
        const el = event.currentTarget;
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
        onInput?.(event);
      }}
      className={cn(
        "block w-full resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-2 py-1.5 text-base leading-5 text-fg",
        "placeholder:text-fg-faint transition-colors hover:border-line focus:border-primary focus:bg-surface focus:outline-none focus:shadow-[0_0_0_3px_rgba(67,97,238,0.18)]",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...rest}
    />
  );
});
