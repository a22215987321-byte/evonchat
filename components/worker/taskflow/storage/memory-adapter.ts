import type { StorageAdapter } from "@worker/storage/storage-adapter";

/** In-memory adapter used during server rendering and in tests. */
export class MemoryStorageAdapter implements StorageAdapter {
  readonly name = "memory";
  private readonly map = new Map<string, string>();

  get(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  set(key: string, value: string): void {
    this.map.set(key, value);
  }

  remove(key: string): void {
    this.map.delete(key);
  }
}
