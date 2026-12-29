import type { WorkspaceData } from "@worker/types";
import {
  WORKSPACE_SCHEMA_VERSION,
  TASK_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  PROJECT_STATUSES,
  MY_TASKS_SECTIONS,
  CUSTOM_FIELD_TYPES,
  FORM_FIELD_TYPES,
} from "@worker/types";
import { BUILT_IN_TEMPLATES } from "@worker/repository/seed/demo-data";
import { assertWorkspaceCapacity, WorkerCapacityError } from "@worker/lib/worker-limits";

export class WorkerValidationError extends Error {
  readonly code = "worker/invalid-workspace";

  constructor(readonly path: string, detail: string) {
    super(`工作者資料格式錯誤（${path}）：${detail}。原有資料未被取代。`);
    this.name = "WorkerValidationError";
  }
}

type Parser = (value: unknown, path: string) => unknown;
type Shape = Record<string, Parser>;
const MAX_ITEMS = 50_000;
const MAX_TEXT = 256 * 1024;
const MAX_TITLE = 1024;
const MAX_NAME = 256;
const hasOwn = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
const unsafeKey = (key: string) => key === "prototype" || hasOwn(Object.prototype, key);
function fail(path: string, detail: string): never { throw new WorkerValidationError(path, detail); }

function record(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(path, "必須是物件，不能是 null 或陣列");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail(path, "僅接受一般 JSON 物件");
  const keys = Reflect.ownKeys(value);
  if (keys.length > MAX_ITEMS) fail(path, "物件項目過多");
  for (const key of keys) {
    if (typeof key !== "string" || unsafeKey(key)) fail(path, "含不安全的物件鍵名");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !hasOwn(descriptor, "value")) fail(path, "不接受 getter、setter 或隱藏欄位");
  }
  return value as Record<string, unknown>;
}

function object(shape: Shape): Parser {
  return (value, path) => {
    const input = record(value, path);
    for (const key of Object.keys(input)) if (!hasOwn(shape, key)) fail(`${path}.${key}`, "含此版本不支援的欄位");
    const result: Record<string, unknown> = {};
    for (const [key, parser] of Object.entries(shape)) {
      if (!hasOwn(input, key)) fail(`${path}.${key}`, "缺少必要欄位");
      result[key] = parser(input[key], `${path}.${key}`);
    }
    return result;
  };
}

function text(maximum: number, nonempty = false): Parser {
  return (value, path) => {
    if (typeof value !== "string") fail(path, "必須是文字");
    if (value.length > maximum) fail(path, `文字不可超過 ${maximum} 個字元`);
    if (nonempty && !value.trim()) fail(path, "文字不可空白");
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(value)) fail(path, "文字含不支援的控制字元");
    return value;
  };
}

const id: Parser = (value, path) => {
  const result = text(128, true)(value, path) as string;
  if (!/^[A-Za-z0-9_.:@-]+$/.test(result) || unsafeKey(result)) fail(path, "識別碼含不安全或不支援的字元");
  return result;
};
const name = text(MAX_NAME, true);
const title = text(MAX_TITLE, true);
const longText = text(MAX_TEXT);
const boolean: Parser = (value, path) => typeof value === "boolean" ? value : fail(path, "必須是布林值");
const finiteNumber: Parser = (value, path) => {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) fail(path, "必須是有限且可安全表示的數字");
  return value;
};
const unsignedInteger: Parser = (value, path) => {
  finiteNumber(value, path);
  if (!Number.isSafeInteger(value) || (value as number) < 0) fail(path, "必須是非負整數");
  return value;
};
const offsetDays: Parser = (value, path) => {
  finiteNumber(value, path);
  if (!Number.isSafeInteger(value) || Math.abs(value as number) > 36_500) fail(path, "日期偏移必須是 ±36500 以內的整數");
  return value;
};
const nullable = (parser: Parser): Parser => (value, path) => value === null ? null : parser(value, path);
const oneOf = (values: readonly string[]): Parser => (value, path) => {
  if (typeof value !== "string" || !values.includes(value)) fail(path, "含不支援的選項");
  return value;
};
const date: Parser = (value, path) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(path, "日期必須是 YYYY-MM-DD");
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) fail(path, "日期不存在");
  return value;
};
const timestamp: Parser = (value, path) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(value)) fail(path, "時間必須是包含時區的 ISO-8601 格式");
  date(value.slice(0, 10), path);
  if (!Number.isFinite(Date.parse(value))) fail(path, "時間不存在");
  return value;
};
const color: Parser = (value, path) => {
  if (typeof value !== "string" || !/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) fail(path, "顏色必須是十六進位色碼");
  return value;
};
const email: Parser = (value, path) => {
  const result = text(320)(value, path) as string;
  if (result && !/^[^\s@]+@[^\s@]+$/.test(result)) fail(path, "電子郵件格式不正確");
  return result;
};

function array(parser: Parser, unique = false): Parser {
  return (value, path) => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) fail(path, "必須是一般陣列");
    if (value.length > MAX_ITEMS) fail(path, "陣列項目過多");
    if (Reflect.ownKeys(value).length !== value.length + 1) fail(path, "不接受稀疏陣列或額外的陣列欄位");
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !hasOwn(descriptor, "value")) fail(`${path}[${index}]`, "不接受 getter 或 setter");
      result.push(parser(descriptor.value, `${path}[${index}]`));
    }
    if (unique && new Set(result).size !== result.length) fail(path, "陣列含重複項目");
    return result;
  };
}

function valueMap(parser: Parser): Parser {
  return (value, path) => {
    const input = record(value, path);
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(input)) {
      id(key, `${path} 的鍵名`);
      result[key] = parser(entry, `${path}.${key}`);
    }
    return result;
  };
}

function entities(shape: Shape): Parser {
  return valueMap(object(shape));
}

/** Absolute web links only. A link is metadata; its remote file is not uploaded. */
export function validateAttachmentURL(value: string | null, path = "附件網址"): string | null {
  if (value === null) return null;
  const input = text(2048, true)(value, path) as string;
  if (/[\u0000-\u0020\u007f-\u009f\\]/.test(input)) fail(path, "網址不可含控制字元、空白或反斜線");
  let decoded: string;
  try { decoded = decodeURIComponent(input); } catch { return fail(path, "網址的百分比編碼不正確"); }
  if (/[\u0000-\u001f\u007f-\u009f]/.test(decoded)) fail(path, "網址不可含編碼後的控制字元");
  if (!/^https?:\/\//i.test(input)) fail(path, "網址僅接受 http 或 https");
  let parsed: URL;
  try { parsed = new URL(input); } catch { return fail(path, "網址無法解析"); }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) fail(path, "網址僅接受有效的 http 或 https");
  const authority = input.slice(input.indexOf("//") + 2).split(/[/?#]/, 1)[0];
  if (parsed.username || parsed.password || authority.includes("@")) fail(path, "網址不可包含帳號或密碼");
  if (parsed.href.length > 2048) fail(path, "標準化後的網址過長");
  return parsed.href;
}

const triggerTypes = ["task_created", "task_moved_to_section", "task_completed", "due_date_reached", "status_changed", "approval_approved"] as const;
const triggerShapes: Record<string, Shape> = {
  task_created: { type: oneOf(["task_created"]) },
  task_moved_to_section: { type: oneOf(["task_moved_to_section"]), sectionId: nullable(id) },
  task_completed: { type: oneOf(["task_completed"]) },
  due_date_reached: { type: oneOf(["due_date_reached"]) },
  status_changed: { type: oneOf(["status_changed"]), status: nullable(oneOf(TASK_STATUSES)) },
  approval_approved: { type: oneOf(["approval_approved"]) },
};
const conditionShapes: Record<string, Shape> = {
  section_equals: { type: oneOf(["section_equals"]), sectionId: id },
  priority_equals: { type: oneOf(["priority_equals"]), priority: oneOf(TASK_PRIORITIES) },
  status_equals: { type: oneOf(["status_equals"]), status: oneOf(TASK_STATUSES) },
  task_type_equals: { type: oneOf(["task_type_equals"]), taskType: oneOf(TASK_TYPES) },
};
const actionShapes: Record<string, Shape> = {
  move_to_section: { type: oneOf(["move_to_section"]), sectionId: id },
  mark_complete: { type: oneOf(["mark_complete"]) },
  change_priority: { type: oneOf(["change_priority"]), priority: oneOf(TASK_PRIORITIES) },
  change_status: { type: oneOf(["change_status"]), status: oneOf(TASK_STATUSES) },
  add_comment: { type: oneOf(["add_comment"]), body: longText },
};
const union = (shapes: Record<string, Shape>): Parser => (value, path) => {
  const input = record(value, path);
  if (typeof input.type !== "string" || !hasOwn(shapes, input.type)) fail(`${path}.type`, "含不支援的規則類型");
  return object(shapes[input.type])(input, path);
};
const customValue: Parser = (value, path) => {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return finiteNumber(value, path);
  return longText(value, path);
};
const attachmentShape: Shape = { id, name: title, url: (value, path) => validateAttachmentURL(value as string | null, path), sizeLabel: nullable(text(128)), addedAt: timestamp };
const formFieldShape: Shape = { id, label: title, type: oneOf(FORM_FIELD_TYPES), required: boolean, placeholder: text(MAX_TITLE), options: array(text(MAX_TITLE, true), true), mapping: oneOf(["task_title", "task_description", "none"]) };
const templateTaskShape: Shape = { title, sectionIndex: unsignedInteger, type: oneOf(TASK_TYPES), priority: oneOf(TASK_PRIORITIES), dueOffsetDays: nullable(offsetDays) };
const collectionShapes: Record<string, Shape> = {
  users: { id, name, email, initials: text(16, true), color, title: text(MAX_TITLE) },
  projects: { id, name, description: longText, color, status: oneOf(PROJECT_STATUSES), startDate: nullable(date), dueDate: nullable(date), favorite: boolean, ownerId: id, memberIds: array(id, true), customFieldIds: array(id, true), templateId: nullable(id), archived: boolean, createdAt: timestamp, updatedAt: timestamp },
  sections: { id, projectId: id, name, order: unsignedInteger, createdAt: timestamp },
  tasks: { id, title, description: longText, type: oneOf(TASK_TYPES), projectId: nullable(id), sectionId: nullable(id), assigneeId: nullable(id), approverId: nullable(id), approvalStatus: nullable(oneOf(["pending", "approved", "changes_requested"])), status: oneOf(TASK_STATUSES), priority: oneOf(TASK_PRIORITIES), startDate: nullable(date), dueDate: nullable(date), completed: boolean, completedAt: nullable(timestamp), order: unsignedInteger, myTasksSection: oneOf(MY_TASKS_SECTIONS), myTasksOrder: unsignedInteger, dependencyIds: array(id, true), attachments: array(object(attachmentShape)), customFieldValues: valueMap(customValue), createdBy: nullable(id), createdAt: timestamp, updatedAt: timestamp },
  subtasks: { id, taskId: id, title, completed: boolean, assigneeId: nullable(id), dueDate: nullable(date), order: unsignedInteger, createdAt: timestamp },
  comments: { id, taskId: id, authorId: nullable(id), body: longText, isSystem: boolean, createdAt: timestamp },
  notifications: { id, type: oneOf(["task_assigned", "task_completed", "comment_added", "mention", "due_date_changed", "approval_requested", "project_update"]), recipientId: id, actorId: nullable(id), taskId: nullable(id), projectId: nullable(id), title, body: longText, read: boolean, bookmarked: boolean, archived: boolean, isMention: boolean, createdAt: timestamp },
  activities: { id, type: oneOf(["created", "updated", "completed", "reopened", "moved", "assigned", "commented", "approved", "changes_requested", "subtask", "dependency", "attachment", "automation", "deleted"]), taskId: nullable(id), projectId: nullable(id), actorId: nullable(id), message: longText, createdAt: timestamp },
  automations: { id, name, projectId: id, enabled: boolean, trigger: union(triggerShapes), conditions: array(union(conditionShapes)), actions: array(union(actionShapes)), runCount: unsignedInteger, lastRunAt: nullable(timestamp), createdAt: timestamp, updatedAt: timestamp },
  automationRuns: { id, automationId: id, taskId: id, trigger: oneOf(triggerTypes), dueDate: nullable(date), summary: longText, createdAt: timestamp },
  customFields: { id, name, type: oneOf(CUSTOM_FIELD_TYPES), description: longText, options: array(text(MAX_TITLE, true), true), createdAt: timestamp },
  forms: { id, name, description: longText, projectId: id, sectionId: nullable(id), fields: array(object(formFieldShape)), submissionCount: unsignedInteger, createdAt: timestamp, updatedAt: timestamp },
  formSubmissions: { id, formId: id, taskId: id, values: valueMap(longText), submittedAt: timestamp },
  templates: { id, name, description: longText, icon: text(128, true), color, sections: array(name), tasks: array(object(templateTaskShape)), builtIn: boolean, createdAt: timestamp },
};
const workspaceShape: Shape = {
  version: (value, path) => value === WORKSPACE_SCHEMA_VERSION ? value : fail(path, "只接受第 2 版工作區備份"),
  workspaceName: name,
  currentUserId: id,
  ...Object.fromEntries(Object.entries(collectionShapes).map(([key, shape]) => [key, entities(shape)])),
  meta: object({ seededAt: timestamp, updatedAt: timestamp }),
};

function reference(collection: Record<string, unknown>, value: string | null, path: string): void {
  if (value !== null && !hasOwn(collection, value)) fail(path, "參照的資料不存在");
}
function nestedIds(entries: Array<{ id: string }>, path: string): void {
  const ids = entries.map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) fail(path, "識別碼不可重複");
}

function validateReferences(data: WorkspaceData, uid: string): void {
  // This is a private uid-owned snapshot. Imported users never grant membership.
  if (data.currentUserId !== uid || Object.keys(data.users).length !== 1 || !hasOwn(data.users, uid)) {
    fail("users/currentUserId", "僅可匯入目前 EVONCHAT 帳號的私人工作區；多人示範備份或其他帳號資料無法安全轉換");
  }
  for (const key of Object.keys(collectionShapes)) {
    for (const [entityId, entity] of Object.entries(data[key as keyof WorkspaceData] as Record<string, { id: string }>)) {
      if (entity.id !== entityId) fail(`${key}.${entityId}.id`, "實體識別碼與集合鍵名不一致");
    }
  }
  for (const project of Object.values(data.projects)) {
    reference(data.users, project.ownerId, `projects.${project.id}.ownerId`);
    project.memberIds.forEach((entry) => reference(data.users, entry, `projects.${project.id}.memberIds`));
    project.customFieldIds.forEach((entry) => reference(data.customFields, entry, `projects.${project.id}.customFieldIds`));
    reference(data.templates, project.templateId, `projects.${project.id}.templateId`);
  }
  for (const section of Object.values(data.sections)) reference(data.projects, section.projectId, `sections.${section.id}.projectId`);
  for (const task of Object.values(data.tasks)) {
    const path = `tasks.${task.id}`;
    reference(data.projects, task.projectId, `${path}.projectId`);
    reference(data.sections, task.sectionId, `${path}.sectionId`);
    if (task.sectionId && data.sections[task.sectionId].projectId !== task.projectId) fail(`${path}.sectionId`, "區段不屬於任務的專案");
    for (const key of ["assigneeId", "approverId", "createdBy"] as const) reference(data.users, task[key], `${path}.${key}`);
    if (task.type === "approval" ? task.approvalStatus === null : task.approvalStatus !== null || task.approverId !== null) fail(`${path}.approvalStatus`, "審批欄位與任務類型不一致");
    if (task.completed !== (task.status === "done") || task.completed !== (task.completedAt !== null)) fail(`${path}.completed`, "完成狀態與時間不一致");
    nestedIds(task.attachments, `${path}.attachments`);
    for (const dependency of task.dependencyIds) {
      reference(data.tasks, dependency, `${path}.dependencyIds`);
      if (dependency === task.id) fail(`${path}.dependencyIds`, "任務不可依賴自身");
    }
    for (const [fieldId, value] of Object.entries(task.customFieldValues)) {
      reference(data.customFields, fieldId, `${path}.customFieldValues.${fieldId}`);
      const field = data.customFields[fieldId];
      if (value === null) continue;
      const expectedType = field.type === "number" ? "number" : field.type === "checkbox" ? "boolean" : "string";
      if (typeof value !== expectedType) fail(`${path}.customFieldValues.${fieldId}`, "值與自訂欄位類型不一致");
      if (field.type === "dropdown" && !field.options.includes(value as string)) fail(`${path}.customFieldValues.${fieldId}`, "下拉選項不存在");
    }
  }
  for (const subtask of Object.values(data.subtasks)) {
    reference(data.tasks, subtask.taskId, `subtasks.${subtask.id}.taskId`);
    reference(data.users, subtask.assigneeId, `subtasks.${subtask.id}.assigneeId`);
  }
  for (const comment of Object.values(data.comments)) {
    reference(data.tasks, comment.taskId, `comments.${comment.id}.taskId`);
    reference(data.users, comment.authorId, `comments.${comment.id}.authorId`);
  }
  for (const activity of [...Object.values(data.activities), ...Object.values(data.notifications)]) {
    const path = `activities/notifications.${activity.id}`;
    reference(data.tasks, activity.taskId, `${path}.taskId`);
    reference(data.projects, activity.projectId, `${path}.projectId`);
    reference(data.users, activity.actorId, `${path}.actorId`);
    if ("recipientId" in activity) reference(data.users, activity.recipientId, `${path}.recipientId`);
  }
  const sectionInProject = (sectionId: string | null, projectId: string, path: string) => {
    reference(data.sections, sectionId, path);
    if (sectionId && data.sections[sectionId].projectId !== projectId) fail(path, "區段不屬於規則或表單的專案");
  };
  for (const automation of Object.values(data.automations)) {
    const path = `automations.${automation.id}`;
    reference(data.projects, automation.projectId, `${path}.projectId`);
    if (automation.trigger.type === "task_moved_to_section") sectionInProject(automation.trigger.sectionId, automation.projectId, `${path}.trigger.sectionId`);
    for (const [index, condition] of automation.conditions.entries()) if (condition.type === "section_equals") sectionInProject(condition.sectionId, automation.projectId, `${path}.conditions[${index}].sectionId`);
    for (const [index, action] of automation.actions.entries()) if (action.type === "move_to_section") sectionInProject(action.sectionId, automation.projectId, `${path}.actions[${index}].sectionId`);
  }
  for (const run of Object.values(data.automationRuns)) {
    reference(data.automations, run.automationId, `automationRuns.${run.id}.automationId`);
    reference(data.tasks, run.taskId, `automationRuns.${run.id}.taskId`);
    if ((run.trigger === "due_date_reached") !== (run.dueDate !== null)) fail(`automationRuns.${run.id}.dueDate`, "到期觸發與日期不一致");
  }
  for (const form of Object.values(data.forms)) {
    reference(data.projects, form.projectId, `forms.${form.id}.projectId`);
    sectionInProject(form.sectionId, form.projectId, `forms.${form.id}.sectionId`);
    nestedIds(form.fields, `forms.${form.id}.fields`);
  }
  for (const submission of Object.values(data.formSubmissions)) {
    const path = `formSubmissions.${submission.id}`;
    reference(data.forms, submission.formId, `${path}.formId`);
    reference(data.tasks, submission.taskId, `${path}.taskId`);
    const fields = new Set(data.forms[submission.formId].fields.map((field) => field.id));
    for (const fieldId of Object.keys(submission.values)) if (!fields.has(fieldId)) fail(`${path}.values.${fieldId}`, "參照的表單欄位不存在");
  }
  for (const template of Object.values(data.templates)) {
    for (const [index, task] of template.tasks.entries()) if (task.sectionIndex >= template.sections.length) fail(`templates.${template.id}.tasks[${index}].sectionIndex`, "模板區段索引不存在");
  }
}

/** Strict v2 validation returns a fresh JSON snapshot; it never edits raw. */
export function validateWorkerWorkspace(raw: unknown, uid: string): WorkspaceData {
  try {
    id(uid, "EVONCHAT uid");
    const data = object(workspaceShape)(raw, "workspace") as unknown as WorkspaceData;
    validateReferences(data, uid);
    assertWorkspaceCapacity(data);
    return data;
  } catch (error) {
    if (error instanceof WorkerValidationError || error instanceof WorkerCapacityError) throw error;
    return fail("workspace", "資料包含無法安全讀取或序列化的物件");
  }
}

/** Reject oversized JSON before parsing or allocating its object graph. */
export function parseWorkerWorkspace(json: string, uid: string): WorkspaceData {
  if (typeof json !== "string") fail("JSON", "備份必須是 JSON 文字");
  assertWorkspaceCapacity(json);
  let parsed: unknown;
  try { parsed = JSON.parse(json); } catch { return fail("JSON", "備份不是有效的 JSON"); }
  return validateWorkerWorkspace(parsed, uid);
}

export interface PrivateWorkerIdentity { uid: string; name?: string; email?: string }

/** Only the signed-in individual plus templates: no demo members or projects. */
export function createPrivateWorkspace(identity: PrivateWorkerIdentity): WorkspaceData {
  record(identity, "EVONCHAT identity");
  id(identity.uid, "EVONCHAT uid");
  const personalEmail = email(identity.email ?? "", "EVONCHAT email") as string;
  const providedName = text(MAX_NAME)(identity.name ?? "", "EVONCHAT name") as string;
  const personalName = name(providedName.trim() || personalEmail.split("@")[0] || "我", "EVONCHAT name") as string;
  const initials = Array.from(personalName).slice(0, 2).join("").toUpperCase();
  const now = new Date().toISOString();
  return validateWorkerWorkspace({
    version: WORKSPACE_SCHEMA_VERSION,
    workspaceName: "我的工作區",
    currentUserId: identity.uid,
    users: { [identity.uid]: { id: identity.uid, name: personalName, email: personalEmail, initials, color: "#2563eb", title: "" } },
    projects: {}, sections: {}, tasks: {}, subtasks: {}, comments: {}, notifications: {}, activities: {},
    automations: {}, automationRuns: {}, customFields: {}, forms: {}, formSubmissions: {},
    templates: Object.fromEntries(BUILT_IN_TEMPLATES.map((template) => [template.id, template])),
    meta: { seededAt: now, updatedAt: now },
  }, identity.uid);
}
