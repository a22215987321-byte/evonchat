import { UserRound } from "lucide-react";
import type { User } from "@worker/types";
import { cn } from "@worker/lib/utils";

export type AvatarSize = "xs" | "sm" | "md" | "lg";

const SIZE: Record<AvatarSize, string> = {
  xs: "size-4 text-[8px]",
  sm: "size-5 text-[9px]",
  md: "size-6 text-2xs",
  lg: "size-8 text-sm",
};

export interface AvatarProps {
  user?: User | null;
  size?: AvatarSize;
  className?: string;
  /** Shown when `user` is null; defaults to a dashed "unassigned" circle. */
  fallback?: "dashed" | "icon";
  title?: string;
}

export function Avatar({ user, size = "md", className, fallback = "dashed", title }: AvatarProps) {
  if (!user) {
    return (
      <span
        aria-label={title ?? "Unassigned"}
        title={title ?? "Unassigned"}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full text-fg-faint",
          fallback === "dashed" ? "border border-dashed border-line-strong" : "bg-surface-muted",
          SIZE[size],
          className,
        )}
      >
        {fallback === "icon" ? <UserRound className="size-[60%]" /> : null}
      </span>
    );
  }
  return (
    <span
      aria-label={user.name}
      title={title ?? user.name}
      style={{ backgroundColor: user.color }}
      className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white leading-none", SIZE[size], className)}
    >
      {user.initials}
    </span>
  );
}

export function AvatarStack({ users, size = "sm", max = 4, className }: { users: User[]; size?: AvatarSize; max?: number; className?: string }) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <span className={cn("inline-flex items-center", className)}>
      {shown.map((user) => (
        <Avatar key={user.id} user={user} size={size} className="-ml-1 ring-2 ring-surface first:ml-0" />
      ))}
      {rest > 0 ? (
        <span className={cn("-ml-1 inline-flex items-center justify-center rounded-full bg-surface-muted text-fg-muted ring-2 ring-surface font-medium", SIZE[size])}>
          +{rest}
        </span>
      ) : null}
    </span>
  );
}
