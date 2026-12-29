import type { StorageAdapter } from "@worker/storage/storage-adapter";

/** Browser localStorage. Every call is guarded so private mode / quota errors never crash the app. */
export class LocalStorageAdapter implements StorageAdapter {
  readonly name = "localStorage";

  private get storage(): Storage | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  get(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  set(key: string, value: string): void {
    try {
      this.storage?.setItem(key, value);
    } catch (error) {
      console.warn("[storage] failed to persist workspace", error);
    }
  }

  remove(key: string): void {
    try {
      this.storage?.removeItem(key);
    } catch {
      // ignore
    }
  }
}
