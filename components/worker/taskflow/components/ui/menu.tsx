"use client";

import { useT } from "@worker/lib/i18n";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover } from "@worker/components/ui/popover";
import type { Placement } from "@worker/hooks/use-floating";
import { cn } from "@worker/lib/utils";

const MenuContext = createContext<{ close: () => void } | null>(null);

export interface MenuProps {
  trigger: ReactElement<{ ref?: Ref<HTMLElement>; onClick?: (e: React.MouseEvent) => void }>;
  children: ReactNode;
  placement?: Placement;
  className?: string;
  /** Width in px, or "trigger" to match the trigger width. */
  width?: number | "trigger";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Dropdown menu with roving keyboard navigation. Compose with `MenuItem`,
 * `MenuSeparator` and `MenuLabel`. Items close the menu when activated.
 */
export function Menu({ trigger, children, placement = "bottom-start", className, width, open, onOpenChange }: MenuProps) {
  return (
    <Popover trigger={trigger} placement={placement} role="menu" width={width} open={open} onOpenChange={onOpenChange} className={cn("min-w-44 py-1", className)}>
      {(close) => <MenuList close={close}>{children}</MenuList>}
    </Popover>
  );
}

function MenuList({ close, children }: { close: () => void; children: ReactNode }) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Focus the first enabled item so arrow keys work immediately.
    const first = listRef.current?.querySelector<HTMLElement>("[data-menu-item]:not([disabled])");
    first?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-menu-item]:not([disabled])") ?? []);
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }, []);

  return (
    <MenuContext.Provider value={{ close }}>
      <div ref={listRef} onKeyDown={onKeyDown} className="flex flex-col">
        {children}
      </div>
    </MenuContext.Provider>
  );
}

export interface MenuItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onSelect"> {
  icon?: ReactNode;
  /** Right-aligned hint, e.g. a shortcut. */
  shortcut?: ReactNode;
  danger?: boolean;
  selected?: boolean;
  /** Keep the menu open after activation. */
  keepOpen?: boolean;
  onSelect?: () => void;
  description?: ReactNode;
}

export function MenuItem({ icon, shortcut, danger, selected, keepOpen, onSelect, description, className, children, disabled, onClick, ...rest }: MenuItemProps) {
  const ctx = useContext(MenuContext);
  return (
    <button
      type="button"
      role={selected === undefined ? "menuitem" : "menuitemcheckbox"}
      data-menu-item=""
      disabled={disabled}
      aria-checked={selected === undefined ? undefined : selected}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        onSelect?.();
        if (!keepOpen) ctx?.close();
      }}
      className={cn(
        "mx-1 flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-base outline-none transition-colors",
        "hover:bg-surface-hover focus:bg-surface-hover disabled:opacity-50 disabled:pointer-events-none",
        danger ? "text-danger hover:bg-danger-soft focus:bg-danger-soft" : "text-fg",
        className,
      )}
      {...rest}
    >
      {icon ? <span className={cn("inline-flex shrink-0 [&>svg]:size-4", danger ? "text-danger" : "text-fg-muted")}>{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{children}</span>
        {description ? <span className="block truncate text-xs text-fg-muted">{description}</span> : null}
      </span>
      {selected ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
      {shortcut ? <span className="ml-4 shrink-0 text-xs text-fg-faint">{shortcut}</span> : null}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-3 pb-1 pt-1.5 text-2xs font-semibold uppercase tracking-wide text-fg-faint">{children}</div>;
}

// ---------------------------------------------------------------------------
// DropdownSelect – a select built on Menu with rich option rendering
// ---------------------------------------------------------------------------

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface DropdownSelectProps<T extends string> {
  value: T | null;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  /** Custom trigger content; defaults to icon + label of the selected option. */
  renderValue?: (option: DropdownOption<T> | undefined) => ReactNode;
  size?: "xs" | "sm" | "md";
  variant?: "outline" | "ghost";
  className?: string;
  disabled?: boolean;
  placement?: Placement;
  label?: string;
  /** Allow clearing back to null. */
  clearable?: boolean;
  onClear?: () => void;
  fullWidth?: boolean;
}

const TRIGGER_SIZE = { xs: "h-6 px-1.5 text-xs gap-1 rounded-sm", sm: "h-7 px-2 text-sm gap-1.5 rounded-md", md: "h-8 px-2.5 text-base gap-2 rounded-md" };

export function DropdownSelect<T extends string>({
  value,
  options,
  onChange,
  placeholder = "Select…",
  renderValue,
  size = "sm",
  variant = "outline",
  className,
  disabled,
  placement,
  label,
  clearable,
  onClear,
  fullWidth,
}: DropdownSelectProps<T>) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <Menu
      open={open}
      onOpenChange={setOpen}
      placement={placement}
      width={fullWidth ? "trigger" : undefined}
      trigger={
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          className={cn(
            "inline-flex items-center justify-between whitespace-nowrap font-medium transition-colors focus-ring disabled:opacity-50 disabled:pointer-events-none",
            variant === "outline"
              ? "border border-line bg-surface hover:bg-surface-hover shadow-xs"
              : "border border-transparent hover:bg-surface-hover",
            TRIGGER_SIZE[size],
            fullWidth && "w-full",
            !selected && "text-fg-muted font-normal",
            className,
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 [&>svg]:size-3.5">
            {renderValue ? renderValue(selected) : selected ? (
              <>
                {selected.icon}
                <span className="truncate">{selected.label}</span>
              </>
            ) : (
              placeholder
            )}
          </span>
          <ChevronDown className="ml-1 size-3.5 shrink-0 text-fg-faint" aria-hidden />
        </button>
      }
    >
      {options.map((option) => (
        <MenuItem
          key={option.value}
          icon={option.icon}
          selected={option.value === value}
          disabled={option.disabled}
          description={option.description}
          onSelect={() => onChange(option.value)}
        >
          {option.label}
        </MenuItem>
      ))}
      {clearable && value !== null ? (
        <>
          <MenuSeparator />
          <MenuItem onSelect={() => onClear?.()} className="text-fg-muted">
            {tr("Clear")}</MenuItem>
        </>
      ) : null}
    </Menu>
  );
}
