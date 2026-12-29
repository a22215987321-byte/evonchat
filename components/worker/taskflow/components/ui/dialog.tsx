"use client";

import { useT } from "@worker/lib/i18n";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button, IconButton } from "@worker/components/ui/button";
import { useUIStore } from "@worker/store/ui-store";
import { cn } from "@worker/lib/utils";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Hide the default header (title + close button). */
  hideHeader?: boolean;
  className?: string;
  /** Prevent closing on overlay click / Escape (e.g. while saving). */
  locked?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

const SIZE = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };

const openDialogIds: string[] = [];
let savedBodyOverflow = "";

/** Centered modal dialog in a portal with overlay, Escape and scroll lock. */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", hideHeader, className, locked, initialFocusRef }: DialogProps) {
  const tr = useT();
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    if (openDialogIds.length === 0) savedBodyOverflow = document.body.style.overflow;
    openDialogIds.push(titleId);
    document.body.style.overflow = "hidden";
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusTarget =
      initialFocusRef?.current ??
      panelRef.current?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select, [data-autofocus]") ??
      panelRef.current?.querySelector<HTMLElement>("button") ?? panelRef.current;
    const raf = requestAnimationFrame(() => focusTarget?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (openDialogIds[openDialogIds.length - 1] !== titleId || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest(".worker-popover")) return;
      if (event.key === "Escape" && !locked) {
        event.stopPropagation();
        onCloseRef.current();
      }
      if (event.key === "Tab" && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea, input:not([type=hidden]), select, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      const index = openDialogIds.indexOf(titleId);
      if (index >= 0) openDialogIds.splice(index, 1);
      if (openDialogIds.length === 0) document.body.style.overflow = savedBodyOverflow;
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [open, locked, initialFocusRef, titleId]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="worker-dialog-overlay fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 sm:p-8" role="presentation">
      <div className="fixed inset-0 bg-overlay animate-fade-in" onMouseDown={locked ? undefined : onClose} aria-hidden />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          "worker-dialog relative z-10 mt-[6vh] flex w-full min-w-0 flex-col rounded-xl border border-line bg-surface shadow-lg animate-scale-in",
          SIZE[size],
          className,
        )}
      >
        {!hideHeader ? (
          <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
            <div className="min-w-0">
              {title ? (
                <h2 id={titleId} className="text-lg font-semibold text-fg">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p id={descriptionId} className="mt-0.5 text-sm text-fg-muted">
                  {description}
                </p>
              ) : null}
            </div>
            <IconButton label={tr("Close")} onClick={onClose} disabled={locked} className="-mr-1 -mt-1">
              <X />
            </IconButton>
          </div>
        ) : null}
        <div className={cn("min-h-0 overflow-y-auto overscroll-contain px-5", hideHeader ? "pt-5" : "", footer ? "pb-4" : "pb-5")}>{children}</div>
        {footer ? <div className="worker-dialog-footer flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/** Global confirmation dialog driven by `useUIStore().confirm()`. Mount once in the app shell. */
export function ConfirmDialogHost() {
  const tr = useT();
  const state = useUIStore((s) => s.confirmState);
  const resolve = useUIStore((s) => s.resolveConfirm);
  const confirmRef = useRef<HTMLButtonElement>(null);
  if (!state) return null;
  const { options } = state;
  return (
    <Dialog
      open
      size="sm"
      onClose={() => resolve(false)}
      title={tr(options.title)}
      description={options.description ? tr(options.description) : undefined}
      initialFocusRef={confirmRef}
      footer={
        <>
          <Button variant="outline" onClick={() => resolve(false)}>
            {tr(options.cancelLabel ?? "Cancel")}
          </Button>
          <Button ref={confirmRef} variant={options.danger ? "danger" : "primary"} onClick={() => resolve(true)}>
            {tr(options.confirmLabel ?? "Confirm")}
          </Button>
        </>
      }
    />
  );
}
