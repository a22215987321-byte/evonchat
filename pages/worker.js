import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { WorkerDocumentHead, exitWorkerPage } from "../components/worker/WorkerPageChrome";

const WorkerWorkspace = dynamic(() => import("../components/worker/WorkerWorkspace"), { ssr: false });

export default function WorkerPage() {
  const [session, setSession] = useState({ loading: true, user: null });
  useEffect(() => onAuthStateChanged(auth, user => setSession({ loading: false, user })), []);
  const enabled = process.env.NEXT_PUBLIC_WORKER_CLOUD_ENABLED === "true";
  if (session.loading) return <><WorkerDocumentHead /><main style={{ padding: 24 }}>正在確認登入…</main></>;
  if (!session.user || session.user.isAnonymous || !enabled) return <><WorkerDocumentHead /><main style={{ minHeight: "100dvh", display: "grid", placeContent: "center", gap: 16, padding: 24, boxSizing: "border-box", background: "#f6f7f9", color: "#111827" }}>
    <h1 style={{ margin: 0, fontSize: 22 }}>工作者模式</h1>
    <p style={{ maxWidth: 440, margin: 0, lineHeight: 1.7 }}>{!session.user || session.user.isAnonymous ? "請先使用 EVONCHAT 帳號登入，才能使用私人工作區。" : "工作者模式已準備好；雲端功能須先合併並驗證 Firebase 安全與容量規則，再啟用。現在不會寫入或覆蓋你的資料。"}</p>
    <button type="button" onClick={exitWorkerPage} style={{ minHeight: 44, padding: "10px 16px", border: "1px solid #d3d7de", borderRadius: 8, background: "white", cursor: "pointer" }}>返回 EVONCHAT</button>
    {process.env.NODE_ENV === "development" && <a href="/worker-preview" style={{ color: "#4361ee" }}>查看可操作預覽（不使用真實資料）</a>}
  </main></>;
  const user = session.user;
  return <WorkerWorkspace key={user.uid} db={db} identity={{ uid: user.uid, name: user.displayName || "我的工作區", email: user.email || "" }} />;
}
