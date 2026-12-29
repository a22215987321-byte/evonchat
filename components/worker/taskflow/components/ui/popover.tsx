"use client";

import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import { createPortal } from "react-dom";
import { useFloating, type Placement } from "@worker/hooks/use-floating";
import { useClickOutside } from "@worker/hooks";
import { composeElementRef } from "@worker/lib/refs";
import { cn } from "@worker/lib/utils";

export interface PopoverProps {
  /** Element that toggles the popover. Must accept `ref` and `onClick`. */
  trigger: ReactElement<{ ref?: Ref<HTMLElement>; onClick?: (e: React.MouseEvent) => void; "aria-expanded"?: boolean; "aria-haspopup"?: boolean | "dialog" | "menu" }>;
  children: ReactNode | ((close: () => void) => ReactNode);
  placement?: Placement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  /** Width in px, or "trigger" to match the trigger width. */
  width?: number | "trigger";
  role?: "dialog" | "menu" | "listbox";
  /** Close when focus leaves the popover via Tab. */
  closeOnBlur?: boolean;
}

/**
 * Anchored floating surface rendered in a portal. Controlled or
 * uncontrolled. Closes on outside click and Escape.
 */
export function Popover({ trigger, children, placement = "bottom-start", open: controlledOpen, onOpenChange, className, width, role = "dialog", closeOnBlur }: PopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );
  const anchorRef = useRef<HTMLElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const position = useFloating(anchorRef, floatingRef, open, placement);
  const id = useId();

  useClickOutside([anchorRef, floatingRef], () => setOpen(false), open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        anchorRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const close = useCallback(() => setOpen(false), [setOpen]);

  const originalOnClick = trigger.props.onClick;
  const triggerEl = isValidElement(trigger)
    ? cloneElement(trigger, {
        // eslint-disable-next-line react-hooks/refs -- builds a callback ref; nothing is read during render
        ref: composeElementRef(trigger, anchorRef),
        onClick: (event: React.MouseEvent) => {
          originalOnClick?.(event);
          if (!event.defaultPrevented) setOpen(!open);
        },
        "aria-expanded": open,
        "aria-haspopup": role === "dialog" ? "dialog" : "menu",
      })
    : trigger;

  const style: CSSProperties = position
    ? {
        position: "fixed",
        top: position.top,
        left: position.left,
        maxHeight: position.maxHeight,
        width: width === "trigger" ? position.anchorWidth : width,
        visibility: "visible",
      }
    : { position: "fixed", top: 0, left: 0, visibility: "hidden" };

  return (
    <>
      {triggerEl}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={floatingRef}
              id={id}
              role={role}
              style={style}
              onBlur={
                closeOnBlur
                  ? (event) => {
                      if (!floatingRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
                    }
                  : undefined
              }
              className={cn(
                "worker-popover z-[70] overflow-auto rounded-lg border border-line bg-surface shadow-lg animate-scale-in",
                className,
              )}
            >
              {typeof children === "function" ? children(close) : children}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
