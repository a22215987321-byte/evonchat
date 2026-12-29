import { LocalStorageAdapter } from "@worker/storage/local-storage-adapter";
import { MemoryStorageAdapter } from "@worker/storage/memory-adapter";
import type { StorageAdapter } from "@worker/storage/storage-adapter";

export type { StorageAdapter } from "@worker/storage/storage-adapter";
export { LocalStorageAdapter } from "@worker/storage/local-storage-adapter";
export { MemoryStorageAdapter } from "@worker/storage/memory-adapter";

/** Picks the right adapter for the current runtime. */
export function createDefaultStorageAdapter(): StorageAdapter {
  if (typeof window === "undefined") return new MemoryStorageAdapter();
  return new LocalStorageAdapter();
}
