"use client";

import { useT } from "@worker/lib/i18n";

import Link from "@worker/navigation";
import { CalendarClock, CircleCheck, ClockAlert, ListTodo } from "lucide-react";
import { cn } from "@worker/lib/utils";
import type { HomeStats } from "./home-selectors";
import styles from "./home.module.css";

const TILES = [
  { key: "dueToday", label: "Due today", hint: "Jump to today's priorities", icon: CalendarClock, href: "#today-tasks" },
  { key: "overdue", label: "Overdue", hint: "Jump to overdue tasks", icon: ClockAlert, href: "#overdue-tasks" },
  { key: "completedThisWeek", label: "Completed this week", hint: "Completed tasks assigned to you since Monday", icon: CircleCheck, href: null },
  { key: "open", label: "Open tasks", hint: "Open My Tasks", icon: ListTodo, href: "/my-tasks/list" },
] as const;

export function StatStrip({ stats }: { stats: HomeStats }) {
  const tr = useT();
  return <div className={styles.stats} aria-label={tr("Your task summary")}>
    {TILES.map(({ key, label, hint, icon: Icon, href }) => {
      const alert = key === "overdue" && stats[key] > 0;
      const content = <>
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", alert ? "bg-danger-soft text-danger" : key === "completedThisWeek" ? "bg-success-soft text-success" : "bg-surface-muted text-fg-muted")}><Icon className="size-4" aria-hidden /></span>
        <span className="min-w-0"><span className={cn("block text-2xl font-semibold tabular-nums", alert && "text-danger")}>{stats[key]}</span><span className={styles.statLabel}>{tr(label)}</span></span>
      </>;
      if (href?.startsWith("#")) return <a className={styles.stat} key={key} href={href} title={tr(hint)} aria-label={`${stats[key]} ${tr(label)}. ${tr(hint)}`}>{content}</a>;
      return href ? <Link className={styles.stat} key={key} href={href} title={tr(hint)} aria-label={`${stats[key]} ${tr(label)}. ${tr(hint)}`}>{content}</Link> : <div className={styles.stat} key={key} title={tr(hint)}>{content}</div>;
    })}
  </div>;
}
