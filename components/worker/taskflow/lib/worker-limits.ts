/** The quota covers the complete serialized workspace, including metadata. */
export const WORKER_CAPACITY_BYTES = 5 * 1024 * 1024;
export const WORKER_CHUNK_BYTES = 256 * 1024;
export const WORKER_MAX_CHUNKS = 20;

export class WorkerCapacityError extends Error {
  readonly code = "worker/capacity-exceeded";
  readonly capacityBytes = WORKER_CAPACITY_BYTES;

  constructor(readonly byteSize: number) {
    super("工作者資料超過 5 MiB 容量，請先刪除不需要的內容或匯出備份；這次修改尚未儲存。");
    this.name = "WorkerCapacityError";
  }
}

/** Matches TextEncoder, including replacement of unpaired UTF-16 surrogates. */
export function utf8ByteSize(value: string): number {
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index += 1;
      } else bytes += 3;
    } else bytes += 3;
  }
  return bytes;
}

/** Strings are already serialized JSON; objects use compact JSON serialization. */
export function workspaceByteSize(workspaceOrJSON: unknown): number {
  let serialized: string;
  if (typeof workspaceOrJSON === "string") serialized = workspaceOrJSON;
  else {
    try {
      serialized = JSON.stringify(workspaceOrJSON);
    } catch {
      throw new Error("工作者資料無法轉成 JSON，請檢查是否含循環參照或不支援的值。");
    }
    if (typeof serialized !== "string") throw new Error("工作者資料必須是可序列化的 JSON。");
  }
  return utf8ByteSize(serialized);
}

/** Call before the store commits a draft and before any persistence write. */
export function assertWorkspaceCapacity(workspaceOrJSON: unknown): number {
  const bytes = workspaceByteSize(workspaceOrJSON);
  if (bytes > WORKER_CAPACITY_BYTES) throw new WorkerCapacityError(bytes);
  return bytes;
}
