/**
 * The only persistence boundary in the app. Implementations store opaque
 * strings; the repository layer decides what to serialize. Swap the adapter
 * (e.g. for an HTTP-backed one) without touching store or feature code.
 */
export interface StorageAdapter {
  readonly name: string;
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}
