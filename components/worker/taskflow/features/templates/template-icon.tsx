import { Blocks, ClipboardList, Code, LayoutTemplate, Megaphone } from "lucide-react";
import { cn } from "@worker/lib/utils";

/** Lucide icons a template may reference by name (`ProjectTemplate.icon`). */
const TEMPLATE_ICONS = { Blocks, Code, Megaphone, ClipboardList, LayoutTemplate } as const;

export type TemplateIconName = keyof typeof TEMPLATE_ICONS;
export const TEMPLATE_ICON_NAMES = Object.keys(TEMPLATE_ICONS) as TemplateIconName[];

export function resolveTemplateIcon(name: string) {
  return TEMPLATE_ICONS[name as TemplateIconName] ?? Blocks;
}

/** Tinted rounded square with the template's icon. */
export function TemplateIcon({ icon, color, size = "md", className }: { icon: string; color: string; size?: "sm" | "md"; className?: string }) {
  const Icon = resolveTemplateIcon(icon);
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md",
        size === "sm" ? "size-6 [&>svg]:size-3.5" : "size-8 [&>svg]:size-4",
        className,
      )}
      style={{ backgroundColor: `${color}1a`, color }}
    >
      <Icon />
    </span>
  );
}
