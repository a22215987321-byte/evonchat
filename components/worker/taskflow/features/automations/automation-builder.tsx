"use client";

import { useT } from "@worker/lib/i18n";

import { useMemo, useState, type ReactNode } from "react";
import { ListFilter, Play, Plus, Sparkles, X, Zap } from "lucide-react";
import type {
  Automation,
  AutomationAction,
  AutomationActionType,
  AutomationCondition,
  AutomationConditionType,
  AutomationTriggerType,
  ID,
  Section,
  TaskStatus,
} from "@worker/types";
import { TASK_STATUSES } from "@worker/types";
import { AUTOMATION_ACTION_META, AUTOMATION_CONDITION_META, AUTOMATION_TRIGGER_META, TASK_STATUS_META } from "@worker/lib/constants";
import { selectSectionsForProject } from "@worker/lib/selectors";
import { useWorkspaceData, useWorkspaceStore } from "@worker/store/workspace-store";
import { toast } from "@worker/store/ui-store";
import { Button, IconButton } from "@worker/components/ui/button";
import { Dialog } from "@worker/components/ui/dialog";
import { FormField, Input, Textarea } from "@worker/components/ui/input";
import { DropdownSelect, type DropdownOption } from "@worker/components/ui/menu";
import { PriorityPicker, StatusPicker, TaskTypePicker } from "@worker/components/task/task-pickers";
import { cn } from "@worker/lib/utils";
import { describeAutomation } from "@worker/features/automations/describe-automation";
import {
  ACTION_TYPES,
  CONDITION_TYPES,
  TRIGGER_TYPES,
  defaultAction,
  defaultCondition,
  defaultTrigger,
  draftFromRule,
  emptyDraft,
  hasDraftErrors,
  validateDraft,
  type AutomationDraft,
} from "@worker/features/automations/automation-draft";

/**
 * WHEN → CHECK IF → DO THIS rule builder. State is initialised from the rule
 * being edited (or a quick-start draft); mount it with `key` = rule id or
 * "new" so a different rule always gets a fresh editor.
 */

export interface AutomationBuilderProps {
  projectId: ID;
  /** Rule being edited; omit to create a new one. */
  rule?: Automation;
  /** Prefill for a new rule (quick starts). Ignored when `rule` is given. */
  initialDraft?: AutomationDraft;
  onClose: () => void;
}

interface Row<T> {
  key: string;
  value: T;
}

let rowSeq = 0;
function rowKey(): string {
  rowSeq += 1;
  return `row-${rowSeq}`;
}
function toRows<T>(items: T[]): Row<T>[] {
  return items.map((value) => ({ key: rowKey(), value }));
}

const TRIGGER_OPTIONS: DropdownOption<AutomationTriggerType>[] = TRIGGER_TYPES.map((type) => ({
  value: type,
  label: AUTOMATION_TRIGGER_META[type].label,
  description: AUTOMATION_TRIGGER_META[type].description,
}));
const CONDITION_OPTIONS: DropdownOption<AutomationConditionType>[] = CONDITION_TYPES.map((type) => ({
  value: type,
  label: AUTOMATION_CONDITION_META[type].label,
}));
const ACTION_OPTIONS: DropdownOption<AutomationActionType>[] = ACTION_TYPES.map((type) => ({
  value: type,
  label: AUTOMATION_ACTION_META[type].label,
  description: AUTOMATION_ACTION_META[type].description,
}));

export function AutomationBuilder({ projectId, rule, initialDraft, onClose }: AutomationBuilderProps) {
  const tr = useT();
  const data = useWorkspaceData();
  const createAutomation = useWorkspaceStore((s) => s.createAutomation);
  const updateAutomation = useWorkspaceStore((s) => s.updateAutomation);
  const sections = useMemo(() => selectSectionsForProject(data, projectId), [data, projectId]);
  const project = data.projects[projectId];

  const [base] = useState<AutomationDraft>(() => (rule ? draftFromRule(rule) : (initialDraft ?? emptyDraft())));
  const [name, setName] = useState(base.name);
  const [trigger, setTrigger] = useState(base.trigger);
  const [conditionRows, setConditionRows] = useState<Row<AutomationCondition>[]>(() => toRows(base.conditions));
  const [actionRows, setActionRows] = useState<Row<AutomationAction>[]>(() => toRows(base.actions));
  const [attempted, setAttempted] = useState(false);

  const draft = useMemo<AutomationDraft>(
    () => ({ name, trigger, conditions: conditionRows.map((r) => r.value), actions: actionRows.map((r) => r.value) }),
    [name, trigger, conditionRows, actionRows],
  );
  const preview = useMemo(() => describeAutomation(draft, data), [draft, data]);
  const errors = useMemo(() => validateDraft(draft, data, projectId), [draft, data, projectId]);
  const showErrors = attempted;

  const updateCondition = (key: string, value: AutomationCondition) =>
    setConditionRows((rows) => rows.map((row) => (row.key === key ? { ...row, value } : row)));
  const removeCondition = (key: string) => setConditionRows((rows) => rows.filter((row) => row.key !== key));
  const addCondition = () => setConditionRows((rows) => [...rows, { key: rowKey(), value: defaultCondition("priority_equals", sections) }]);

  const updateAction = (key: string, value: AutomationAction) =>
    setActionRows((rows) => rows.map((row) => (row.key === key ? { ...row, value } : row)));
  const removeAction = (key: string) => setActionRows((rows) => rows.filter((row) => row.key !== key));
  const addAction = () =>
    setActionRows((rows) => [...rows, { key: rowKey(), value: defaultAction(sections.length ? "move_to_section" : "mark_complete", sections) }]);

  const save = () => {
    setAttempted(true);
    if (hasDraftErrors(errors)) return;
    const payload = { name: draft.name.trim(), trigger: draft.trigger, conditions: draft.conditions, actions: draft.actions };
    if (rule) {
      const action = updateAutomation(rule.id, payload);
      if (action.error) return;
    } else {
      const { result } = createAutomation({ ...payload, projectId });
      if (!result) {
        toast.error("Couldn't save the rule", "The project no longer exists.");
        return;
      }
    }
    toast.success("Rule saved", payload.name);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={rule ? tr("Edit rule") : tr("New rule")}
      description={project ? tr("Runs on tasks in {name}", { name: project.name }) : undefined}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {tr("Cancel")}</Button>
          <Button variant="primary" onClick={save}>
            {rule ? tr("Save changes") : "Create rule"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <FormField label={tr("Rule name")} required error={showErrors ? errors.name : undefined}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={tr("e.g. Complete tasks moved to Done")}
            invalid={showErrors && Boolean(errors.name)}
            data-autofocus
          />
        </FormField>

        <div className="flex flex-col">
          <BuilderBlock icon={<Zap />} label={tr("When")} hint={tr("Trigger")} connector>
            <div className="flex flex-wrap items-center gap-2">
              <DropdownSelect
                value={trigger.type}
                options={TRIGGER_OPTIONS}
                onChange={(type) => setTrigger(defaultTrigger(type))}
                size="md"
                label={tr("Trigger")}
                className="min-w-52"
              />
              {trigger.type === "task_moved_to_section" ? (
                <SectionSelect
                  sections={sections}
                  value={trigger.sectionId}
                  anyLabel="Any section"
                  invalid={showErrors && Boolean(errors.trigger)}
                  onChange={(sectionId) => setTrigger({ type: "task_moved_to_section", sectionId })}
                />
              ) : null}
              {trigger.type === "status_changed" ? (
                <StatusSelect value={trigger.status} onChange={(status) => setTrigger({ type: "status_changed", status })} />
              ) : null}
            </div>
            <p className="mt-1.5 text-xs text-fg-muted">{AUTOMATION_TRIGGER_META[trigger.type].description}</p>
            {showErrors && errors.trigger ? <p className="mt-1 text-xs text-danger">{errors.trigger}</p> : null}
          </BuilderBlock>

          <BuilderBlock icon={<ListFilter />} label={tr("Check if")} hint={tr("Conditions")} connector>
            {conditionRows.length ? (
              <div className="flex flex-col gap-2">
                {conditionRows.map((row, index) => (
                  <div key={row.key} className="flex flex-col gap-2">
                    {index > 0 ? <span className="pl-1 text-2xs font-semibold uppercase tracking-wide text-fg-faint">{tr("and")}</span> : null}
                    <ConditionRow
                      condition={row.value}
                      sections={sections}
                      error={showErrors ? errors.conditionRows[index] : undefined}
                      onChange={(value) => updateCondition(row.key, value)}
                      onRemove={() => removeCondition(row.key)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-fg-muted">{tr("No conditions — runs every time the trigger fires.")}</p>
            )}
            <Button variant="link" size="sm" icon={<Plus />} className="mt-2 self-start" onClick={addCondition}>
              {tr("Add condition")}</Button>
          </BuilderBlock>

          <BuilderBlock icon={<Play />} label={tr("Do this")} hint={tr("Actions")}>
            {actionRows.length ? (
              <div className="flex flex-col gap-2">
                {actionRows.map((row, index) => (
                  <div key={row.key} className="flex flex-col gap-2">
                    {index > 0 ? <span className="pl-1 text-2xs font-semibold uppercase tracking-wide text-fg-faint">{tr("then")}</span> : null}
                    <ActionRow
                      action={row.value}
                      sections={sections}
                      error={showErrors ? errors.actionRows[index] : undefined}
                      onChange={(value) => updateAction(row.key, value)}
                      onRemove={() => removeAction(row.key)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className={cn("text-sm", showErrors && errors.actions ? "text-danger" : "text-fg-muted")}>
                {showErrors && errors.actions ? errors.actions : "Add at least one action to run."}
              </p>
            )}
            <Button variant="link" size="sm" icon={<Plus />} className="mt-2 self-start" onClick={addAction}>
              {tr("Add action")}</Button>
          </BuilderBlock>
        </div>

        <div className="flex items-start gap-2 rounded-md border border-line bg-surface-muted px-3 py-2" aria-live="polite">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
          <p className="text-sm text-fg-secondary">{preview}</p>
        </div>
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Layout: icon rail + connector
// ---------------------------------------------------------------------------

function BuilderBlock({ icon, label, hint, connector, children }: { icon: ReactNode; label: string; hint: string; connector?: boolean; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="flex w-7 shrink-0 flex-col items-center">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-fg-secondary [&>svg]:size-3.5">
          {icon}
        </span>
        {connector ? <span aria-hidden className="my-1 w-px flex-1 bg-line" /> : null}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col", connector ? "pb-5" : "pb-1")}>
        <div className="mb-1.5 flex items-baseline gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg">{label}</span>
          <span className="text-xs text-fg-faint">{hint}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Value controls
// ---------------------------------------------------------------------------

const ANY = "__any__";

function SectionSelect({
  sections,
  value,
  onChange,
  anyLabel,
  invalid,
}: {
  sections: Section[];
  /** `null` = any section (only when `anyLabel` is set); `""` = not chosen yet. */
  value: ID | null;
  onChange: (sectionId: ID | null) => void;
  anyLabel?: string;
  invalid?: boolean;
}) {
  const tr = useT();
  const options: DropdownOption<string>[] = [
    ...(anyLabel ? [{ value: ANY, label: anyLabel }] : []),
    ...sections.map((section) => ({ value: section.id, label: section.name })),
  ];
  const current = value === null ? (anyLabel ? ANY : null) : value || null;
  return (
    <DropdownSelect
      value={current}
      options={options}
      onChange={(next) => onChange(next === ANY ? null : next)}
      placeholder={sections.length ? "Choose section" : "No sections in project"}
      disabled={!sections.length && !anyLabel}
      size="md"
      label={tr("Section")}
      className={cn("min-w-40", invalid && "border-danger")}
    />
  );
}

function StatusSelect({ value, onChange }: { value: TaskStatus | null; onChange: (status: TaskStatus | null) => void }) {
  const tr = useT();
  const options: DropdownOption<string>[] = [
    { value: ANY, label: "Any status" },
    ...TASK_STATUSES.map((status) => ({
      value: status,
      label: TASK_STATUS_META[status].label,
      icon: <span aria-hidden className={cn("size-2 rounded-full", TASK_STATUS_META[status].dot)} />,
    })),
  ];
  return (
    <DropdownSelect
      value={value ?? ANY}
      options={options}
      onChange={(next) => onChange(next === ANY ? null : (next as TaskStatus))}
      size="md"
      label={tr("Status")}
      className="min-w-40"
    />
  );
}

function RowShell({ error, onRemove, removeLabel, children }: { error?: string; onRemove: () => void; removeLabel: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-2">
        {children}
        <IconButton label={removeLabel} size="md" onClick={onRemove} className="shrink-0 text-fg-muted hover:text-fg">
          <X />
        </IconButton>
      </div>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

function ConditionRow({
  condition,
  sections,
  error,
  onChange,
  onRemove,
}: {
  condition: AutomationCondition;
  sections: Section[];
  error?: string;
  onChange: (condition: AutomationCondition) => void;
  onRemove: () => void;
}) {
  const tr = useT();
  return (
    <RowShell error={error} onRemove={onRemove} removeLabel="Remove condition">
      <DropdownSelect
        value={condition.type}
        options={CONDITION_OPTIONS}
        onChange={(type) => onChange(defaultCondition(type, sections))}
        size="md"
        label={tr("Condition")}
        className="w-36 shrink-0"
      />
      <div className="flex min-w-0 flex-1 items-center">
        {condition.type === "section_equals" ? (
          <SectionSelect
            sections={sections}
            value={condition.sectionId}
            invalid={Boolean(error)}
            onChange={(sectionId) => onChange({ type: "section_equals", sectionId: sectionId ?? "" })}
          />
        ) : condition.type === "priority_equals" ? (
          <PriorityPicker value={condition.priority} onChange={(priority) => onChange({ type: "priority_equals", priority })} size="md" />
        ) : condition.type === "status_equals" ? (
          <StatusPicker value={condition.status} onChange={(status) => onChange({ type: "status_equals", status })} size="md" />
        ) : (
          <TaskTypePicker value={condition.taskType} onChange={(taskType) => onChange({ type: "task_type_equals", taskType })} size="md" />
        )}
      </div>
    </RowShell>
  );
}

function ActionRow({
  action,
  sections,
  error,
  onChange,
  onRemove,
}: {
  action: AutomationAction;
  sections: Section[];
  error?: string;
  onChange: (action: AutomationAction) => void;
  onRemove: () => void;
}) {
  const tr = useT();
  return (
    <RowShell error={error} onRemove={onRemove} removeLabel="Remove action">
      <DropdownSelect
        value={action.type}
        options={ACTION_OPTIONS}
        onChange={(type) => onChange(defaultAction(type, sections))}
        size="md"
        label={tr("Action")}
        className="w-44 shrink-0"
      />
      <div className="flex min-w-0 flex-1 items-center">
        {action.type === "move_to_section" ? (
          <SectionSelect
            sections={sections}
            value={action.sectionId}
            invalid={Boolean(error)}
            onChange={(sectionId) => onChange({ type: "move_to_section", sectionId: sectionId ?? "" })}
          />
        ) : action.type === "change_priority" ? (
          <PriorityPicker value={action.priority} onChange={(priority) => onChange({ type: "change_priority", priority })} size="md" />
        ) : action.type === "change_status" ? (
          <StatusPicker value={action.status} onChange={(status) => onChange({ type: "change_status", status })} size="md" />
        ) : action.type === "add_comment" ? (
          <Textarea
            value={action.body}
            onChange={(event) => onChange({ type: "add_comment", body: event.target.value })}
            placeholder={tr("Comment text, e.g. Approved — moved automatically")}
            minRows={2}
            autoResize
            invalid={Boolean(error)}
            aria-label={tr("Comment text")}
          />
        ) : (
          <span className="h-8 self-start text-sm leading-8 text-fg-muted">{AUTOMATION_ACTION_META.mark_complete.description}</span>
        )}
      </div>
    </RowShell>
  );
}
