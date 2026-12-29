import type { DomainEvent, ID, MutationContext, Project, ProjectInput, ProjectPatch, Section, WorkspaceData } from "@worker/types";
import { createId } from "@worker/lib/ids";
import { addDays, todayISO } from "@worker/lib/dates";
import { PROJECT_STATUS_META, pickColor } from "@worker/lib/constants";
import { actorName, logActivity, notify } from "@worker/lib/domain/activity";
import { createTask, deleteTask } from "@worker/lib/domain/tasks";

export const DEFAULT_SECTION_NAMES = ["To Do", "In Progress", "Done"];

function projectSections(data: WorkspaceData, projectId: ID): Section[] {
  return Object.values(data.sections)
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => a.order - b.order);
}

function renumberSections(sections: Section[]): void {
  sections.forEach((section, index) => {
    section.order = index;
  });
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export function createProject(
  data: WorkspaceData,
  input: ProjectInput,
  ctx: MutationContext,
): { project: Project; events: DomainEvent[] } {
  const id = createId("proj");
  const template = input.templateId ? data.templates[input.templateId] : undefined;
  const project: Project = {
    id,
    name: input.name.trim() || "Untitled project",
    description: input.description ?? "",
    color: input.color ?? template?.color ?? pickColor(input.name),
    status: input.status ?? "on_track",
    startDate: input.startDate ?? null,
    dueDate: input.dueDate ?? null,
    favorite: false,
    ownerId: ctx.actorId,
    memberIds: Object.keys(data.users),
    customFieldIds: input.customFieldIds ?? [],
    templateId: template?.id ?? null,
    archived: false,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  data.projects[id] = project;

  const sectionNames = template?.sections ?? (input.sectionNames?.length ? input.sectionNames : DEFAULT_SECTION_NAMES);
  const sections = sectionNames.map((name, order) => {
    const section: Section = { id: createId("sec"), projectId: id, name, order, createdAt: ctx.now };
    data.sections[section.id] = section;
    return section;
  });

  const events: DomainEvent[] = [];
  if (template && input.includeTemplateTasks !== false) {
    const base = project.startDate ?? todayISO();
    for (const templateTask of template.tasks) {
      const section = sections[templateTask.sectionIndex] ?? sections[0];
      const result = createTask(
        data,
        {
          title: templateTask.title,
          type: templateTask.type,
          priority: templateTask.priority,
          sectionId: section?.id ?? null,
          projectId: id,
          dueDate: templateTask.dueOffsetDays === null ? null : addDays(base, templateTask.dueOffsetDays),
          assigneeId: null,
        },
        { ...ctx, source: "system" },
      );
      events.push(...result.events);
    }
  }

  logActivity(data, ctx, {
    type: "created",
    projectId: id,
    message: `${actorName(data, ctx)} created the project${template ? ` from the "${template.name}" template` : ""}`,
  });
  return { project, events };
}

export function updateProject(data: WorkspaceData, projectId: ID, patch: ProjectPatch, ctx: MutationContext): void {
  const project = data.projects[projectId];
  if (!project) return;
  const changes: string[] = [];
  if (patch.name !== undefined && patch.name.trim() && patch.name !== project.name) {
    project.name = patch.name.trim();
    changes.push("renamed the project");
  }
  if (patch.description !== undefined && patch.description !== project.description) {
    project.description = patch.description;
    changes.push("updated the description");
  }
  if (patch.color !== undefined && patch.color !== project.color) {
    project.color = patch.color;
    changes.push("changed the color");
  }
  if (patch.startDate !== undefined && patch.startDate !== project.startDate) {
    project.startDate = patch.startDate;
    changes.push("changed the start date");
  }
  if (patch.dueDate !== undefined && patch.dueDate !== project.dueDate) {
    project.dueDate = patch.dueDate;
    changes.push("changed the due date");
  }
  if (patch.customFieldIds !== undefined) {
    project.customFieldIds = patch.customFieldIds.filter((id) => data.customFields[id]);
    changes.push("updated custom fields");
  }
  if (patch.memberIds !== undefined) {
    project.memberIds = patch.memberIds.filter((id) => data.users[id]);
    changes.push("updated members");
  }
  if (patch.archived !== undefined && patch.archived !== project.archived) {
    project.archived = patch.archived;
    changes.push(patch.archived ? "archived the project" : "restored the project");
  }
  if (patch.status !== undefined && patch.status !== project.status) {
    project.status = patch.status;
    const label = PROJECT_STATUS_META[patch.status].label;
    changes.push(`set the status to ${label}`);
    for (const memberId of project.memberIds) {
      notify(data, ctx, {
        type: "project_update",
        recipientId: memberId,
        projectId,
        title: `${project.name} is now ${label}`,
        body: `${actorName(data, ctx)} updated the project status.`,
      });
    }
  }
  if (changes.length) {
    project.updatedAt = ctx.now;
    logActivity(data, ctx, { type: "updated", projectId, message: `${actorName(data, ctx)} ${changes.join(", ")}` });
  }
}

export function toggleProjectFavorite(data: WorkspaceData, projectId: ID, ctx: MutationContext): void {
  const project = data.projects[projectId];
  if (!project) return;
  project.favorite = !project.favorite;
  project.updatedAt = ctx.now;
}

/** Removes a project and everything scoped to it. */
export function deleteProject(data: WorkspaceData, projectId: ID, ctx: MutationContext): void {
  const project = data.projects[projectId];
  if (!project) return;
  for (const task of Object.values(data.tasks)) if (task.projectId === projectId) deleteTask(data, task.id, ctx);
  for (const section of Object.values(data.sections)) if (section.projectId === projectId) delete data.sections[section.id];
  for (const automation of Object.values(data.automations)) {
    if (automation.projectId !== projectId) continue;
    for (const run of Object.values(data.automationRuns))
      if (run.automationId === automation.id) delete data.automationRuns[run.id];
    delete data.automations[automation.id];
  }
  for (const form of Object.values(data.forms)) {
    if (form.projectId !== projectId) continue;
    for (const submission of Object.values(data.formSubmissions))
      if (submission.formId === form.id) delete data.formSubmissions[submission.id];
    delete data.forms[form.id];
  }
  for (const activity of Object.values(data.activities))
    if (activity.projectId === projectId) delete data.activities[activity.id];
  for (const notification of Object.values(data.notifications))
    if (notification.projectId === projectId) delete data.notifications[notification.id];
  delete data.projects[projectId];
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

export function addSection(
  data: WorkspaceData,
  projectId: ID,
  name: string,
  ctx: MutationContext,
  index?: number,
): Section | null {
  if (!data.projects[projectId]) return null;
  const siblings = projectSections(data, projectId);
  const section: Section = {
    id: createId("sec"),
    projectId,
    name: name.trim() || "Untitled section",
    order: siblings.length,
    createdAt: ctx.now,
  };
  data.sections[section.id] = section;
  const at = index === undefined ? siblings.length : Math.max(0, Math.min(index, siblings.length));
  siblings.splice(at, 0, section);
  renumberSections(siblings);
  logActivity(data, ctx, {
    type: "created",
    projectId,
    message: `${actorName(data, ctx)} added section "${section.name}"`,
  });
  return section;
}

export function renameSection(data: WorkspaceData, sectionId: ID, name: string, ctx: MutationContext): void {
  const section = data.sections[sectionId];
  if (!section || !name.trim() || section.name === name.trim()) return;
  const previous = section.name;
  section.name = name.trim();
  logActivity(data, ctx, {
    type: "updated",
    projectId: section.projectId,
    message: `${actorName(data, ctx)} renamed section "${previous}" to "${section.name}"`,
  });
}

/**
 * Deletes a section. Tasks move to `moveTasksTo` (or the nearest remaining
 * section) unless `deleteTasks` is set, in which case they are removed too.
 */
export function deleteSection(
  data: WorkspaceData,
  sectionId: ID,
  ctx: MutationContext,
  options?: { moveTasksTo?: ID | null; deleteTasks?: boolean },
): DomainEvent[] {
  const section = data.sections[sectionId];
  if (!section) return [];
  const events: DomainEvent[] = [];
  const siblings = projectSections(data, section.projectId).filter((s) => s.id !== sectionId);
  const tasks = Object.values(data.tasks).filter((t) => t.sectionId === sectionId);

  if (options?.deleteTasks) {
    for (const task of tasks) deleteTask(data, task.id, ctx);
  } else {
    const fallback =
      (options?.moveTasksTo && data.sections[options.moveTasksTo]) ||
      siblings.find((s) => s.order < section.order && s.order === section.order - 1) ||
      siblings[0] ||
      null;
    const existing = fallback
      ? Object.values(data.tasks)
          .filter((t) => t.sectionId === fallback.id)
          .sort((a, b) => a.order - b.order).length
      : 0;
    tasks
      .sort((a, b) => a.order - b.order)
      .forEach((task, index) => {
        task.sectionId = fallback ? fallback.id : null;
        task.order = existing + index;
        task.updatedAt = ctx.now;
      });
  }
  delete data.sections[sectionId];
  for (const form of Object.values(data.forms)) {
    if (form.sectionId !== sectionId) continue;
    form.sectionId = null;
    form.updatedAt = ctx.now;
  }
  // A removed target must not silently broaden or execute a rule. Keep the
  // rule visible but disabled, with its unavailable section references cleared.
  for (const automation of Object.values(data.automations)) {
    const triggerUsesSection = automation.trigger.type === "task_moved_to_section" && automation.trigger.sectionId === sectionId;
    const conditionUsesSection = automation.conditions.some((condition) => condition.type === "section_equals" && condition.sectionId === sectionId);
    const actionUsesSection = automation.actions.some((action) => action.type === "move_to_section" && action.sectionId === sectionId);
    if (!triggerUsesSection && !conditionUsesSection && !actionUsesSection) continue;
    if (triggerUsesSection) automation.trigger = { type: "task_moved_to_section", sectionId: null };
    automation.conditions = automation.conditions.filter((condition) => condition.type !== "section_equals" || condition.sectionId !== sectionId);
    automation.actions = automation.actions.filter((action) => action.type !== "move_to_section" || action.sectionId !== sectionId);
    automation.enabled = false;
    automation.updatedAt = ctx.now;
  }
  renumberSections(siblings);
  logActivity(data, ctx, {
    type: "deleted",
    projectId: section.projectId,
    message: `${actorName(data, ctx)} deleted section "${section.name}"`,
  });
  return events;
}

export function moveSection(data: WorkspaceData, sectionId: ID, toIndex: number, ctx: MutationContext): void {
  const section = data.sections[sectionId];
  if (!section) return;
  const siblings = projectSections(data, section.projectId).filter((s) => s.id !== sectionId);
  const at = Math.max(0, Math.min(toIndex, siblings.length));
  siblings.splice(at, 0, section);
  renumberSections(siblings);
  const project = data.projects[section.projectId];
  if (project) project.updatedAt = ctx.now;
}
