"use client";

import { create } from "zustand";
import type { ID, ProjectInput, TaskInput } from "@worker/types";
import { createId } from "@worker/lib/ids";

/**
 * Ephemeral UI state: open panels, modals, toasts and confirm dialogs.
 * Nothing here is persisted. Domain data never lives in this store.
 */

export type ToastVariant = "default" | "success" | "error" | "info";

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  durationMs: number;
  action?: { label: string; onClick: () => void };
}

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: { label: string; onClick: () => void };
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Renders the confirm button in the danger style. */
  danger?: boolean;
}

export type CreateModalState =
  | { kind: "task"; defaults?: Partial<TaskInput> }
  | { kind: "project"; defaults?: Partial<ProjectInput> }
  | null;

interface ConfirmState {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export interface UIStore {
  // Task details side panel
  taskPanelId: ID | null;
  openTask: (taskId: ID) => void;
  closeTask: () => void;

  // Create modals
  createModal: CreateModalState;
  openCreateTask: (defaults?: Partial<TaskInput>) => void;
  openCreateProject: (defaults?: Partial<ProjectInput>) => void;
  closeCreateModal: () => void;

  // Global search
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // Navigation chrome
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;

  // Toasts
  toasts: Toast[];
  toast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;

  // Confirm dialog
  confirmState: ConfirmState | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (value: boolean) => void;
}

export const useUIStore = create<UIStore>()((set, get) => ({
  taskPanelId: null,
  openTask: (taskId) => set({ taskPanelId: taskId }),
  closeTask: () => set({ taskPanelId: null }),

  createModal: null,
  openCreateTask: (defaults) => set({ createModal: { kind: "task", defaults } }),
  openCreateProject: (defaults) => set({ createModal: { kind: "project", defaults } }),
  closeCreateModal: () => set({ createModal: null }),

  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),

  sidebarCollapsed: false,
  toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
  mobileSidebarOpen: false,
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),

  toasts: [],
  toast: (input) => {
    const id = createId("toast");
    const toast: Toast = {
      id,
      title: input.title,
      description: input.description,
      variant: input.variant ?? "default",
      durationMs: input.durationMs ?? 4000,
      action: input.action,
    };
    set({ toasts: [...get().toasts.slice(-4), toast] });
    return id;
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),

  confirmState: null,
  confirm: (options) =>
    new Promise<boolean>((resolve) => {
      const previous = get().confirmState;
      if (previous) previous.resolve(false);
      set({ confirmState: { options, resolve } });
    }),
  resolveConfirm: (value) => {
    const state = get().confirmState;
    if (!state) return;
    set({ confirmState: null });
    state.resolve(value);
  },
}));

/** Imperative toast helpers usable outside React (e.g. in event handlers). */
export const toast = {
  show: (input: ToastInput) => useUIStore.getState().toast(input),
  success: (title: string, description?: string) => useUIStore.getState().toast({ title, description, variant: "success" }),
  error: (title: string, description?: string) => useUIStore.getState().toast({ title, description, variant: "error" }),
  info: (title: string, description?: string) => useUIStore.getState().toast({ title, description, variant: "info" }),
};

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return useUIStore.getState().confirm(options);
}
