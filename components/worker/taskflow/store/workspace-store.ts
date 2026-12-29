"use client";

import { create } from "zustand";
import { produce } from "immer";
import type {
  Attachment,
  Automation,
  AutomationExecution,
  AutomationInput,
  CustomField,
  CustomFieldInput,
  CustomFieldValue,
  DomainEvent,
  Form,
  FormField,
  FormInput,
  ID,
  MutationContext,
  MyTasksSection,
  Project,
  ProjectInput,
  ProjectPatch,
  ProjectTemplate,
  Section,
  Subtask,
  SubtaskInput,
  Task,
  TaskInput,
  TaskPatch,
  TemplateTask,
  WorkspaceData,
} from "@worker/types";
import { nowISO } from "@worker/lib/ids";
import { todayISO } from "@worker/lib/dates";
import { collectDueDateEvents, runAutomations } from "@worker/lib/automation/engine";
import * as tasks from "@worker/lib/domain/tasks";
import * as projects from "@worker/lib/domain/projects";
import * as workflow from "@worker/lib/domain/workflow";
import { getWorkspaceRepository } from "@worker/repository/workspace-repository";
import { WorkerValidationError, validateWorkerWorkspace } from "@worker/lib/worker-schema";
import { WorkerCapacityError, assertWorkspaceCapacity } from "@worker/lib/worker-limits";
import { toast } from "@worker/store/ui-store";
import { assertWorkerCloudCapacity, getWorkerIdentity, markWorkerDraft, subscribeWorkerData } from "../../../../lib/worker-cloud";

/**
 * The single source of truth for domain data.
 *
 * Every action runs a domain mutator inside `produce`, feeds the resulting
 * events through the automation engine, then stores the new immutable
 * snapshot. Persistence happens in a debounced subscriber, so actions never
 * touch storage directly.
 *
 * Reading: `useWorkspaceData()` returns the `WorkspaceData` snapshot; derive
 * lists with `useMemo(() => selectX(data, ...), [data, ...])`. Never pass a
 * selector that returns a fresh array/object straight into the zustand hook.
 */

export interface ActionResult<T = void> {
  result: T;
  executions: AutomationExecution[];
  error?: string;
}

type Mutator<T> = (draft: WorkspaceData, ctx: MutationContext) => { result: T; events?: DomainEvent[] };

export interface WorkspaceStore {
  data: WorkspaceData;
  hydrated: boolean;
  storageName: string;

  hydrate: () => void;
  resetWorkspace: (options: { confirmed: true }) => void;
  exportWorkspace: () => string;
  importWorkspace: (json: string) => boolean;
  checkDueDates: () => AutomationExecution[];
  setCurrentUser: (userId: ID) => void;
  renameWorkspace: (name: string) => void;

  // Tasks
  createTask: (input: TaskInput) => ActionResult<Task>;
  updateTask: (taskId: ID, patch: TaskPatch) => ActionResult;
  setTaskCompleted: (taskId: ID, completed: boolean) => ActionResult;
  toggleTaskCompleted: (taskId: ID) => ActionResult;
  deleteTask: (taskId: ID) => ActionResult;
  moveTaskToSection: (taskId: ID, sectionId: ID | null, index?: number) => ActionResult;
  moveTaskToProject: (taskId: ID, projectId: ID | null, index?: number) => ActionResult;
  moveTaskInMyTasks: (taskId: ID, section: MyTasksSection, index?: number) => ActionResult;
  approveTask: (taskId: ID) => ActionResult;
  requestChanges: (taskId: ID, reason: string) => ActionResult;
  setCustomFieldValue: (taskId: ID, fieldId: ID, value: CustomFieldValue) => ActionResult;
  addSubtask: (taskId: ID, input: SubtaskInput) => ActionResult<Subtask | null>;
  updateSubtask: (subtaskId: ID, patch: Partial<Pick<Subtask, "title" | "completed" | "assigneeId" | "dueDate">>) => ActionResult;
  deleteSubtask: (subtaskId: ID) => ActionResult;
  addComment: (taskId: ID, body: string) => ActionResult<ID | null>;
  deleteComment: (commentId: ID) => ActionResult;
  addAttachment: (taskId: ID, input: { name: string; url?: string | null; sizeLabel?: string | null }) => ActionResult<Attachment | null>;
  removeAttachment: (taskId: ID, attachmentId: ID) => ActionResult;
  addDependency: (taskId: ID, dependsOnId: ID) => ActionResult;
  removeDependency: (taskId: ID, dependsOnId: ID) => ActionResult;

  // Projects + sections
  createProject: (input: ProjectInput) => ActionResult<Project>;
  updateProject: (projectId: ID, patch: ProjectPatch) => ActionResult;
  deleteProject: (projectId: ID) => ActionResult;
  toggleProjectFavorite: (projectId: ID) => ActionResult;
  addSection: (projectId: ID, name: string, index?: number) => ActionResult<Section | null>;
  renameSection: (sectionId: ID, name: string) => ActionResult;
  deleteSection: (sectionId: ID, options?: { moveTasksTo?: ID | null; deleteTasks?: boolean }) => ActionResult;
  moveSection: (sectionId: ID, toIndex: number) => ActionResult;

  // Automations
  createAutomation: (input: AutomationInput) => ActionResult<Automation | null>;
  updateAutomation: (automationId: ID, patch: Partial<Omit<AutomationInput, "projectId">>) => ActionResult;
  deleteAutomation: (automationId: ID) => ActionResult;
  toggleAutomation: (automationId: ID) => ActionResult;

  // Custom fields
  createCustomField: (input: CustomFieldInput) => ActionResult<CustomField>;
  updateCustomField: (fieldId: ID, patch: Partial<CustomFieldInput>) => ActionResult;
  deleteCustomField: (fieldId: ID) => ActionResult;

  // Forms
  createForm: (input: FormInput) => ActionResult<Form | null>;
  updateForm: (formId: ID, patch: Partial<Omit<FormInput, "fields">> & { fields?: Array<Omit<FormField, "id"> & { id?: ID }> }) => ActionResult;
  deleteForm: (formId: ID) => ActionResult;
  submitForm: (formId: ID, values: Record<ID, string>) => ActionResult<Task | null>;

  // Templates
  createTemplate: (input: { name: string; description?: string; icon?: string; color?: string; sections: string[]; tasks?: TemplateTask[] }) => ActionResult<ProjectTemplate>;
  createTemplateFromProject: (projectId: ID, name: string) => ActionResult<ProjectTemplate | null>;
  deleteTemplate: (templateId: ID) => ActionResult;

  // Notifications
  setNotificationRead: (notificationId: ID, read: boolean) => ActionResult;
  markAllNotificationsRead: () => ActionResult;
  toggleNotificationBookmark: (notificationId: ID) => ActionResult;
  setNotificationArchived: (notificationId: ID, archived: boolean) => ActionResult;
  archiveAllNotifications: () => ActionResult;
}

// ---------------------------------------------------------------------------
// Automation execution listeners (the app shell shows toasts for these)
// ---------------------------------------------------------------------------

type ExecutionListener = (executions: AutomationExecution[]) => void;
const executionListeners = new Set<ExecutionListener>();

export function onAutomationExecuted(listener: ExecutionListener): () => void {
  executionListeners.add(listener);
  return () => {
    executionListeners.delete(listener);
  };
}

function emitExecutions(executions: AutomationExecution[]): void {
  if (!executions.length) return;
  for (const listener of executionListeners) listener(executions);
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useWorkspaceStore = create<WorkspaceStore>()((set, get) => {
  /** Runs a mutator inside immer, then the automation engine, then commits. */
  function commit<T>(mutator: Mutator<T>, source: MutationContext["source"] = "user"): ActionResult<T> {
    if (!get().hydrated) {
      const error = "工作區尚未成功載入，請稍後再試。";
      toast.error(error);
      return { result: null as T, executions: [], error };
    }
    const ctx: MutationContext = { now: nowISO(), actorId: get().data.currentUserId, source };
    let result!: T;
    let executions: AutomationExecution[] = [];
    const next = produce(get().data, (draft) => {
      const out = mutator(draft, ctx);
      result = out.result;
      executions = runAutomations(draft, out.events ?? [], ctx);
      draft.meta.updatedAt = ctx.now;
    });
    try {
      assertWorkerCloudCapacity(next);
      validateWorkerWorkspace(next, getWorkerIdentity().uid);
    } catch (error) {
      if (!(error instanceof WorkerCapacityError) && !(error instanceof WorkerValidationError)) throw error;
      toast.error(error.message);
      return { result: null as T, executions: [], error: error.message };
    }
    set({ data: next });
    emitExecutions(executions);
    return { result, executions };
  }

  return {
    data: unloadedWorkspace(),
    hydrated: false,
    storageName: "memory",

    hydrate() {
      if (get().hydrated) return;
      const repository = getWorkspaceRepository();
      const data = repository.load();
      set({ data, hydrated: true, storageName: repository.storageName });
      get().checkDueDates();
    },

    resetWorkspace(options) {
      const data = getWorkspaceRepository().reset(options);
      set({ data, hydrated: true });
    },

    exportWorkspace() {
      return JSON.stringify(get().data);
    },

    importWorkspace(json) {
      const data = getWorkspaceRepository().importJSON(json);
      if (!data) return false;
      set({ data, hydrated: true });
      return true;
    },

    checkDueDates() {
      const events = collectDueDateEvents(get().data, todayISO());
      if (!events.length) return [];
      return commit(() => ({ result: undefined, events }), "system").executions;
    },

    setCurrentUser(userId) {
      if (userId !== getWorkerIdentity().uid) {
        toast.error("私人工作區只能使用目前登入帳戶。");
        return;
      }
      if (!get().data.users[userId]) return;
      commit((draft) => {
        draft.currentUserId = userId;
        return { result: undefined };
      });
    },

    renameWorkspace(name) {
      if (!name.trim()) return;
      commit((draft) => {
        draft.workspaceName = name.trim();
        return { result: undefined };
      });
    },

    // ----------------------------------------------------------------- tasks
    createTask(input) {
      const { result: id, executions, error } = commit((draft, ctx) => {
        const { task, events } = tasks.createTask(draft, input, ctx);
        return { result: task.id, events };
      });
      return { result: id ? get().data.tasks[id] : null, executions, error };
    },
    updateTask(taskId, patch) {
      return commit((draft, ctx) => ({ result: undefined, events: tasks.updateTask(draft, taskId, patch, ctx) }));
    },
    setTaskCompleted(taskId, completed) {
      return commit((draft, ctx) => ({ result: undefined, events: tasks.setTaskCompleted(draft, taskId, completed, ctx) }));
    },
    toggleTaskCompleted(taskId) {
      const task = get().data.tasks[taskId];
      if (!task) return { result: undefined, executions: [] };
      return get().setTaskCompleted(taskId, !task.completed);
    },
    deleteTask(taskId) {
      return commit((draft, ctx) => {
        tasks.deleteTask(draft, taskId, ctx);
        return { result: undefined };
      });
    },
    moveTaskToSection(taskId, sectionId, index) {
      return commit((draft, ctx) => ({
        result: undefined,
        events: tasks.moveTaskToSection(draft, taskId, sectionId, index, ctx),
      }));
    },
    moveTaskToProject(taskId, projectId, index) {
      return commit((draft, ctx) => ({
        result: undefined,
        events: tasks.moveTaskToProject(draft, taskId, projectId, index, ctx),
      }));
    },
    moveTaskInMyTasks(taskId, section, index) {
      return commit((draft, ctx) => {
        tasks.moveTaskInMyTasks(draft, taskId, section, index, ctx);
        return { result: undefined };
      });
    },
    approveTask(taskId) {
      return commit((draft, ctx) => ({ result: undefined, events: tasks.approveTask(draft, taskId, ctx) }));
    },
    requestChanges(taskId, reason) {
      return commit((draft, ctx) => ({ result: undefined, events: tasks.requestChanges(draft, taskId, reason, ctx) }));
    },
    setCustomFieldValue(taskId, fieldId, value) {
      return commit((draft, ctx) => ({
        result: undefined,
        events: tasks.updateTask(draft, taskId, { customFieldValues: { [fieldId]: value } }, ctx),
      }));
    },
    addSubtask(taskId, input) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: tasks.addSubtask(draft, taskId, input, ctx)?.id ?? null,
      }));
      return { result: id ? get().data.subtasks[id] : null, executions, error };
    },
    updateSubtask(subtaskId, patch) {
      return commit((draft, ctx) => {
        tasks.updateSubtask(draft, subtaskId, patch, ctx);
        return { result: undefined };
      });
    },
    deleteSubtask(subtaskId) {
      return commit((draft, ctx) => {
        tasks.deleteSubtask(draft, subtaskId, ctx);
        return { result: undefined };
      });
    },
    addComment(taskId, body) {
      return commit((draft, ctx) => ({ result: tasks.addComment(draft, taskId, body, ctx) }));
    },
    deleteComment(commentId) {
      return commit((draft, ctx) => {
        tasks.deleteComment(draft, commentId, ctx);
        return { result: undefined };
      });
    },
    addAttachment(taskId, input) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: tasks.addAttachment(draft, taskId, input, ctx)?.id ?? null,
      }));
      const attachment = id ? (get().data.tasks[taskId]?.attachments.find((a) => a.id === id) ?? null) : null;
      return { result: attachment, executions, error };
    },
    removeAttachment(taskId, attachmentId) {
      return commit((draft, ctx) => {
        tasks.removeAttachment(draft, taskId, attachmentId, ctx);
        return { result: undefined };
      });
    },
    addDependency(taskId, dependsOnId) {
      return commit((draft, ctx) => {
        tasks.addDependency(draft, taskId, dependsOnId, ctx);
        return { result: undefined };
      });
    },
    removeDependency(taskId, dependsOnId) {
      return commit((draft, ctx) => {
        tasks.removeDependency(draft, taskId, dependsOnId, ctx);
        return { result: undefined };
      });
    },

    // -------------------------------------------------------------- projects
    createProject(input) {
      const { result: id, executions, error } = commit((draft, ctx) => {
        const { project, events } = projects.createProject(draft, input, ctx);
        return { result: project.id, events };
      });
      return { result: id ? get().data.projects[id] : null, executions, error };
    },
    updateProject(projectId, patch) {
      return commit((draft, ctx) => {
        projects.updateProject(draft, projectId, patch, ctx);
        return { result: undefined };
      });
    },
    deleteProject(projectId) {
      return commit((draft, ctx) => {
        projects.deleteProject(draft, projectId, ctx);
        return { result: undefined };
      });
    },
    toggleProjectFavorite(projectId) {
      return commit((draft, ctx) => {
        projects.toggleProjectFavorite(draft, projectId, ctx);
        return { result: undefined };
      });
    },
    addSection(projectId, name, index) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: projects.addSection(draft, projectId, name, ctx, index)?.id ?? null,
      }));
      return { result: id ? get().data.sections[id] : null, executions, error };
    },
    renameSection(sectionId, name) {
      return commit((draft, ctx) => {
        projects.renameSection(draft, sectionId, name, ctx);
        return { result: undefined };
      });
    },
    deleteSection(sectionId, options) {
      return commit((draft, ctx) => ({ result: undefined, events: projects.deleteSection(draft, sectionId, ctx, options) }));
    },
    moveSection(sectionId, toIndex) {
      return commit((draft, ctx) => {
        projects.moveSection(draft, sectionId, toIndex, ctx);
        return { result: undefined };
      });
    },

    // ----------------------------------------------------------- automations
    createAutomation(input) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: workflow.createAutomation(draft, input, ctx)?.id ?? null,
      }));
      return { result: id ? get().data.automations[id] : null, executions, error };
    },
    updateAutomation(automationId, patch) {
      return commit((draft, ctx) => {
        workflow.updateAutomation(draft, automationId, patch, ctx);
        return { result: undefined };
      });
    },
    deleteAutomation(automationId) {
      return commit((draft, ctx) => {
        workflow.deleteAutomation(draft, automationId, ctx);
        return { result: undefined };
      });
    },
    toggleAutomation(automationId) {
      const automation = get().data.automations[automationId];
      if (!automation) return { result: undefined, executions: [] };
      return get().updateAutomation(automationId, { enabled: !automation.enabled });
    },

    // --------------------------------------------------------- custom fields
    createCustomField(input) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: workflow.createCustomField(draft, input, ctx).id,
      }));
      return { result: id ? get().data.customFields[id] : null, executions, error };
    },
    updateCustomField(fieldId, patch) {
      return commit((draft, ctx) => {
        workflow.updateCustomField(draft, fieldId, patch, ctx);
        return { result: undefined };
      });
    },
    deleteCustomField(fieldId) {
      return commit((draft, ctx) => {
        workflow.deleteCustomField(draft, fieldId, ctx);
        return { result: undefined };
      });
    },

    // ----------------------------------------------------------------- forms
    createForm(input) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: workflow.createForm(draft, input, ctx)?.id ?? null,
      }));
      return { result: id ? get().data.forms[id] : null, executions, error };
    },
    updateForm(formId, patch) {
      return commit((draft, ctx) => {
        workflow.updateForm(draft, formId, patch, ctx);
        return { result: undefined };
      });
    },
    deleteForm(formId) {
      return commit((draft) => {
        workflow.deleteForm(draft, formId);
        return { result: undefined };
      });
    },
    submitForm(formId, values) {
      const { result: id, executions, error } = commit((draft, ctx) => {
        const out = workflow.submitForm(draft, formId, values, ctx);
        return { result: out?.task.id ?? null, events: out?.events ?? [] };
      }, "form");
      return { result: id ? get().data.tasks[id] : null, executions, error };
    },

    // ------------------------------------------------------------- templates
    createTemplate(input) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: workflow.createTemplate(draft, input, ctx).id,
      }));
      return { result: id ? get().data.templates[id] : null, executions, error };
    },
    createTemplateFromProject(projectId, name) {
      const { result: id, executions, error } = commit((draft, ctx) => ({
        result: workflow.createTemplateFromProject(draft, projectId, name, ctx)?.id ?? null,
      }));
      return { result: id ? get().data.templates[id] : null, executions, error };
    },
    deleteTemplate(templateId) {
      return commit((draft) => {
        workflow.deleteTemplate(draft, templateId);
        return { result: undefined };
      });
    },

    // --------------------------------------------------------- notifications
    setNotificationRead(notificationId, read) {
      return commit((draft) => {
        workflow.setNotificationRead(draft, notificationId, read);
        return { result: undefined };
      });
    },
    markAllNotificationsRead() {
      return commit((draft) => {
        workflow.markAllNotificationsRead(draft, draft.currentUserId);
        return { result: undefined };
      });
    },
    toggleNotificationBookmark(notificationId) {
      return commit((draft) => {
        workflow.toggleNotificationBookmark(draft, notificationId);
        return { result: undefined };
      });
    },
    setNotificationArchived(notificationId, archived) {
      return commit((draft) => {
        workflow.setNotificationArchived(draft, notificationId, archived);
        return { result: undefined };
      });
    },
    archiveAllNotifications() {
      return commit((draft) => {
        workflow.archiveAllNotifications(draft, draft.currentUserId);
        return { result: undefined };
      });
    },
  };
});

// ---------------------------------------------------------------------------
// Persistence: debounce writes so drag-and-drop bursts don't thrash storage.
// ---------------------------------------------------------------------------

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pending: WorkspaceData | null = null;
let persistenceGeneration = 0;
let applyingCloudData = false;

function cancelWorkspaceSave(): void {
  persistenceGeneration += 1;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  pending = null;
}

export async function flushWorkspaceSave(): Promise<void> {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  const captured = pending;
  const generation = persistenceGeneration;
  if (!captured) return;
  try {
    await getWorkspaceRepository().save(captured);
    if (generation === persistenceGeneration && pending === captured) pending = null;
  } catch {
    // The cloud publishes an actionable error. Keep pending for explicit retry,
    // but never restore the previous account's data after session disposal.
  }
}

useWorkspaceStore.subscribe((state, previous) => {
  if (applyingCloudData || !state.hydrated || state.data === previous.data) return;
  markWorkerDraft(state.data);
  pending = state.data;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { void flushWorkspaceSave(); }, 150);
});

function unloadedWorkspace(): WorkspaceData {
  return {
    version: 2, workspaceName: "工作區", currentUserId: "", users: {}, projects: {}, sections: {}, tasks: {},
    subtasks: {}, comments: {}, notifications: {}, activities: {}, automations: {}, automationRuns: {},
    customFields: {}, forms: {}, formSubmissions: {}, templates: {}, meta: { seededAt: "", updatedAt: "" },
  };
}

/** Called only for successfully read data, never for a failed cloud request. */
export function applyWorkerCloudData(data: WorkspaceData): void {
  const checked = validateWorkerWorkspace(data, getWorkerIdentity().uid);
  assertWorkspaceCapacity(checked);
  cancelWorkspaceSave();
  applyingCloudData = true;
  try { useWorkspaceStore.setState({ data: checked, hydrated: true, storageName: getWorkspaceRepository().storageName }); }
  finally { applyingCloudData = false; }
}

subscribeWorkerData((data) => {
  cancelWorkspaceSave();
  applyingCloudData = true;
  try {
    // Initial hydration remains the AppShell's job after configure resolves.
    useWorkspaceStore.setState(data
      ? { data, storageName: getWorkspaceRepository().storageName }
      : { data: unloadedWorkspace(), hydrated: false, storageName: "memory" });
  } finally { applyingCloudData = false; }
});

// ---------------------------------------------------------------------------
// Convenience hooks
// ---------------------------------------------------------------------------

/** The immutable workspace snapshot. Changes reference on every commit. */
export function useWorkspaceData(): WorkspaceData {
  return useWorkspaceStore((state) => state.data);
}

export function useWorkspaceHydrated(): boolean {
  return useWorkspaceStore((state) => state.hydrated);
}

/** Stable action bag; safe to destructure inside components. */
export function useWorkspaceActions(): WorkspaceStore {
  return useWorkspaceStore.getState();
}
