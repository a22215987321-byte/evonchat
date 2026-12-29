import type {
  Automation,
  AutomationInput,
  CustomField,
  CustomFieldInput,
  DomainEvent,
  Form,
  FormField,
  FormInput,
  ID,
  MutationContext,
  ProjectTemplate,
  Task,
  TemplateTask,
  WorkspaceData,
} from "@worker/types";
import { createId } from "@worker/lib/ids";
import { pickColor } from "@worker/lib/constants";
import { actorName, logActivity } from "@worker/lib/domain/activity";
import { createTask } from "@worker/lib/domain/tasks";

// ---------------------------------------------------------------------------
// Automations
// ---------------------------------------------------------------------------

export function createAutomation(data: WorkspaceData, input: AutomationInput, ctx: MutationContext): Automation | null {
  if (!data.projects[input.projectId]) return null;
  const id = createId("auto");
  const automation: Automation = {
    id,
    name: input.name.trim() || "Untitled rule",
    projectId: input.projectId,
    enabled: input.enabled ?? true,
    trigger: input.trigger,
    conditions: input.conditions ?? [],
    actions: input.actions,
    runCount: 0,
    lastRunAt: null,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  data.automations[id] = automation;
  logActivity(data, ctx, {
    type: "automation",
    projectId: input.projectId,
    message: `${actorName(data, ctx)} created the rule "${automation.name}"`,
  });
  return automation;
}

export function updateAutomation(
  data: WorkspaceData,
  automationId: ID,
  patch: Partial<Omit<AutomationInput, "projectId">>,
  ctx: MutationContext,
): void {
  const automation = data.automations[automationId];
  if (!automation) return;
  if (patch.name !== undefined && patch.name.trim()) automation.name = patch.name.trim();
  if (patch.enabled !== undefined) automation.enabled = patch.enabled;
  if (patch.trigger !== undefined) automation.trigger = patch.trigger;
  if (patch.conditions !== undefined) automation.conditions = patch.conditions;
  if (patch.actions !== undefined) automation.actions = patch.actions;
  automation.updatedAt = ctx.now;
}

export function deleteAutomation(data: WorkspaceData, automationId: ID, ctx: MutationContext): void {
  const automation = data.automations[automationId];
  if (!automation) return;
  delete data.automations[automationId];
  for (const run of Object.values(data.automationRuns))
    if (run.automationId === automationId) delete data.automationRuns[run.id];
  logActivity(data, ctx, {
    type: "automation",
    projectId: automation.projectId,
    message: `${actorName(data, ctx)} deleted the rule "${automation.name}"`,
  });
}

// ---------------------------------------------------------------------------
// Custom fields
// ---------------------------------------------------------------------------

export function createCustomField(data: WorkspaceData, input: CustomFieldInput, ctx: MutationContext): CustomField {
  const id = createId("cf");
  const field: CustomField = {
    id,
    name: input.name.trim() || "Untitled field",
    type: input.type,
    description: input.description ?? "",
    options: input.type === "dropdown" ? [...new Set((input.options ?? []).map((o) => o.trim()).filter(Boolean))] : [],
    createdAt: ctx.now,
  };
  data.customFields[id] = field;
  return field;
}

export function updateCustomField(
  data: WorkspaceData,
  fieldId: ID,
  patch: Partial<CustomFieldInput>,
  ctx: MutationContext,
): void {
  const field = data.customFields[fieldId];
  if (!field) return;
  if (patch.name !== undefined && patch.name.trim()) field.name = patch.name.trim();
  if (patch.description !== undefined) field.description = patch.description;
  if (patch.type !== undefined && patch.type !== field.type) {
    field.type = patch.type;
    // Values of the old type no longer apply.
    for (const task of Object.values(data.tasks)) {
      if (fieldId in task.customFieldValues) {
        delete task.customFieldValues[fieldId];
        task.updatedAt = ctx.now;
      }
    }
  }
  if (patch.options !== undefined) {
    field.options = [...new Set(patch.options.map((o) => o.trim()).filter(Boolean))];
    if (field.type === "dropdown") {
      for (const task of Object.values(data.tasks)) {
        const value = task.customFieldValues[fieldId];
        if (value === undefined || value === null || field.options.includes(value as string)) continue;
        delete task.customFieldValues[fieldId];
        task.updatedAt = ctx.now;
      }
    }
  }
}

export function deleteCustomField(data: WorkspaceData, fieldId: ID, ctx: MutationContext): void {
  if (!data.customFields[fieldId]) return;
  delete data.customFields[fieldId];
  for (const project of Object.values(data.projects)) {
    if (project.customFieldIds.includes(fieldId)) {
      project.customFieldIds = project.customFieldIds.filter((id) => id !== fieldId);
      project.updatedAt = ctx.now;
    }
  }
  for (const task of Object.values(data.tasks)) {
    if (fieldId in task.customFieldValues) delete task.customFieldValues[fieldId];
  }
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

function normalizeFields(fields: Array<Omit<FormField, "id"> & { id?: ID }>): FormField[] {
  return fields.map((field) => ({
    id: field.id ?? createId("ff"),
    label: field.label.trim() || "Untitled question",
    type: field.type,
    required: field.required,
    placeholder: field.placeholder ?? "",
    options: field.type === "dropdown" ? [...new Set(field.options.map((o) => o.trim()).filter(Boolean))] : [],
    mapping: field.mapping,
  }));
}

export function createForm(data: WorkspaceData, input: FormInput, ctx: MutationContext): Form | null {
  if (!data.projects[input.projectId]) return null;
  const id = createId("form");
  const fields = normalizeFields(input.fields);
  if (!fields.some((f) => f.mapping === "task_title")) {
    const first = fields.find((f) => f.type !== "dropdown");
    if (first) first.mapping = "task_title";
  }
  const form: Form = {
    id,
    name: input.name.trim() || "Untitled form",
    description: input.description ?? "",
    projectId: input.projectId,
    sectionId: input.sectionId ?? null,
    fields,
    submissionCount: 0,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  data.forms[id] = form;
  logActivity(data, ctx, {
    type: "created",
    projectId: input.projectId,
    message: `${actorName(data, ctx)} created the form "${form.name}"`,
  });
  return form;
}

export function updateForm(
  data: WorkspaceData,
  formId: ID,
  patch: Partial<Omit<FormInput, "fields">> & { fields?: Array<Omit<FormField, "id"> & { id?: ID }> },
  ctx: MutationContext,
): void {
  const form = data.forms[formId];
  if (!form) return;
  if (patch.name !== undefined && patch.name.trim()) form.name = patch.name.trim();
  if (patch.description !== undefined) form.description = patch.description;
  if (patch.projectId !== undefined && data.projects[patch.projectId]) {
    if (patch.projectId !== form.projectId) form.sectionId = null;
    form.projectId = patch.projectId;
  }
  if (patch.sectionId !== undefined) form.sectionId = patch.sectionId;
  if (patch.fields !== undefined) {
    form.fields = normalizeFields(patch.fields);
    const fieldIds = new Set(form.fields.map((field) => field.id));
    for (const submission of Object.values(data.formSubmissions)) {
      if (submission.formId !== formId) continue;
      for (const fieldId of Object.keys(submission.values)) if (!fieldIds.has(fieldId)) delete submission.values[fieldId];
    }
  }
  form.updatedAt = ctx.now;
}

export function deleteForm(data: WorkspaceData, formId: ID): void {
  if (!data.forms[formId]) return;
  delete data.forms[formId];
  for (const submission of Object.values(data.formSubmissions))
    if (submission.formId === formId) delete data.formSubmissions[submission.id];
}

/** Turns a submission into a task in the form's project/section. */
export function submitForm(
  data: WorkspaceData,
  formId: ID,
  values: Record<ID, string>,
  ctx: MutationContext,
): { task: Task; events: DomainEvent[] } | null {
  const form = data.forms[formId];
  if (!form) return null;
  const titleField = form.fields.find((f) => f.mapping === "task_title");
  const title = (titleField && values[titleField.id]?.trim()) || `${form.name} submission`;
  const descriptionParts: string[] = [];
  for (const field of form.fields) {
    const value = values[field.id]?.trim();
    if (!value || field.id === titleField?.id) continue;
    if (field.mapping === "task_description") descriptionParts.unshift(value);
    else descriptionParts.push(`${field.label}: ${value}`);
  }
  const description = [...descriptionParts, "", `Submitted via form "${form.name}".`].join("\n").trim();
  const result = createTask(
    data,
    {
      title,
      description,
      type: "task",
      projectId: form.projectId,
      sectionId: form.sectionId,
      priority: "medium",
    },
    { ...ctx, source: "form" },
  );
  form.submissionCount += 1;
  form.updatedAt = ctx.now;
  const submissionId = createId("sub");
  data.formSubmissions[submissionId] = {
    id: submissionId,
    formId,
    taskId: result.task.id,
    values,
    submittedAt: ctx.now,
  };
  return result;
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export function createTemplate(
  data: WorkspaceData,
  input: { name: string; description?: string; icon?: string; color?: string; sections: string[]; tasks?: TemplateTask[] },
  ctx: MutationContext,
): ProjectTemplate {
  const id = createId("tpl");
  const template: ProjectTemplate = {
    id,
    name: input.name.trim() || "Untitled template",
    description: input.description ?? "",
    icon: input.icon ?? "LayoutTemplate",
    color: input.color ?? pickColor(input.name),
    sections: input.sections.map((s) => s.trim()).filter(Boolean),
    tasks: input.tasks ?? [],
    builtIn: false,
    createdAt: ctx.now,
  };
  data.templates[id] = template;
  return template;
}

/** Saves an existing project's section layout as a reusable template. */
export function createTemplateFromProject(
  data: WorkspaceData,
  projectId: ID,
  name: string,
  ctx: MutationContext,
): ProjectTemplate | null {
  const project = data.projects[projectId];
  if (!project) return null;
  const sections = Object.values(data.sections)
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => a.order - b.order);
  return createTemplate(
    data,
    {
      name,
      description: `Based on ${project.name}`,
      color: project.color,
      sections: sections.map((s) => s.name),
    },
    ctx,
  );
}

export function deleteTemplate(data: WorkspaceData, templateId: ID): void {
  const template = data.templates[templateId];
  if (!template || template.builtIn) return;
  for (const project of Object.values(data.projects)) if (project.templateId === templateId) project.templateId = null;
  delete data.templates[templateId];
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export function setNotificationRead(data: WorkspaceData, notificationId: ID, read: boolean): void {
  const notification = data.notifications[notificationId];
  if (notification) notification.read = read;
}

export function markAllNotificationsRead(data: WorkspaceData, recipientId: ID): void {
  for (const notification of Object.values(data.notifications))
    if (notification.recipientId === recipientId) notification.read = true;
}

export function toggleNotificationBookmark(data: WorkspaceData, notificationId: ID): void {
  const notification = data.notifications[notificationId];
  if (notification) notification.bookmarked = !notification.bookmarked;
}

export function setNotificationArchived(data: WorkspaceData, notificationId: ID, archived: boolean): void {
  const notification = data.notifications[notificationId];
  if (notification) {
    notification.archived = archived;
    if (archived) notification.read = true;
  }
}

export function archiveAllNotifications(data: WorkspaceData, recipientId: ID): void {
  for (const notification of Object.values(data.notifications)) {
    if (notification.recipientId === recipientId && !notification.archived) {
      notification.archived = true;
      notification.read = true;
    }
  }
}
