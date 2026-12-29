import { getAuth } from "firebase/auth";
import { doc, onSnapshot, runTransaction, serverTimestamp, type Firestore } from "firebase/firestore";
import type { WorkspaceData } from "@worker/types";
import { createPrivateWorkspace, parseWorkerWorkspace, validateWorkerWorkspace } from "@worker/lib/worker-schema";
import { WorkerCapacityError, assertWorkspaceCapacity, utf8ByteSize, WORKER_CAPACITY_BYTES, WORKER_CHUNK_BYTES, WORKER_MAX_CHUNKS } from "@worker/lib/worker-limits";

export type WorkerSyncStatus = "idle" | "loading" | "synced" | "pending" | "saving" | "offline" | "error" | "conflict" | "blocked" | "preview";
export interface WorkerSyncSnapshot {
  status: WorkerSyncStatus;
  revision: number;
  pending: boolean;
  bytes: number;
  capacityBytes: number;
  loadedUid: string | null;
  error: { code: string; message: string } | null;
}
export interface WorkerIdentity { uid: string; name?: string; email?: string }
export interface WorkerSessionOptions { identity: WorkerIdentity; db?: Firestore; preview?: boolean }
interface Manifest { version: 1; revision: number; chunkCount: number; totalBytes: number; updatedAt: unknown }
interface Session {
  identity: WorkerIdentity;
  db?: Firestore;
  preview: boolean;
  disposed: boolean;
  loaded: boolean;
  draft: WorkspaceData | null;
  revision: number;
  dirty: boolean;
  generation: number;
  savePromise: Promise<void> | null;
  unsubscribe: (() => void) | null;
  removeNetworkListeners: (() => void) | null;
  reloadSequence: number;
  reloading: boolean;
  observedRevision: number | null;
}
class WorkerCloudError extends Error {
  constructor(readonly code: string, message: string) { super(message); this.name = "WorkerCloudError"; }
}
const syncListeners = new Set<() => void>();
const dataListeners = new Set<(data: WorkspaceData | null) => void>();
let session: Session | null = null;
const emptySnapshot = (): WorkerSyncSnapshot => ({ status: "idle", revision: 0, pending: false, bytes: 0, capacityBytes: WORKER_CAPACITY_BYTES, loadedUid: null, error: null });
let snapshot = emptySnapshot();

export function getWorkerSyncSnapshot(): WorkerSyncSnapshot { return snapshot; }
export function subscribeWorkerSync(listener: () => void): () => void {
  syncListeners.add(listener);
  return () => { syncListeners.delete(listener); };
}
export function subscribeWorkerData(listener: (data: WorkspaceData | null) => void): () => void {
  dataListeners.add(listener);
  return () => { dataListeners.delete(listener); };
}
function emitData(data: WorkspaceData | null) { for (const listener of dataListeners) listener(data); }
function updateSnapshot(s: Session, patch: Partial<WorkerSyncSnapshot>) {
  if (session !== s || s.disposed) return;
  snapshot = { ...snapshot, ...patch, revision: s.revision, pending: s.dirty, loadedUid: s.loaded ? s.identity.uid : null };
  for (const listener of syncListeners) listener();
}
function isCurrent(s: Session) { return session === s && !s.disposed; }
function assertCurrent(s: Session) {
  if (!isCurrent(s)) throw new WorkerCloudError("session-disposed", "帳戶已切換；舊工作區同步已取消。");
  const authenticatedUser = s.preview || !s.db ? null : getAuth(s.db.app).currentUser;
  if (!s.preview && (!authenticatedUser || authenticatedUser.uid !== s.identity.uid || authenticatedUser.isAnonymous === true)) {
    throw new WorkerCloudError("session-disposed", "登入帳戶已改變；請重新開啟工作者模式。");
  }
}
function activeSession(): Session {
  const s = session;
  if (!s || !s.loaded || !s.draft) throw new WorkerCloudError("not-loaded", "工作區尚未成功載入，不能編輯或儲存。");
  assertCurrent(s);
  return s;
}
function failure(s: Session, error: unknown) {
  if (!isCurrent(s)) return;
  const code = typeof (error as { code?: unknown })?.code === "string" ? (error as { code: string }).code.replace(/^firestore\//, "") : "unknown";
  const blocked = code === "permission-denied" || code === "unauthenticated" || code === "session-disposed";
  const offline = code === "unavailable" || code === "deadline-exceeded" || (typeof navigator !== "undefined" && navigator.onLine === false);
  const message = code === "conflict" ? "另一個視窗已更新雲端資料。此處草稿仍保留；請先匯出，或確認後重新載入。"
    : blocked ? "無法存取此帳戶的私人雲端工作區。請確認登入及 Firestore 規則；目前資料未同步。"
    : offline ? "目前離線或雲端無法連線；草稿保留在此視窗，尚未同步。"
    : error instanceof Error ? error.message : "雲端讀寫失敗；草稿仍保留，請重試或匯出。";
  updateSnapshot(s, { status: code === "conflict" ? "conflict" : blocked ? "blocked" : offline ? "offline" : "error", error: { code, message } });
}

export function getWorkerIdentity(): WorkerIdentity & { preview: boolean } {
  const s = activeSession();
  return { ...s.identity, preview: s.preview };
}
export function getWorkerWorkspace(): WorkspaceData { return activeSession().draft!; }
export function exportWorkerDraft(): string { return JSON.stringify(getWorkerWorkspace()); }

/** Preserve Unicode code points; each slot is measured as UTF-8 bytes. */
export function chunkWorkerJSON(json: string): string[] {
  assertWorkspaceCapacity(json);
  const chunks: string[] = [];
  let current = "";
  let bytes = 0;
  for (const character of json) {
    const size = utf8ByteSize(character);
    if (bytes + size > WORKER_CHUNK_BYTES) { chunks.push(current); current = ""; bytes = 0; }
    current += character;
    bytes += size;
  }
  if (current) chunks.push(current);
  if (!chunks.length || chunks.length > WORKER_MAX_CHUNKS) {
    const error = new WorkerCapacityError(utf8ByteSize(json));
    error.message = "工作區接近 5 MiB 上限，Unicode 字元分塊需要最多 60 bytes 餘裕；請減少少量內容。這次修改尚未儲存。";
    throw error;
  }
  return chunks;
}
/** Check the rare near-limit Unicode fragmentation before committing local state. */
export function assertWorkerCloudCapacity(data: WorkspaceData | string): number {
  const json = typeof data === "string" ? data : JSON.stringify(data);
  const bytes = assertWorkspaceCapacity(json);
  if (bytes > WORKER_CAPACITY_BYTES - 3 * WORKER_MAX_CHUNKS) chunkWorkerJSON(json);
  return bytes;
}
function manifest(raw: unknown): Manifest {
  const m = raw as Manifest;
  if (!m || Object.keys(m).sort().join(",") !== "chunkCount,revision,totalBytes,updatedAt,version" || m.version !== 1
    || !Number.isSafeInteger(m.revision) || m.revision < 1 || m.revision > 2147483647
    || !Number.isInteger(m.chunkCount) || m.chunkCount < 1 || m.chunkCount > WORKER_MAX_CHUNKS
    || !Number.isInteger(m.totalBytes) || m.totalBytes < 1 || m.totalBytes > WORKER_CAPACITY_BYTES) {
    throw new WorkerCloudError("invalid-cloud-data", "雲端工作區的儲存資訊無效，已停止載入以免覆蓋資料。");
  }
  return m;
}
const manifestRef = (s: Session) => doc(s.db!, "workerWorkspaces", s.identity.uid);
const chunkRef = (s: Session, index: number) => doc(s.db!, "workerWorkspaces", s.identity.uid, "chunks", String(index));

async function readCloud(s: Session): Promise<{ data: WorkspaceData; revision: number }> {
  assertCurrent(s);
  return runTransaction(s.db!, async (tx) => {
    assertCurrent(s);
    const root = await tx.get(manifestRef(s));
    assertCurrent(s);
    if (!root.exists()) return { data: createPrivateWorkspace(s.identity), revision: 0 };
    const m = manifest(root.data());
    const contents: string[] = [];
    // One transaction gives a coherent manifest and chunk revision on retries.
    for (let index = 0; index < m.chunkCount; index += 1) {
      const record = await tx.get(chunkRef(s, index));
      assertCurrent(s);
      const value = record.data();
      if (!record.exists() || !value || Object.keys(value).sort().join(",") !== "content,revision"
        || value.revision !== m.revision || typeof value.content !== "string"
        || utf8ByteSize(value.content) < 1 || utf8ByteSize(value.content) > WORKER_CHUNK_BYTES) {
        throw new WorkerCloudError("invalid-cloud-data", "雲端資料區塊缺失或版本不一致，已保留目前草稿。");
      }
      contents.push(value.content);
    }
    const json = contents.join("");
    if (assertWorkspaceCapacity(json) !== m.totalBytes) throw new WorkerCloudError("invalid-cloud-data", "雲端資料大小不一致，已停止載入。");
    return { data: parseWorkerWorkspace(json, s.identity.uid), revision: m.revision };
  });
}

export function disposeWorkerSession(): void {
  const old = session;
  session = null;
  if (old) {
    old.disposed = true;
    old.unsubscribe?.();
    old.removeNetworkListeners?.();
    old.unsubscribe = old.removeNetworkListeners = null;
    old.draft = null;
    old.dirty = false;
  }
  snapshot = emptySnapshot();
  emitData(null);
  for (const listener of syncListeners) listener();
}

export async function configureWorkerSession(options: WorkerSessionOptions): Promise<WorkspaceData> {
  disposeWorkerSession();
  const identity = { ...options.identity };
  if (!identity.uid || identity.uid.includes("/") || identity.uid.length > 128) throw new WorkerCloudError("identity", "工作者模式需要有效的登入帳戶。");
  if (!options.preview && !options.db) throw new WorkerCloudError("configuration", "工作者模式尚未設定雲端資料庫。");
  const s: Session = { identity, db: options.db, preview: options.preview === true, disposed: false, loaded: false, draft: null, revision: 0, dirty: false, generation: 0, savePromise: null, unsubscribe: null, removeNetworkListeners: null, reloadSequence: 0, reloading: false, observedRevision: null };
  session = s;
  updateSnapshot(s, { status: "loading", error: null });
  try {
    const loaded = s.preview ? { data: createPrivateWorkspace(identity), revision: 0 } : await readCloud(s);
    assertCurrent(s);
    s.loaded = true;
    s.draft = loaded.data;
    s.revision = loaded.revision;
    updateSnapshot(s, { status: s.preview ? "preview" : "synced", bytes: assertWorkspaceCapacity(loaded.data), error: null });
    emitData(loaded.data);
    if (!s.preview) listen(s);
    return loaded.data;
  } catch (error) { failure(s, error); throw error; }
}

/** Stage the live draft before debounce so status/export include unacknowledged edits. */
export function markWorkerDraft(data: WorkspaceData): void {
  const s = activeSession();
  const bytes = assertWorkerCloudCapacity(data);
  validateWorkerWorkspace(data, s.identity.uid);
  if (s.draft === data) return;
  s.draft = data;
  s.dirty = true;
  s.generation += 1;
  const blocked = ["conflict", "blocked", "error", "offline", "loading"].includes(snapshot.status);
  updateSnapshot(s, { bytes, status: s.preview ? "preview" : blocked ? snapshot.status : "pending" });
}

export async function saveWorkerWorkspace(data: WorkspaceData): Promise<void> {
  const s = activeSession();
  markWorkerDraft(data);
  if (s.reloading) throw new WorkerCloudError("load-in-progress", "正在載入雲端版本；草稿已保留。");
  if (s.savePromise) return s.savePromise;
  if (!s.dirty) return;
  if (snapshot.status === "conflict" || snapshot.status === "blocked") throw new WorkerCloudError(snapshot.status, snapshot.error?.message ?? "雲端同步已停止。");
  if (s.preview) { s.dirty = false; updateSnapshot(s, { status: "preview", error: null }); return; }
  const operation = async () => {
    try {
      while (s.dirty) {
        assertCurrent(s);
        if (typeof navigator !== "undefined" && navigator.onLine === false) throw new WorkerCloudError("unavailable", "離線中。");
        const generation = s.generation;
        const expectedRevision = s.revision;
        const json = JSON.stringify(s.draft);
        const bytes = assertWorkspaceCapacity(json);
        const chunks = chunkWorkerJSON(json);
        updateSnapshot(s, { status: "saving", error: null });
        const nextRevision = await runTransaction(s.db!, async (tx) => {
          assertCurrent(s);
          const root = await tx.get(manifestRef(s));
          assertCurrent(s);
          const old = root.exists() ? manifest(root.data()) : null;
          if ((old?.revision ?? 0) !== expectedRevision) throw new WorkerCloudError("conflict", "雲端版本已變更。");
          const revision = expectedRevision + 1;
          if (revision > 2147483647) throw new WorkerCloudError("revision-limit", "工作區版本已達儲存上限。");
          // All occupied slots need the same atomic revision. Do not write 20
          // documents for a small workspace; delete only formerly occupied slots.
          chunks.forEach((content, index) => tx.set(chunkRef(s, index), { revision, content }));
          for (let index = chunks.length; index < (old?.chunkCount ?? 0); index += 1) tx.delete(chunkRef(s, index));
          tx.set(manifestRef(s), { version: 1, revision, chunkCount: chunks.length, totalBytes: bytes, updatedAt: serverTimestamp() });
          assertCurrent(s);
          return revision;
        });
        assertCurrent(s);
        s.revision = nextRevision;
        if (s.generation === generation) s.dirty = false;
        updateSnapshot(s, { status: s.dirty ? "pending" : "synced", error: null });
      }
    } catch (error) { failure(s, error); throw error; }
  };
  s.savePromise = operation();
  try { await s.savePromise; } finally {
    s.savePromise = null;
    // A remote manifest can arrive between the transaction's commit and its
    // acknowledgement. Do not lose that event while an own save is in flight.
    if (isCurrent(s) && s.observedRevision !== null && s.observedRevision > s.revision) {
      if (s.dirty) failure(s, new WorkerCloudError("conflict", "雲端版本已變更。"));
      else void reloadWorkerFromCloud().catch(() => { /* reload publishes its error */ });
    }
  }
}

export async function reloadWorkerFromCloud(): Promise<WorkspaceData> {
  const s = session;
  if (!s) throw new WorkerCloudError("not-loaded", "沒有工作者 session。");
  assertCurrent(s);
  if (s.savePromise) throw new WorkerCloudError("save-in-progress", "請等待目前的儲存完成後再重新載入。");
  if (s.reloading) throw new WorkerCloudError("load-in-progress", "雲端資料正在載入。");
  s.reloading = true;
  let accepted = false;
  const sequence = ++s.reloadSequence;
  const generation = s.generation;
  updateSnapshot(s, { status: "loading" });
  try {
    const loaded = s.preview ? { data: createPrivateWorkspace(s.identity), revision: 0 } : await readCloud(s);
    assertCurrent(s);
    if (sequence !== s.reloadSequence || generation !== s.generation) throw new WorkerCloudError("conflict", "重新載入期間產生了新草稿；未覆蓋本機資料。");
    s.loaded = true;
    s.draft = loaded.data;
    s.revision = loaded.revision;
    s.dirty = false;
    updateSnapshot(s, { status: s.preview ? "preview" : "synced", bytes: assertWorkspaceCapacity(loaded.data), error: null });
    emitData(loaded.data);
    if (!s.preview && !s.unsubscribe) listen(s);
    accepted = true;
    return loaded.data;
  } catch (error) { failure(s, error); throw error; }
  finally {
    s.reloading = false;
    // A newer manifest can arrive while the coherent read is awaiting its
    // acknowledgement. Replay that observation after a successful read only;
    // failures must not create a tight automatic retry loop.
    if (accepted && isCurrent(s) && s.observedRevision !== null && s.observedRevision > s.revision) {
      if (s.dirty) failure(s, new WorkerCloudError("conflict", "雲端版本已變更。"));
      else void reloadWorkerFromCloud().catch(() => { /* reload publishes its error */ });
    }
  }
}

export async function retryWorkerSync(): Promise<void> {
  const s = session;
  if (!s) throw new WorkerCloudError("not-loaded", "沒有工作者 session。");
  assertCurrent(s);
  if (!s.loaded) { await reloadWorkerFromCloud(); return; }
  if (snapshot.status === "conflict") throw new WorkerCloudError("conflict", snapshot.error!.message);
  if (s.dirty) {
    updateSnapshot(s, { status: "pending", error: null });
    await saveWorkerWorkspace(s.draft!);
  } else { await reloadWorkerFromCloud(); }
  if (!s.preview && !s.unsubscribe) listen(s);
}

function listen(s: Session) {
  s.unsubscribe = onSnapshot(manifestRef(s), { includeMetadataChanges: true }, (record) => {
    if (!isCurrent(s) || record.metadata.hasPendingWrites) return;
    if (record.metadata.fromCache) {
      if (!["blocked", "conflict", "error", "loading"].includes(snapshot.status)) failure(s, new WorkerCloudError("unavailable", "未確認雲端連線。"));
      return;
    }
    try {
      const remoteRevision = record.exists() ? manifest(record.data()).revision : 0;
      s.observedRevision = remoteRevision;
      if (s.savePromise || s.reloading) return;
      if (remoteRevision === s.revision) {
        if (snapshot.status === "offline") updateSnapshot(s, { status: s.dirty ? "pending" : "synced", error: null });
        return;
      }
      if (s.dirty) { failure(s, new WorkerCloudError("conflict", "雲端版本已變更。")); return; }
      void reloadWorkerFromCloud().catch(() => { /* reload publishes its error */ });
    } catch (error) { failure(s, error); }
  }, (error) => {
    s.unsubscribe?.();
    s.unsubscribe = null;
    failure(s, error);
  });
  if (typeof window !== "undefined" && !s.removeNetworkListeners) {
    const offline = () => { if (isCurrent(s)) failure(s, new WorkerCloudError("unavailable", "離線中。")); };
    const online = () => {
      if (!isCurrent(s) || snapshot.status === "conflict" || snapshot.status === "blocked") return;
      void retryWorkerSync().catch(() => { /* retry publishes its error */ });
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    s.removeNetworkListeners = () => { window.removeEventListener("offline", offline); window.removeEventListener("online", online); };
  }
}
