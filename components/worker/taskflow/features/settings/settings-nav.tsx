"use client";

import { useT } from "@worker/lib/i18n";

import { useEffect, useState } from "react";
import { Info, Keyboard, Languages } from "lucide-react";
import { cn } from "@worker/lib/utils";

export const SETTINGS_SECTIONS = [
  { id: "language", label: "Language / 語言", icon: Languages },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
  { id: "about", label: "About", icon: Info },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

/**
 * Sticky mini-nav with anchor links to each settings card. The active entry
 * follows the topmost card inside the upper part of the viewport.
 */
export function SettingsNav() {
  const tr = useT();
  const [active, setActive] = useState<SettingsSectionId>(SETTINGS_SECTIONS[0].id);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const targets = SETTINGS_SECTIONS.map((section) => document.getElementById(section.id)).filter(
      (element): element is HTMLElement => element !== null,
    );
    if (targets.length === 0) return;

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = SETTINGS_SECTIONS.find((section) => visible.has(section.id));
        if (first) setActive(first.id);
      },
      // Only the band between the sticky header and the upper half counts.
      { rootMargin: "-96px 0px -55% 0px", threshold: 0 },
    );
    for (const element of targets) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <nav aria-label={tr("Settings sections")} className="sticky top-16 hidden w-48 shrink-0 self-start lg:block">
      <p className="mb-1 px-2 text-2xs font-semibold uppercase tracking-wide text-fg-faint">{tr("On this page")}</p>
      <ul className="flex flex-col gap-0.5">
        {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={isActive ? "location" : undefined}
                onClick={(event) => { event.preventDefault(); setActive(id); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-md px-2 text-base transition-colors focus-ring",
                  isActive ? "bg-surface-active font-medium text-fg" : "text-fg-secondary hover:bg-surface-hover hover:text-fg",
                )}
              >
                <Icon className={cn("size-4 shrink-0", isActive ? "text-fg" : "text-fg-muted")} aria-hidden />
                {tr(label)}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
