"use client";

import { useT } from "@worker/lib/i18n";

import { useEffect } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { useUIStore, type Toast } from "@worker/store/ui-store";
import { cn } from "@worker/lib/utils";

const ICON = {
  default: null,
  success: <CircleCheck className="size-4 text-success" />,
  error: <CircleAlert className="size-4 text-danger" />,
  info: <Info className="size-4 text-info" />,
};

function ToastItem({ toast }: { toast: Toast }) {
  const tr = useT();
  const dismiss = useUIStore((s) => s.dismissToast);
  useEffect(() => {
    if (toast.durationMs <= 0) return;
    const timer = setTimeout(() => dismiss(toast.id), toast.durationMs);
    return () => clearTimeout(timer);
  }, [toast.id, toast.durationMs, dismiss]);
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-auto flex w-80 max-w-full items-start gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 shadow-lg animate-toast-in",
      )}
    >
      {ICON[toast.variant] ? <span className="mt-0.5 shrink-0">{ICON[toast.variant]}</span> : null}
      <div className="min-w-0 flex-1">
        <p className="text-base font-medium text-fg">{tr(toast.title)}</p>
        {toast.description ? <p className="mt-0.5 text-sm text-fg-muted">{toast.description}</p> : null}
        {toast.action ? (
          <button
            type="button"
            className="mt-1.5 text-sm font-medium text-primary hover:underline"
            onClick={() => {
              toast.action?.onClick();
              dismiss(toast.id);
            }}
          >
            {tr(toast.action.label)}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        aria-label={tr("Dismiss")}
        onClick={() => dismiss(toast.id)}
        className="-mr-1 -mt-0.5 rounded-sm p-1 text-fg-faint hover:bg-surface-hover hover:text-fg"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

/** Mount once in the app shell. Renders bottom-right stacked toasts. */
export function Toaster() {
  const toasts = useUIStore((s) => s.toasts);
  if (!toasts.length) return null;
  return (
    <div className="worker-toaster pointer-events-none fixed bottom-4 right-4 z-[80] flex max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
