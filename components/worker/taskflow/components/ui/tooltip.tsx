"use client";

import { cloneElement, isValidElement, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { useFloating, type Placement } from "@worker/hooks/use-floating";
import { composeElementRef } from "@worker/lib/refs";
import { cn } from "@worker/lib/utils";

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement<{
    ref?: Ref<HTMLElement>;
    onMouseEnter?: (e: React.MouseEvent) => void;
    onMouseLeave?: (e: React.MouseEvent) => void;
    onFocus?: (e: React.FocusEvent) => void;
    onBlur?: (e: React.FocusEvent) => void;
  }>;
  placement?: Placement;
  delayMs?: number;
  className?: string;
}

/** Hover/focus tooltip. Children must forward `ref` and mouse/focus handlers. */
export function Tooltip({ content, children, placement = "bottom-start", delayMs = 350, className }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const position = useFloating(anchorRef, floatingRef, open, placement, 6);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), delayMs);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
  };

  if (!isValidElement(children) || !content) return children;
  const { onMouseEnter, onMouseLeave, onFocus, onBlur } = children.props;
  /* eslint-disable react-hooks/refs -- builds a callback ref; nothing is read during render */
  const child = cloneElement(children, {
    ref: composeElementRef(children, anchorRef),
    /* eslint-enable react-hooks/refs */
    onMouseEnter: (e: React.MouseEvent) => {
      onMouseEnter?.(e);
      show();
    },
    onMouseLeave: (e: React.MouseEvent) => {
      onMouseLeave?.(e);
      hide();
    },
    onFocus: (e: React.FocusEvent) => {
      onFocus?.(e);
      show();
    },
    onBlur: (e: React.FocusEvent) => {
      onBlur?.(e);
      hide();
    },
  });

  return (
    <>
      {child}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={floatingRef}
              role="tooltip"
              style={position ? { position: "fixed", top: position.top, left: position.left } : { position: "fixed", visibility: "hidden" }}
              className={cn("z-[70] max-w-xs rounded-md bg-fg px-2 py-1 text-xs text-white shadow-md animate-fade-in", className)}
            >
              {content}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
