import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WorkerDocumentHead, exitWorkerPage } from "./WorkerPageChrome";
import { ArrowLeft, Cloud, Download, Upload, RefreshCw } from "lucide-react";
import WorkerApplication from "@worker/WorkerApplication";
import { configureWorkerSession, disposeWorkerSession, getWorkerSyncSnapshot, subscribeWorkerSync, retryWorkerSync, reloadWorkerFromCloud, exportWorkerDraft } from "@worker/repository/workspace-repository";
import { useWorkspaceStore, flushWorkspaceSave } from "@worker/store/workspace-store";
import { useUIStore } from "@worker/store/ui-store";
import { WORKER_CAPACITY_BYTES } from "@worker/lib/worker-limits";
import type { Firestore } from "firebase/firestore";

type Identity = { uid: string; name?: string; email?: string };
const labels = {
  idle: "等待載入", loading: "載入工作資料…", synced: "已同步雲端", pending: "等待同步",
  saving: "正在同步…", offline: "離線・尚未同步", error: "同步失敗", conflict: "其他裝置已更新",
  blocked: "雲端尚未啟用", preview: "預覽・資料只存在記憶體",
};
function resetWorkerUI() {
  const ui = useUIStore.getState();
  ui.resolveConfirm(false);
  useUIStore.setState({ taskPanelId: null, createModal: null, searchOpen: false, mobileSidebarOpen: false, toasts: [] });
}
export default function WorkerWorkspace({ identity, db, preview = false }: { identity: Identity; db?: Firestore; preview?: boolean }) {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const importing = useRef(false);
  const snapshot = useSyncExternalStore(subscribeWorkerSync, getWorkerSyncSnapshot, getWorkerSyncSnapshot);

  useEffect(() => {
    let current = true;
    resetWorkerUI();
    configureWorkerSession({ identity, db, preview }).then(() => {
      if (current) setReady(true);
    }).catch(error => {
      if (current) setLoadError(error?.message || "無法載入工作資料；原資料未被覆蓋。");
    });
    return () => { current = false; disposeWorkerSession(); resetWorkerUI(); };
  }, [identity.uid, attempt, db, preview]);

  const requestExit = () => {
    flushWorkspaceSave();
    const current = getWorkerSyncSnapshot();
    if ((current.pending || current.status === "saving" || current.status === "conflict") &&
      !window.confirm("部分工作資料尚未同步。請先匯出備份，否則退出後可能失去尚未同步的修改。仍要退出嗎？")) return;
    exitWorkerPage();
  };
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      if (event.data?.type === "evon-worker:request-close") requestExit();
    };
    const preventLoss = (event: BeforeUnloadEvent) => {
      if (!getWorkerSyncSnapshot().pending) return;
      event.preventDefault(); event.returnValue = "";
    };
    window.addEventListener("message", receive);
    window.addEventListener("beforeunload", preventLoss);
    return () => { window.removeEventListener("message", receive); window.removeEventListener("beforeunload", preventLoss); };
  }, []);

  const download = () => {
    try {
      const content = exportWorkerDraft();
      const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = `evonchat-worker-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("已匯出目前工作資料，包括尚未同步的修改。");
    } catch { setNotice("目前沒有可匯出的工作資料。"); }
  };
  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || importing.current) return;
    if (file.size > WORKER_CAPACITY_BYTES) { setNotice("備份超過 5 MiB 上限，未修改原資料。"); return; }
    importing.current = true;
    const expectedUid = identity.uid;
    try {
      const text = await file.text();
      if (getWorkerSyncSnapshot().loadedUid !== expectedUid) return;
      if (!window.confirm("匯入會取代目前帳號的全部工作資料。建議先匯出備份。確定繼續嗎？")) return;
      const ok = useWorkspaceStore.getState().importWorkspace(text);
      setNotice(ok ? "匯入資料已通過驗證，正在等待儲存。" : "備份格式、帳號或容量不符；原資料未被覆蓋。");
    } catch { setNotice("無法匯入此備份；原資料未被覆蓋。"); }
    finally { importing.current = false; }
  };
  const retry = async () => {
    try { await retryWorkerSync(); } catch { setNotice("同步仍未成功，請保留此頁或匯出備份。"); }
  };
  const loadLatest = async () => {
    if (!window.confirm("載入雲端最新版本會放棄此頁尚未同步的修改。請先匯出備份。確定載入嗎？")) return;
    try { await reloadWorkerFromCloud(); setNotice("已載入雲端版本。"); }
    catch { setNotice("無法載入雲端版本；目前草稿已保留。"); }
  };
  const percentage = Math.min(100, Math.ceil(snapshot.bytes / WORKER_CAPACITY_BYTES * 100));

  return <><WorkerDocumentHead preview={preview} />
    <div className="worker-host flex h-dvh min-h-0 flex-col overflow-hidden bg-bg text-fg">
      <div className="worker-session-bar flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2">
        <button type="button" onClick={requestExit} className="worker-host-button" aria-label="返回 EVONCHAT"><ArrowLeft size={18} /></button>
        <span className="text-md font-semibold">工作者模式</span>
        <span className="worker-sync-label ml-auto inline-flex min-w-0 items-center gap-1 text-xs text-fg-muted" role="status"><Cloud size={14} />{snapshot.status === "synced" && snapshot.revision === 0 ? "雲端已連接" : labels[snapshot.status] || "等待同步"}</span>
        <details className="worker-storage-details">
          <summary className="worker-host-button tabular-nums" aria-label="工作者模式容量與備份">{(snapshot.bytes / 1048576).toFixed(2)} / 5 MiB</summary>
          <div className="worker-storage-popover">
            <p className="font-medium">此帳號的工作資料</p>
            <progress value={snapshot.bytes} max={WORKER_CAPACITY_BYTES} aria-label="工作資料已使用容量" />
            <p className="text-xs text-fg-muted">已使用 {percentage}% · 上限 5 MiB（約 5.24 MB）。與專案檔案分開計算，仍使用同一個 Firebase 專案。</p>
            {percentage >= 80 && <p role="status" className="text-xs text-warning">容量接近上限，請刪除不需要的資料或先匯出備份。</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="worker-host-button" disabled={!ready} onClick={download}><Download size={15} />匯出備份</button>
              <button type="button" className="worker-host-button" disabled={!ready} onClick={() => picker.current?.click()}><Upload size={15} />匯入備份</button>
            </div>
            <p className="text-xs text-fg-muted">包含任務、專案、留言與模板；附件目前只保存連結，不上傳檔案。</p>
          </div>
        </details>
        <input ref={picker} type="file" accept="application/json,.json" onChange={importFile} hidden aria-label="匯入工作者模式備份" />
      </div>
      {(notice || snapshot.error) && <div className="worker-notice border-b border-line bg-warning-soft px-3 py-2 text-sm" role="status">
        <span>{snapshot.error?.message || notice}</span>
        {["error", "offline", "blocked"].includes(snapshot.status) && ready && <button type="button" className="worker-host-button" onClick={retry}><RefreshCw size={14} />重試同步</button>}
        {snapshot.status === "conflict" && <><button type="button" className="worker-host-button" onClick={download}>匯出草稿</button><button type="button" className="worker-host-button" onClick={loadLatest}>載入雲端版本</button></>}
        {notice && <button type="button" className="worker-host-button" aria-label="關閉提示" onClick={() => setNotice("")}>×</button>}
      </div>}
      <div className="min-h-0 min-w-0 flex-1">
        {ready ? <WorkerApplication /> : <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center" aria-busy={!loadError}>
          <p>{loadError || "正在載入工作者模式…"}</p>
          {loadError && <><p className="text-sm text-fg-muted">原資料沒有被覆蓋。請確認登入及工作者模式的 Firebase 規則。</p><button type="button" className="worker-host-button" onClick={() => { setLoadError(""); setReady(false); setAttempt(value => value + 1); }}>重新載入</button></>}
        </div>}
      </div>
    </div>
    <style jsx global>{`
      html, body, #__next { height: 100%; margin: 0; overflow: hidden; }
      .worker-host { font-family: ui-sans-serif, system-ui, -apple-system, "Microsoft JhengHei", sans-serif; height: 100dvh; }
      .worker-session-bar { padding-top: max(8px, env(safe-area-inset-top)); }
      .worker-host-button { display: inline-flex; min-height: 36px; align-items: center; justify-content: center; gap: 6px; border: 1px solid #e5e7eb; border-radius: 7px; padding: 6px 10px; background: white; color: #374151; font-size: 12px; cursor: pointer; }
      .worker-host-button:hover { background: #f3f4f6; }
      .worker-host-button:disabled { opacity: .5; cursor: not-allowed; }
      .worker-host-button:focus-visible { outline: 2px solid #4361ee; outline-offset: 2px; }
      .worker-storage-details { position: relative; }
      .worker-storage-details summary { list-style: none; }
      .worker-storage-details summary::-webkit-details-marker { display: none; }
      .worker-storage-popover { position: absolute; top: calc(100% + 8px); right: 0; z-index: 100; width: min(330px, calc(100vw - 24px)); display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 1px solid #e5e7eb; border-radius: 10px; background: white; box-shadow: 0 4px 16px #11182712; }
      .worker-storage-popover p { margin: 0; }
      .worker-storage-popover progress { width: 100%; accent-color: #4361ee; }
      .worker-notice { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      @media(max-width: 640px) { .worker-host-button { min-height: 44px; } .worker-sync-label { max-width: 125px; } .worker-session-bar { gap: 6px; } .worker-storage-details { margin-left: auto; } }
    `}</style>
  </>;
}
