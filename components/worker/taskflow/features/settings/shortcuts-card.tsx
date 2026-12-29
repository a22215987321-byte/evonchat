"use client";

import { useT } from "@worker/lib/i18n";
import { Card, CardHeader, Kbd } from "@worker/components/ui/misc";

interface Shortcut {
  action: string;
  /** Key caps in order; the tokens "/", "+" and " " render as separators. */
  keys: string[];
}

const SHORTCUTS: Shortcut[] = [
  { action: "Search", keys: ["Ctrl", "/", "⌘", "+", "K"] },
  { action: "New task", keys: ["C"] },
  { action: "Close panel or dialog", keys: ["Esc"] },
  { action: "Open focused row", keys: ["Enter"] },
  { action: "Toggle complete on a focused row", keys: ["Space"] },
  { action: "Move within menus", keys: ["↑", " ", "↓"] },
];

const SEPARATORS = new Set(["/", "+", " "]);

function KeyCombo({ keys }: { keys: string[] }) {
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((token, index) => {
        if (token === " ") return null;
        if (SEPARATORS.has(token)) {
          return (
            <span key={index} className="text-xs text-fg-faint" aria-hidden>
              {token}
            </span>
          );
        }
        return <Kbd key={index}>{token}</Kbd>;
      })}
    </span>
  );
}

export function ShortcutsCard() {
  const tr = useT();
  return (
    <Card id="shortcuts" className="scroll-mt-20 overflow-hidden">
      <CardHeader title={tr("Keyboard shortcuts")} description={tr("Available anywhere except inside text fields.")} />
      <table className="w-full border-collapse text-base">
        <thead>
          <tr className="border-b border-line text-left text-xs font-medium uppercase tracking-wide text-fg-muted">
            <th scope="col" className="h-9 w-44 px-4 font-medium">
              {tr("Shortcut")}</th>
            <th scope="col" className="h-9 px-4 font-medium">
              {tr("Action")}</th>
          </tr>
        </thead>
        <tbody>
          {SHORTCUTS.map((shortcut) => (
            <tr key={shortcut.action} className="h-10 border-b border-line transition-colors last:border-b-0 hover:bg-surface-hover">
              <td className="px-4">
                <KeyCombo keys={shortcut.keys} />
              </td>
              <td className="px-4 text-fg">{tr(shortcut.action)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
