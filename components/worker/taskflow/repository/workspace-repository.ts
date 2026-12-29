import type { WorkspaceData } from "@worker/types";
import { createPrivateWorkspace, parseWorkerWorkspace, validateWorkerWorkspace } from "@worker/lib/worker-schema";
import { assertWorkspaceCapacity } from "@worker/lib/worker-limits";
import { assertWorkerCloudCapacity, getWorkerIdentity, getWorkerWorkspace, saveWorkerWorkspace } from "../../../../lib/worker-cloud";
export {
  configureWorkerSession, disposeWorkerSession, subscribeWorkerSync, getWorkerSyncSnapshot,
  retryWorkerSync, reloadWorkerFromCloud, exportWorkerDraft,
} from "../../../../lib/worker-cloud";
export type { WorkerIdentity, WorkerSessionOptions, WorkerSyncSnapshot, WorkerSyncStatus } from "../../../../lib/worker-cloud";

/** Session storage facade. Domain data never goes to localStorage. */
export interface WorkspaceRepository {
  load(): WorkspaceData;
  save(data: WorkspaceData): Promise<void>;
  reset(options: { confirmed: true }): WorkspaceData;
  exportJSON(): string;
  importJSON(json: string): WorkspaceData | null;
  readonly storageName: string;
}

/** Strict validation; never silently repairs corrupt or foreign account data. */
export function normalizeWorkspace(raw: unknown, uid = getWorkerIdentity().uid): WorkspaceData | null {
  try {
    const data = validateWorkerWorkspace(raw, uid);
    assertWorkerCloudCapacity(data);
    return data;
  } catch { return null; }
}

export function createWorkspaceRepository(): WorkspaceRepository {
  return {
    get storageName() { return getWorkerIdentity().preview ? "preview-memory" : "firestore-private"; },
    load: getWorkerWorkspace,
    save: saveWorkerWorkspace,
    reset(options) {
      if (options?.confirmed !== true) throw new Error("清空工作區前必須確認。");
      const data = createPrivateWorkspace(getWorkerIdentity());
      assertWorkspaceCapacity(data);
      return data;
    },
    exportJSON() { return JSON.stringify(getWorkerWorkspace()); },
    importJSON(json) {
      try {
        const data = parseWorkerWorkspace(json, getWorkerIdentity().uid);
        assertWorkerCloudCapacity(data);
        return data;
      } catch { return null; }
    },
  };
}
const repository = createWorkspaceRepository();
export function getWorkspaceRepository(): WorkspaceRepository { return repository; }
