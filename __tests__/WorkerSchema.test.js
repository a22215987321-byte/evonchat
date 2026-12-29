import {
  createPrivateWorkspace,
  parseWorkerWorkspace,
  validateWorkerWorkspace,
  validateAttachmentURL,
  WorkerValidationError,
} from "@worker/lib/worker-schema";
import {
  WORKER_CAPACITY_BYTES,
  WORKER_CHUNK_BYTES,
  WORKER_MAX_CHUNKS,
  workspaceByteSize,
  assertWorkspaceCapacity,
  utf8ByteSize,
  WorkerCapacityError,
} from "@worker/lib/worker-limits";
import * as projects from "@worker/lib/domain/projects";
import * as tasks from "@worker/lib/domain/tasks";
import * as workflow from "@worker/lib/domain/workflow";
import { createDemoWorkspace } from "@worker/repository/seed/demo-data";

const uid = "evon_alice";
const context = { now: "2026-10-07T08:00:00.000Z", actorId: uid, source: "user" };
const clone = (value) => JSON.parse(JSON.stringify(value));

function fixture() {
  const data = createPrivateWorkspace({ uid, name: "艾文", email: "alice@example.com" });
  const { project } = projects.createProject(data, { name: "我的專案" }, context);
  const sections = Object.values(data.sections).filter((section) => section.projectId === project.id);
  const { task } = tasks.createTask(data, { title: "完成第一項工作", projectId: project.id, assigneeId: uid }, context);
  const field = workflow.createCustomField(data, { name: "渠道", type: "dropdown", options: ["Web", "App"] }, context);
  project.customFieldIds.push(field.id);
  task.customFieldValues[field.id] = "Web";
  const form = workflow.createForm(data, {
    name: "任務表單", projectId: project.id, sectionId: sections[0].id,
    fields: [{ label: "工作內容", type: "text", required: true, placeholder: "", options: [], mapping: "task_title" }],
  }, context);
  return { data, project, sections, task, field, form };
}

describe("private worker workspace validation", () => {
  test("bootstrap contains only the signed-in person and independent built-in templates", () => {
    const data = createPrivateWorkspace({ uid, name: "艾文", email: "alice@example.com" });
    expect(data.currentUserId).toBe(uid);
    expect(Object.keys(data.users)).toEqual([uid]);
    expect(data.users[uid].name).toBe("艾文");
    expect(data.projects).toEqual({});
    expect(data.tasks).toEqual({});
    expect(Object.values(data.templates).every((template) => template.builtIn)).toBe(true);
    expect(Object.keys(data.templates).length).toBeGreaterThan(0);
    expect(workspaceByteSize(data)).toBeLessThan(WORKER_CAPACITY_BYTES);
    const other = createPrivateWorkspace({ uid: "evon_bob" });
    data.templates.tpl_general.sections.push("私用欄位");
    expect(other.templates.tpl_general.sections).not.toContain("私用欄位");
  });

  test("validates the complete domain snapshot and returns a deep copy without editing input", () => {
    const { data, task } = fixture();
    tasks.addAttachment(data, task.id, { name: "網址", url: "HTTPS://Example.COM" }, context);
    const original = JSON.stringify(data);
    const result = validateWorkerWorkspace(data, uid);
    expect(JSON.stringify(data)).toBe(original);
    expect(result).not.toBe(data);
    expect(result.tasks[task.id]).not.toBe(data.tasks[task.id]);
    expect(result.tasks[task.id].attachments[0].url).toBe("https://example.com/");
    result.tasks[task.id].title = "另一次修改";
    expect(data.tasks[task.id].title).toBe("完成第一項工作");
    expect(parseWorkerWorkspace(JSON.stringify(result), uid)).toEqual(result);
  });

  test.each(["users", "projects", "sections", "tasks", "subtasks", "comments", "notifications", "activities", "automations", "automationRuns", "customFields", "forms", "formSubmissions", "templates"])("rejects null %s entities", (collection) => {
    const { data } = fixture();
    data[collection].bad_entity = null;
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
  });

  test.each([null, [], { version: 2 }])("rejects incomplete or non-object roots", (raw) => {
    expect(() => validateWorkerWorkspace(raw, uid)).toThrow(WorkerValidationError);
  });

  test.each([
    ["status", "hacked"], ["priority", "critical"], ["type", "script"],
    ["myTasksSection", "tomorrow"], ["attachments", null], ["dependencyIds", {}],
    ["customFieldValues", null], ["completed", 1], ["order", NaN],
    ["myTasksOrder", Infinity], ["order", -1], ["order", 0.5],
    ["dueDate", "2026-02-30"], ["createdAt", "2026-10-07"],
  ])("rejects invalid task %s", (key, value) => {
    const { data, task } = fixture();
    task[key] = value;
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
  });

  test("rejects excessive strings without truncating or overwriting existing objects", () => {
    const { data, task } = fixture();
    const existing = clone(data);
    const incoming = clone(data);
    incoming.tasks[task.id].description = "字".repeat(256 * 1024 + 1);
    const serializedIncoming = JSON.stringify(incoming);
    expect(() => parseWorkerWorkspace(serializedIncoming, uid)).toThrow(WorkerValidationError);
    expect(data).toEqual(existing);
    expect(JSON.stringify(incoming)).toBe(serializedIncoming);
  });

  test("rejects every unsafe key, unsafe id, custom prototype, and accessor without reading getters", () => {
    for (const key of ["__proto__", "constructor", "prototype", "toString", "hasOwnProperty"]) {
      const { data } = fixture();
      Object.defineProperty(data.tasks, key, { value: null, enumerable: true });
      expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
    }
    const { data, task } = fixture();
    const getter = jest.fn(() => "unexpected");
    Object.defineProperty(task, "title", { get: getter, enumerable: true });
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
    expect(getter).not.toHaveBeenCalled();
    expect(() => validateWorkerWorkspace(Object.create(data), uid)).toThrow(WorkerValidationError);
    expect(() => createPrivateWorkspace({ uid: "__proto__" })).toThrow(WorkerValidationError);
  });

  test("rejects sparse and accessor arrays without invoking a getter", () => {
    const { data, task } = fixture();
    task.dependencyIds = new Array(2);
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
    const getter = jest.fn(() => task.id);
    task.dependencyIds = [];
    Object.defineProperty(task.dependencyIds, "0", { get: getter, enumerable: true });
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
    expect(getter).not.toHaveBeenCalled();
  });

  test("reports hostile object reads as a validation error", () => {
    const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("hostile read"); } });
    expect(() => validateWorkerWorkspace(hostile, uid)).toThrow(WorkerValidationError);
    expect(() => createPrivateWorkspace({ uid, name: 7 })).toThrow(WorkerValidationError);
  });

  test.each(["projectId", "sectionId", "assigneeId", "approverId", "createdBy"])("rejects dangling %s references", (key) => {
    const { data, task } = fixture();
    task[key] = "missing_entity";
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
  });

  test("rejects mismatched entity keys, cross-project sections, bad custom values and template indices", () => {
    let built = fixture();
    built.task.id = "different_id";
    expect(() => validateWorkerWorkspace(built.data, uid)).toThrow(WorkerValidationError);
    built = fixture();
    const { project: other } = projects.createProject(built.data, { name: "另一專案" }, context);
    built.task.sectionId = Object.values(built.data.sections).find((section) => section.projectId === other.id).id;
    expect(() => validateWorkerWorkspace(built.data, uid)).toThrow(WorkerValidationError);
    built = fixture();
    built.task.customFieldValues[built.field.id] = 7;
    expect(() => validateWorkerWorkspace(built.data, uid)).toThrow(WorkerValidationError);
    built = fixture();
    built.data.templates.tpl_general.tasks[0].sectionIndex = 999;
    expect(() => validateWorkerWorkspace(built.data, uid)).toThrow(WorkerValidationError);
  });

  test("rejects foreign owners, foreign users/current user and legacy demo instead of guessing access rights", () => {
    const { data, project } = fixture();
    const original = JSON.stringify(data);
    expect(() => validateWorkerWorkspace(data, "evon_bob")).toThrow(/目前 EVONCHAT 帳號/);
    expect(JSON.stringify(data)).toBe(original);
    const foreign = clone(data);
    foreign.users.evon_bob = { ...foreign.users[uid], id: "evon_bob" };
    expect(() => validateWorkerWorkspace(foreign, uid)).toThrow(/多人示範/);
    project.ownerId = "evon_bob";
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(/參照/);
    expect(() => parseWorkerWorkspace(JSON.stringify(createDemoWorkspace()), uid)).toThrow(WorkerValidationError);
  });

  test("validates automation discriminated unions and references", () => {
    const { data, project } = fixture();
    const rule = workflow.createAutomation(data, { name: "完成規則", projectId: project.id, trigger: { type: "task_completed" }, actions: [{ type: "mark_complete" }] }, context);
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
    rule.trigger = { type: "status_changed", status: "unknown" };
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
    rule.trigger = { type: "task_completed", unwanted: true };
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
    rule.trigger = { type: "task_completed" };
    rule.actions = [{ type: "move_to_section", sectionId: "missing" }];
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerValidationError);
  });

  test("supports hundreds of ordinary tasks within the byte quota", () => {
    const { data, task } = fixture();
    for (let index = 0; index < 300; index += 1) {
      const taskId = `task_scale_${index}`;
      data.tasks[taskId] = { ...clone(task), id: taskId, order: index + 1, myTasksOrder: index + 1 };
    }
    expect(Object.keys(validateWorkerWorkspace(data, uid).tasks)).toHaveLength(301);
  });
});

describe("safe attachment links", () => {
  test.each(["javascript:alert(1)", "data:text/html,x", "ftp://example.com", "//example.com", "https://name:secret@example.com", "https://@example.com", "https://example.com/\nfile", "https://example.com/%0A", "https://example.com/%C2%85", "https:\\example.com", "https://example.com/%zz"])("rejects %s", (url) => {
    expect(() => validateAttachmentURL(url)).toThrow(WorkerValidationError);
  });
  test("accepts web URLs, Unicode paths, encoded spaces and null", () => {
    expect(validateAttachmentURL("http://example.com")).toBe("http://example.com/");
    expect(validateAttachmentURL("https://example.com/文件%20備份")).toBe("https://example.com/%E6%96%87%E4%BB%B6%20%E5%82%99%E4%BB%BD");
    expect(validateAttachmentURL("https://example.com/%E8%B5%84%E6%96%99")).toBe("https://example.com/%E8%B5%84%E6%96%99");
    expect(validateAttachmentURL(null)).toBeNull();
  });
  test("applies the same URL rules to imported attachments", () => {
    const { data, task } = fixture();
    tasks.addAttachment(data, task.id, { name: "惡意連結", url: "javascript:alert(1)" }, context);
    expect(() => parseWorkerWorkspace(JSON.stringify(data), uid)).toThrow(WorkerValidationError);
  });
});

describe("workspace byte capacity", () => {
  test("counts compact serialized UTF-8 JSON including templates, history and metadata", () => {
    const { data, task } = fixture();
    task.description = "繁體字🙂";
    expect(workspaceByteSize(data)).toBe(Buffer.byteLength(JSON.stringify(data), "utf8"));
    for (const value of ["ASCII", "繁體字", "🙂", "\ud800", "\udc00", "é"]) expect(utf8ByteSize(value)).toBe(Buffer.byteLength(value, "utf8"));
    expect(WORKER_CAPACITY_BYTES).toBe(5 * 1024 * 1024);
    expect(WORKER_CHUNK_BYTES * WORKER_MAX_CHUNKS).toBe(WORKER_CAPACITY_BYTES);
  });
  test("accepts exactly 5 MiB and rejects the next UTF-8 byte", () => {
    expect(assertWorkspaceCapacity("x".repeat(WORKER_CAPACITY_BYTES))).toBe(WORKER_CAPACITY_BYTES);
    expect(() => assertWorkspaceCapacity("x".repeat(WORKER_CAPACITY_BYTES) + "x")).toThrow(WorkerCapacityError);
    expect(() => assertWorkspaceCapacity("字".repeat(Math.floor(WORKER_CAPACITY_BYTES / 3) + 1))).toThrow(WorkerCapacityError);
  });
  test("validates a complete workspace at exactly 5 MiB and rejects one additional byte", () => {
    const { data, task } = fixture();
    for (let index = 0; index < 20; index += 1) {
      const commentId = `comment_capacity_${index}`;
      data.comments[commentId] = {
        id: commentId, taskId: task.id, authorId: uid, body: index < 19 ? "x".repeat(256 * 1024) : "",
        isSystem: false, createdAt: context.now,
      };
    }
    const finalComment = data.comments.comment_capacity_19;
    const remaining = WORKER_CAPACITY_BYTES - workspaceByteSize(data);
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(256 * 1024);
    finalComment.body = "x".repeat(remaining);
    expect(workspaceByteSize(data)).toBe(WORKER_CAPACITY_BYTES);
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
    finalComment.body += "x";
    expect(() => validateWorkerWorkspace(data, uid)).toThrow(WorkerCapacityError);
  });
  test("rejects oversized JSON before parsing and preserves the current snapshot", () => {
    const { data } = fixture();
    const current = clone(data);
    const parse = jest.spyOn(JSON, "parse");
    try {
      expect(() => parseWorkerWorkspace("x".repeat(WORKER_CAPACITY_BYTES + 1), uid)).toThrow(WorkerCapacityError);
      expect(parse).not.toHaveBeenCalled();
      expect(data).toEqual(current);
    } finally { parse.mockRestore(); }
  });
});

describe("domain mutation schema regressions", () => {
  test("removing a task from its project explicitly clears both project and section and renumbers both lists", () => {
    const { data, project, task } = fixture();
    const sibling = tasks.createTask(data, { title: "同區段任務", projectId: project.id }, context).task;
    const independent = tasks.createTask(data, { title: "原本的獨立任務" }, context).task;
    const fromSectionId = task.sectionId;
    const events = tasks.moveTaskToProject(data, task.id, null, undefined, context);
    expect(task.projectId).toBeNull();
    expect(task.sectionId).toBeNull();
    expect(task.customFieldValues).toEqual({});
    expect(sibling.order).toBe(0);
    expect(independent.order).toBe(0);
    expect(task.order).toBe(1);
    expect(events).toContainEqual({ type: "task_moved_to_section", taskId: task.id, fromSectionId, toSectionId: null });
    expect(Object.values(data.activities).some((activity) => activity.taskId === task.id && activity.message.endsWith("no project"))).toBe(true);
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("moving into a project without sections uses the requested project and preserves task status", () => {
    const { data, task } = fixture();
    const emptyProject = projects.createProject(data, { name: "無區段專案" }, context).project;
    for (const section of Object.values(data.sections).filter((entry) => entry.projectId === emptyProject.id)) projects.deleteSection(data, section.id, context);
    tasks.updateTask(data, task.id, { status: "in_progress" }, context);
    tasks.moveTaskToProject(data, task.id, emptyProject.id, undefined, context);
    expect(task.projectId).toBe(emptyProject.id);
    expect(task.sectionId).toBeNull();
    expect(task.status).toBe("in_progress");
    expect(task.customFieldValues).toEqual({});
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("project moves select the first ordered section and retain only fields enabled by the destination", () => {
    const { data, project, task, field } = fixture();
    const destination = projects.createProject(data, { name: "目的專案", customFieldIds: [field.id] }, context).project;
    const destinationSections = Object.values(data.sections).filter((entry) => entry.projectId === destination.id);
    destinationSections[0].order = 2;
    destinationSections[1].order = 0;
    destinationSections[2].order = 1;
    const privateField = workflow.createCustomField(data, { name: "來源專用", type: "text" }, context);
    project.customFieldIds.push(privateField.id);
    task.customFieldValues[privateField.id] = "來源內容";
    tasks.moveTaskToProject(data, task.id, destination.id, undefined, context);
    expect(task.projectId).toBe(destination.id);
    expect(task.sectionId).toBe(destinationSections[1].id);
    expect(task.customFieldValues).toEqual({ [field.id]: "Web" });
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("cross-project section moves also clear fields unavailable in the destination", () => {
    const { data, task } = fixture();
    const destination = projects.createProject(data, { name: "新專案" }, context).project;
    const destinationSection = Object.values(data.sections).find((entry) => entry.projectId === destination.id);
    tasks.moveTaskToSection(data, task.id, destinationSection.id, undefined, context);
    expect(task.projectId).toBe(destination.id);
    expect(task.sectionId).toBe(destinationSection.id);
    expect(task.customFieldValues).toEqual({});
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("clearing a section retains the same project and its custom field values", () => {
    const { data, project, task, field } = fixture();
    tasks.moveTaskToSection(data, task.id, null, undefined, context);
    expect(task.projectId).toBe(project.id);
    expect(task.sectionId).toBeNull();
    expect(task.customFieldValues).toEqual({ [field.id]: "Web" });
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("moving to the same project or a missing destination leaves domain data intact", () => {
    const { data, project, task } = fixture();
    const original = JSON.stringify(data);
    expect(tasks.moveTaskToProject(data, task.id, project.id, undefined, context)).toEqual([]);
    expect(tasks.moveTaskToProject(data, task.id, "missing_project", undefined, context)).toEqual([]);
    expect(tasks.moveTaskToSection(data, task.id, "missing_section", undefined, context)).toEqual([]);
    expect(JSON.stringify(data)).toBe(original);
  });
  test("deleting a section clears form targets and safely disables affected rules", () => {
    const { data, project, sections, form } = fixture();
    const removed = sections[0].id;
    const rule = workflow.createAutomation(data, {
      name: "有區段的規則", projectId: project.id,
      trigger: { type: "task_moved_to_section", sectionId: removed },
      conditions: [{ type: "section_equals", sectionId: removed }],
      actions: [{ type: "move_to_section", sectionId: removed }, { type: "add_comment", body: "保留動作" }],
    }, context);
    projects.deleteSection(data, removed, context);
    expect(form.sectionId).toBeNull();
    expect(rule.enabled).toBe(false);
    expect(rule.trigger.sectionId).toBeNull();
    expect(rule.conditions).toEqual([]);
    expect(rule.actions).toEqual([{ type: "add_comment", body: "保留動作" }]);
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("deleting a submitted task removes its submission record", () => {
    const { data, form } = fixture();
    const result = workflow.submitForm(data, form.id, { [form.fields[0].id]: "新提交任務" }, context);
    expect(Object.values(data.formSubmissions)).toHaveLength(1);
    tasks.deleteTask(data, result.task.id, context);
    expect(Object.values(data.formSubmissions)).toHaveLength(0);
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("deleting a custom template clears projects while retaining built-in protection", () => {
    const { data, project } = fixture();
    const template = workflow.createTemplate(data, { name: "私人模板", sections: ["工作"] }, context);
    project.templateId = template.id;
    workflow.deleteTemplate(data, template.id);
    expect(project.templateId).toBeNull();
    workflow.deleteTemplate(data, "tpl_general");
    expect(data.templates.tpl_general).toBeDefined();
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("dropdown option changes dedupe choices and remove unavailable task values", () => {
    const { data, task, field } = fixture();
    workflow.updateCustomField(data, field.id, { options: ["App", "App", " App "] }, context);
    expect(field.options).toEqual(["App"]);
    expect(task.customFieldValues[field.id]).toBeUndefined();
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("replacing form fields clears obsolete submission references", () => {
    const { data, form } = fixture();
    workflow.submitForm(data, form.id, { [form.fields[0].id]: "提交" }, context);
    workflow.updateForm(data, form.id, { fields: [{ label: "新的內容", type: "text", required: true, placeholder: "", options: [], mapping: "task_title" }] }, context);
    expect(Object.values(data.formSubmissions)[0].values).toEqual({});
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
  test("deleting a project removes its rule runs even when their task was moved elsewhere", () => {
    const { data, project, task } = fixture();
    const rule = workflow.createAutomation(data, { name: "規則", projectId: project.id, trigger: { type: "task_completed" }, actions: [{ type: "mark_complete" }] }, context);
    const other = projects.createProject(data, { name: "保留專案" }, context).project;
    const section = Object.values(data.sections).find((entry) => entry.projectId === other.id);
    tasks.moveTaskToSection(data, task.id, section.id, undefined, context);
    data.automationRuns.run_old = { id: "run_old", automationId: rule.id, taskId: task.id, trigger: "task_completed", dueDate: null, summary: "歷史執行", createdAt: context.now };
    projects.deleteProject(data, project.id, context);
    expect(data.tasks[task.id]).toBeDefined();
    expect(data.automationRuns.run_old).toBeUndefined();
    expect(() => validateWorkerWorkspace(data, uid)).not.toThrow();
  });
});
