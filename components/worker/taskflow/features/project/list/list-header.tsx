"use client";

import { useT } from "@worker/lib/i18n";

import type { ReactNode } from "react";
import type { CustomField } from "@worker/types";
import { CUSTOM_FIELD_TYPE_META } from "@worker/lib/constants";
import { cn } from "@worker/lib/utils";

/**
 * Column model shared by the header row and every task row. The list is a
 * CSS grid (not a <table>) so rows can be dragged, collapsed and virtualised
 * without fighting table layout.
 */

const NAME_COLUMN = "minmax(360px, 1fr)";
const FIXED_COLUMNS = ["160px", "120px", "120px", "140px"];
const FIXED_MIN_WIDTH = 360 + 160 + 120 + 120 + 140;
export const FIELD_COLUMN_WIDTH = 140;
export const ACTIONS_COLUMN_WIDTH = 36;
export const HEADER_HEIGHT = 32;

/** Left inset (px) of the checkbox inside the Name cell: 4px cell padding + 20px grip + 6px gap. */
export const TITLE_INDENT = 30;
/** Left inset (px) of the title text: `TITLE_INDENT` + 16px checkbox + 6px gap. Section names and quick-add text line up with it. */
export const TITLE_TEXT_INDENT = 52;

export function listGridTemplate(fieldCount: number): string {
  const fieldColumns = Array.from({ length: fieldCount }, () => `${FIELD_COLUMN_WIDTH}px`);
  return [NAME_COLUMN, ...FIXED_COLUMNS, ...fieldColumns, `${ACTIONS_COLUMN_WIDTH}px`].join(" ");
}

export function listGridMinWidth(fieldCount: number): number {
  return FIXED_MIN_WIDTH + fieldCount * FIELD_COLUMN_WIDTH + ACTIONS_COLUMN_WIDTH;
}

function HeaderCell({ children, className, title, last }: { children?: ReactNode; className?: string; title?: string; last?: boolean }) {
  return (
    <div
      role="columnheader"
      title={title}
      className={cn("flex h-full min-w-0 items-center truncate px-2", !last && "border-r border-line-subtle", className)}
    >
      {children}
    </div>
  );
}

/** Sticky 32px column header row. */
export function ListHeader({ fields, columns }: { fields: CustomField[]; columns: string }) {
  const tr = useT();
  return (
    <div
      role="row"
      style={{ gridTemplateColumns: columns, height: HEADER_HEIGHT }}
      className="sticky top-0 z-10 grid items-stretch border-b border-line bg-surface text-xs font-medium uppercase tracking-wide text-fg-faint"
    >
      <HeaderCell className="pl-[52px]">{tr("Name")}</HeaderCell>
      <HeaderCell>{tr("Assignee")}</HeaderCell>
      <HeaderCell>{tr("Due date")}</HeaderCell>
      <HeaderCell>{tr("Priority")}</HeaderCell>
      <HeaderCell>{tr("Status")}</HeaderCell>
      {fields.map((field) => (
        <HeaderCell
          key={field.id}
          title={`${field.name} · ${CUSTOM_FIELD_TYPE_META[field.type].label}${field.description ? ` — ${field.description}` : ""}`}
        >
          {field.name}
        </HeaderCell>
      ))}
      <HeaderCell last>
        <span className="sr-only">{tr("Actions")}</span>
      </HeaderCell>
    </div>
  );
}
