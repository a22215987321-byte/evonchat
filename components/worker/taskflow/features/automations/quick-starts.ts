import { CircleCheck, GitBranch, TriangleAlert, type LucideIcon } from "lucide-react";
import type { AutomationAction, Section } from "@worker/types";
import type { AutomationDraft } from "@worker/features/automations/automation-draft";

/**
 * Prefilled rules offered on the Automations page. Each one is a function of
 * the project's sections so it can point at the "Done"/"Review" section by
 * name when the project has one.
 */

export interface QuickStart {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  build: (sections: Section[]) => AutomationDraft;
}

const DONE_LIKE = /^(?:done|completed?|已完成|完成)(?:\s.*)?$/i;
const REVIEW_LIKE = /review|qa|approval|testing|verify|審核|覆核|驗證|測試/i;

export function findSection(sections: Section[], pattern: RegExp): Section | undefined {
  return sections.find((section) => pattern.test(section.name));
}

/** The "Done"-ish section, falling back to the last section of the project. */
function doneSection(sections: Section[]): Section | undefined {
  return findSection(sections, DONE_LIKE) ?? sections[sections.length - 1];
}

export const QUICK_STARTS: QuickStart[] = [
  {
    id: "complete-on-done",
    title: "Complete tasks moved to Done",
    description: "Mark a task complete as soon as it lands in your Done section.",
    icon: CircleCheck,
    build: (sections) => {
      const done = doneSection(sections);
      return {
        name: "Complete tasks moved to Done",
        trigger: { type: "task_moved_to_section", sectionId: done?.id ?? null },
        conditions: [],
        actions: [{ type: "mark_complete" }],
      };
    },
  },
  {
    id: "approved-to-done",
    title: "Move approved work to Done",
    description: "When an approval is approved, move it to Done and leave a note.",
    icon: GitBranch,
    build: (sections) => {
      const done = doneSection(sections);
      const actions: AutomationAction[] = [];
      if (done) actions.push({ type: "move_to_section", sectionId: done.id });
      actions.push({ type: "add_comment", body: "Approved — moved automatically" });
      return {
        name: "Move approved work to Done",
        trigger: { type: "approval_approved" },
        conditions: [],
        actions,
      };
    },
  },
  {
    id: "flag-urgent-review",
    title: "Flag urgent work in review",
    description: "Comment on urgent tasks the moment they reach the review section.",
    icon: TriangleAlert,
    build: (sections) => {
      const review = findSection(sections, REVIEW_LIKE);
      return {
        name: "Flag urgent work in review",
        trigger: { type: "task_moved_to_section", sectionId: review?.id ?? null },
        conditions: [{ type: "priority_equals", priority: "urgent" }],
        actions: [{ type: "add_comment", body: "Urgent task entered review — please look at this first." }],
      };
    },
  },
];
