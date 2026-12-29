import { getAuth } from "firebase/auth";
import { onSnapshot, runTransaction } from "firebase/firestore";
import {
  configureWorkerSession, disposeWorkerSession, getWorkerSyncSnapshot,
  exportWorkerDraft, markWorkerDraft, saveWorkerWorkspace, reloadWorkerFromCloud,
  retryWorkerSync, chunkWorkerJSON, getWorkerWorkspace,
  subscribeWorkerSync,
} from "../lib/worker-cloud";
import { createPrivateWorkspace } from "@worker/lib/worker-schema";
import { WORKER_CAPACITY_BYTES, WORKER_CHUNK_BYTES, utf8ByteSize } from "@worker/lib/worker-limits";
import { createWorkspaceRepository } from "@worker/repository/workspace-repository";
import { useWorkspaceStore, flushWorkspaceSave } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";

jest.mock("firebase/auth", () => ({ getAuth: jest.fn() }));
jest.mock("firebase/firestore", () => ({
  doc: (_db, ...parts) => ({ path: parts.join("/") }),
  onSnapshot: jest.fn(), runTransaction: jest.fn(), serverTimestamp: () => "SERVER_TIMESTAMP",
}));

const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
let auth, db, documents, writes, listener, unsubscribe, transactionError, beforeRead;
const root = uid => `workerWorkspaces/${uid}`;
const snap = value => ({ exists: () => value !== undefined, data: () => clone(value), metadata: { fromCache: false, hasPendingWrites: false } });
const identity = uid => ({ uid, name: uid, email: `${uid}@example.test` });
function seed(data, revision) {
  const json = JSON.stringify(data);
  const chunks = chunkWorkerJSON(json);
  documents.set(root(data.currentUserId), { version: 1, revision, chunkCount: chunks.length, totalBytes: utf8ByteSize(json), updatedAt: "SERVER_TIMESTAMP" });
  chunks.forEach((content, index) => documents.set(`${root(data.currentUserId)}/chunks/${index}`, { revision, content }));
}
async function connect(uid = "A") {
  auth.currentUser = { uid, isAnonymous: false };
  return configureWorkerSession({ identity: identity(uid), db });
}
function remoteSnapshot() { listener(snap(documents.get(root(auth.currentUser.uid)))); }

beforeEach(() => {
  disposeWorkerSession();
  jest.clearAllMocks();
  jest.useFakeTimers();
  auth = { currentUser: { uid: "A", isAnonymous: false } };
  db = { app: {} };
  documents = new Map(); writes = []; transactionError = null; beforeRead = null;
  getAuth.mockReturnValue(auth);
  onSnapshot.mockImplementation((_ref, _options, success) => {
    listener = success; unsubscribe = jest.fn(); return unsubscribe;
  });
  runTransaction.mockImplementation(async (_db, callback) => {
    if (transactionError) throw transactionError;
    // Each callback has one consistent view; writes apply only on success.
    const view = new Map([...documents].map(([key, value]) => [key, clone(value)]));
    const mutations = [];
    const result = await callback({
      get: async ref => { if (beforeRead) await beforeRead(ref); return snap(view.get(ref.path)); },
      set: (ref, value) => mutations.push(["set", ref.path, clone(value)]),
      delete: ref => mutations.push(["delete", ref.path]),
    });
    mutations.forEach(([kind, path, value]) => kind === "set" ? documents.set(path, value) : documents.delete(path));
    writes.push(...mutations);
    return result;
  });
  useUIStore.setState({ toasts: [] });
});
afterEach(() => { disposeWorkerSession(); jest.useRealTimers(); });

test("a missing manifest loads a private empty workspace without writing demo or localStorage", async () => {
  const localStorage = { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() };
  const old = global.localStorage; global.localStorage = localStorage;
  try {
    const data = await connect();
    expect(Object.keys(data.users)).toEqual(["A"]);
    expect(data.projects).toEqual({}); expect(data.tasks).toEqual({});
    expect(writes).toEqual([]);
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(getWorkerSyncSnapshot()).toMatchObject({ loadedUid: "A", revision: 0, pending: false, capacityBytes: WORKER_CAPACITY_BYTES });
  } finally { global.localStorage = old; }
});

test("permission denied blocks initialization and never reseeds or writes", async () => {
  transactionError = { code: "permission-denied" };
  await expect(connect()).rejects.toMatchObject({ code: "permission-denied" });
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "blocked", loadedUid: null, pending: false });
  expect(() => getWorkerWorkspace()).toThrow();
  expect(writes).toEqual([]);
  expect(useWorkspaceStore.getState().hydrated).toBe(false);
});

test("invalid or mixed-revision cloud chunks cannot produce an empty overwrite", async () => {
  seed(createPrivateWorkspace(identity("A")), 3);
  documents.get(`${root("A")}/chunks/0`).revision = 2;
  await expect(connect()).rejects.toMatchObject({ code: "invalid-cloud-data" });
  expect(getWorkerSyncSnapshot().status).toBe("error");
  expect(writes).toEqual([]);
});

test("UTF-8 slots round-trip emoji and Chinese, and 20 slots are a hard bound", () => {
  const json = "🙂繁體中文".repeat(30000);
  const chunks = chunkWorkerJSON(json);
  expect(chunks.join("")).toBe(json);
  expect(chunks.every(content => utf8ByteSize(content) <= WORKER_CHUNK_BYTES)).toBe(true);
  expect(chunkWorkerJSON("a".repeat(WORKER_CAPACITY_BYTES))).toHaveLength(20);
  expect(() => chunkWorkerJSON("a".repeat(WORKER_CAPACITY_BYTES + 1))).toThrow();
  // The final <= 60 bytes may need Unicode boundary headroom. Reject this
  // before a store commit instead of silently writing a twenty-first document.
  const mixedBoundary = "中".repeat(Math.floor(WORKER_CAPACITY_BYTES / 3)) + "a".repeat(WORKER_CAPACITY_BYTES % 3);
  expect(utf8ByteSize(mixedBoundary)).toBe(WORKER_CAPACITY_BYTES);
  expect(() => chunkWorkerJSON(mixedBoundary)).toThrow(/60 bytes/);
});

test("an anonymous token cannot initialize private cloud storage", async () => {
  auth.currentUser = { uid: "A", isAnonymous: true };
  await expect(configureWorkerSession({ identity: identity("A"), db })).rejects.toMatchObject({ code: "session-disposed" });
  expect(runTransaction).not.toHaveBeenCalled();
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "blocked", loadedUid: null });
});

test("CAS conflicts keep the live local draft and block automatic retry", async () => {
  seed(createPrivateWorkspace(identity("A")), 3);
  const loaded = await connect();
  const local = { ...loaded, workspaceName: "Local draft" };
  markWorkerDraft(local);
  seed({ ...loaded, workspaceName: "Other window" }, 4);
  await expect(saveWorkerWorkspace(local)).rejects.toMatchObject({ code: "conflict" });
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "conflict", revision: 3, pending: true });
  expect(JSON.parse(exportWorkerDraft()).workspaceName).toBe("Local draft");
  await expect(retryWorkerSync()).rejects.toMatchObject({ code: "conflict" });
  expect(writes).toEqual([]);
});

test("offline save is not acknowledged, and retry preserves expected revision", async () => {
  const loaded = await connect();
  const local = { ...loaded, workspaceName: "Offline draft" };
  transactionError = { code: "unavailable" };
  await expect(saveWorkerWorkspace(local)).rejects.toMatchObject({ code: "unavailable" });
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "offline", revision: 0, pending: true });
  expect(JSON.parse(exportWorkerDraft()).workspaceName).toBe("Offline draft");
  transactionError = null;
  await retryWorkerSync();
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "synced", revision: 1, pending: false });
  expect(documents.get(root("A")).revision).toBe(1);
});

test("a small workspace only writes its occupied slots and the manifest", async () => {
  const loaded = await connect();
  await saveWorkerWorkspace({ ...loaded, workspaceName: "Saved" });
  const meta = documents.get(root("A"));
  expect(writes.filter(([kind]) => kind === "set")).toHaveLength(meta.chunkCount + 1);
  expect(meta.chunkCount).toBeLessThan(20);
  expect(documents.get(`${root("A")}/chunks/0`).revision).toBe(meta.revision);
});

test("remote changes replace clean data, but preserve dirty data as a conflict", async () => {
  const loaded = await connect();
  useWorkspaceStore.getState().hydrate();
  seed({ ...loaded, workspaceName: "Cloud version" }, 1);
  await reloadWorkerFromCloud();
  expect(useWorkspaceStore.getState().data.workspaceName).toBe("Cloud version");
  useWorkspaceStore.getState().renameWorkspace("Unsaved local");
  seed({ ...loaded, workspaceName: "Next cloud version" }, 2);
  remoteSnapshot();
  expect(getWorkerSyncSnapshot().status).toBe("conflict");
  expect(useWorkspaceStore.getState().data.workspaceName).toBe("Unsaved local");
});

test("account switching cancels a debounce and clears all previous visible data", async () => {
  await connect("A"); useWorkspaceStore.getState().hydrate();
  useWorkspaceStore.getState().renameWorkspace("A secret");
  expect(getWorkerSyncSnapshot().pending).toBe(true);
  await connect("B");
  expect(unsubscribe).toBeDefined();
  useWorkspaceStore.getState().hydrate();
  jest.advanceTimersByTime(151);
  await flushWorkspaceSave();
  expect(getWorkerSyncSnapshot().loadedUid).toBe("B");
  expect(useWorkspaceStore.getState().data.currentUserId).toBe("B");
  expect(exportWorkerDraft()).not.toContain("A secret");
  expect(writes).toEqual([]);
});

test("one read transaction cannot combine a manifest with a newer committed chunk", async () => {
  const data = createPrivateWorkspace(identity("A"));
  seed({ ...data, workspaceName: "Revision one" }, 1);
  beforeRead = async ref => {
    if (ref.path.endsWith("/chunks/0")) seed({ ...data, workspaceName: "Revision two" }, 2);
  };
  const loaded = await connect();
  expect(loaded.workspaceName).toBe("Revision one");
  expect(getWorkerSyncSnapshot().revision).toBe(1);
  expect(writes).toEqual([]);
});

test("reload failure leaves the local draft and pending state intact", async () => {
  const data = await connect();
  markWorkerDraft({ ...data, workspaceName: "Export this" });
  transactionError = { code: "unavailable" };
  await expect(reloadWorkerFromCloud()).rejects.toMatchObject({ code: "unavailable" });
  expect(JSON.parse(exportWorkerDraft()).workspaceName).toBe("Export this");
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "offline", pending: true });
});

test("a newer manifest observed during reload is reconciled after its acknowledgement", async () => {
  const data = await connect();
  useWorkspaceStore.getState().hydrate();
  seed({ ...data, workspaceName: "Revision one" }, 1);
  const transaction = runTransaction.getMockImplementation();
  runTransaction.mockImplementationOnce(async (...args) => {
    const result = await transaction(...args);
    seed({ ...data, workspaceName: "Revision two" }, 2);
    remoteSnapshot();
    return result;
  });
  let unsubscribeSync;
  const refreshed = new Promise(resolve => {
    unsubscribeSync = subscribeWorkerSync(() => {
      const value = getWorkerSyncSnapshot();
      if (value.revision === 2 && value.status === "synced") resolve();
    });
  });
  try {
    await reloadWorkerFromCloud();
    await refreshed;
    // The snapshot acknowledgement and store data are applied synchronously.
    expect(useWorkspaceStore.getState().data.workspaceName).toBe("Revision two");
    expect(getWorkerSyncSnapshot()).toMatchObject({ revision: 2, status: "synced", pending: false });
    expect(writes).toEqual([]);
  } finally { unsubscribeSync(); }
});

test("a failed reload with a newer observation does not auto-retry or lose its draft", async () => {
  const data = await connect();
  markWorkerDraft({ ...data, workspaceName: "Keep draft" });
  seed({ ...data, workspaceName: "Remote version" }, 1);
  runTransaction.mockImplementationOnce(async () => {
    remoteSnapshot();
    throw { code: "unavailable" };
  });
  const before = runTransaction.mock.calls.length;
  await expect(reloadWorkerFromCloud()).rejects.toMatchObject({ code: "unavailable" });
  await Promise.resolve();
  expect(runTransaction.mock.calls.length).toBe(before + 1);
  expect(JSON.parse(exportWorkerDraft()).workspaceName).toBe("Keep draft");
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "offline", pending: true });
});

test("shrinking a workspace deletes only previously occupied tail slots", async () => {
  await connect(); useWorkspaceStore.getState().hydrate();
  for (let index = 0; index < 3; index += 1) {
    useWorkspaceStore.getState().createTask({ title: `Task ${index}`, description: "a".repeat(200000) });
  }
  await flushWorkspaceSave();
  const oldCount = documents.get(root("A")).chunkCount;
  expect(oldCount).toBeGreaterThan(1);
  writes.length = 0;
  useWorkspaceStore.getState().resetWorkspace({ confirmed: true });
  await flushWorkspaceSave();
  const newCount = documents.get(root("A")).chunkCount;
  expect(writes.filter(([kind]) => kind === "delete")).toHaveLength(oldCount - newCount);
  for (let index = newCount; index < oldCount; index += 1) expect(documents.has(`${root("A")}/chunks/${index}`)).toBe(false);
});

test("switching the taskflow user cannot impersonate another uid", async () => {
  await connect(); useWorkspaceStore.getState().hydrate();
  const before = useWorkspaceStore.getState().data;
  useWorkspaceStore.getState().setCurrentUser("B");
  expect(useWorkspaceStore.getState().data).toBe(before);
  expect(useWorkspaceStore.getState().data.currentUserId).toBe("A");
});

test("an A transaction interrupted during a read never writes with B credentials", async () => {
  const loaded = await connect("A");
  let release;
  const pause = new Promise(resolve => { release = resolve; });
  beforeRead = async () => { await pause; };
  const saving = saveWorkerWorkspace({ ...loaded, workspaceName: "A secret" });
  auth.currentUser = { uid: "B", isAnonymous: false };
  disposeWorkerSession();
  beforeRead = null;
  await connect("B");
  release();
  await expect(saving).rejects.toMatchObject({ code: "session-disposed" });
  expect(writes).toEqual([]);
  expect(getWorkerSyncSnapshot()).toMatchObject({ loadedUid: "B", pending: false });
});

test("capacity and invalid imports leave the immutable store state unchanged", async () => {
  await connect(); useWorkspaceStore.getState().hydrate();
  const before = useWorkspaceStore.getState().data;
  const result = useWorkspaceStore.getState().createTask({ title: "Oversize", description: "a".repeat(WORKER_CAPACITY_BYTES) });
  expect(result.result).toBeNull(); expect(result.error).toMatch(/5 MiB/);
  expect(useWorkspaceStore.getState().data).toBe(before);
  expect(getWorkerSyncSnapshot().pending).toBe(false);
  expect(useUIStore.getState().toasts.at(-1).variant).toBe("error");
  expect(useWorkspaceStore.getState().importWorkspace('{"version":2}')).toBe(false);
  expect(useWorkspaceStore.getState().data).toBe(before);
  expect(useWorkspaceStore.getState().importWorkspace(JSON.stringify(createPrivateWorkspace(identity("B"))))).toBe(false);
  expect(useWorkspaceStore.getState().data).toBe(before);
});

test("reset needs explicit confirmation and seeds only the authenticated owner", async () => {
  await connect(); useWorkspaceStore.getState().hydrate();
  const repository = createWorkspaceRepository();
  expect(() => repository.reset()).toThrow(/確認/);
  useWorkspaceStore.getState().resetWorkspace({ confirmed: true });
  const data = useWorkspaceStore.getState().data;
  expect(Object.keys(data.users)).toEqual(["A"]); expect(data.tasks).toEqual({});
});

test("a failed debounced save retains the draft for retry and export", async () => {
  await connect(); useWorkspaceStore.getState().hydrate();
  useWorkspaceStore.getState().renameWorkspace("Keep this draft");
  transactionError = { code: "permission-denied" };
  await flushWorkspaceSave();
  expect(getWorkerSyncSnapshot()).toMatchObject({ status: "blocked", pending: true });
  expect(JSON.parse(exportWorkerDraft()).workspaceName).toBe("Keep this draft");
  expect(writes).toEqual([]);
});

test("preview sessions keep data only in memory and never contact Firestore", async () => {
  await configureWorkerSession({ identity: identity("preview"), preview: true });
  useWorkspaceStore.getState().hydrate();
  useWorkspaceStore.getState().renameWorkspace("Preview draft");
  await flushWorkspaceSave();
  expect(runTransaction).not.toHaveBeenCalled(); expect(onSnapshot).not.toHaveBeenCalled();
  expect(getWorkerSyncSnapshot().status).toBe("preview");
  disposeWorkerSession();
  await configureWorkerSession({ identity: identity("preview"), preview: true });
  expect(exportWorkerDraft()).not.toContain("Preview draft");
});
