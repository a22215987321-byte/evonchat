import type { ID, ISODateTime } from "@worker/types";

let counter = 0;

/** Short, sortable-ish unique id with an entity prefix, e.g. `task_lx3k9a2b7`. */
export function createId(prefix: string): ID {
  counter = (counter + 1) % 1296;
  const time = Date.now().toString(36);
  const entropy = Math.random().toString(36).slice(2, 8);
  const tick = counter.toString(36).padStart(2, "0");
  return `${prefix}_${time}${tick}${entropy}`;
}

export function nowISO(): ISODateTime {
  return new Date().toISOString();
}
