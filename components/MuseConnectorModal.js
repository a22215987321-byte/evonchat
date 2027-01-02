import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { toast } from "../lib/toast";

const TOOL_SUMMARY = [
  "讀取個人資料、好友清單與群組清單",
  "瀏覽最新動態消息 / 以本人名義發布動態",
  "查看與新增個人排程 / 休假",
  "讀取與寫入「自己（筆記）」",
  "讀取或發送好友私訊、群組、大廳與 Muse 空間訊息",
  "讀取自定詞彙本與斯洛維尼亞語學習進度",
];

async function copyToClipboard(text, label) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      toast(`已複製${label}`);
      return;
    }
  } catch {
    // fallback below
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    toast(`已複製${label}`);
  } finally {
    document.body.removeChild(ta);
  }
}

export default function MuseConnectorModal({ open, onClose, returnFocusRef }) {
  const [tokenVersion, setTokenVersion] = useState(0);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState(null);

  useEffect(() => {
    if (!open) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    let cancelled = false;
    setLoadingStatus(true);
    getDoc(doc(db, "users", uid))
      .then(snap => {
        if (cancelled) return;
        const ver = snap.exists() ? Number(snap.data()?.mcpTokenVersion || 0) : 0;
        setTokenVersion(ver);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingStatus(false); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
      returnFocusRef?.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, returnFocusRef]);

  if (!open || typeof document === "undefined") return null;

  const baseMcpUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/mcp`
    : "https://www.evonchat.com/api/mcp";

  const handleGenerate = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.isAnonymous) {
      toast("請先使用正式帳號登入再產生金鑰");
      return;
    }
    setBusy(true);
    try {
      const nextVersion = Date.now();
      await updateDoc(doc(db, "users", currentUser.uid), { mcpTokenVersion: nextVersion });
      const idToken = await currentUser.getIdToken(true);
      const refreshToken = currentUser.refreshToken;
      if (!refreshToken) throw new Error("目前登入狀態無法取得更新憑證，請重新登入後再試");

      const res = await fetch("/api/mcp/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, refreshToken, tokenVersion: nextVersion }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        throw new Error(data?.error || "產生金鑰失敗");
      }
      setTokenVersion(nextVersion);
      setIssued(data);
      toast("已產生新的 Muse MCP 個人金鑰");
    } catch (err) {
      toast(err?.message || "產生金鑰失敗，請稍後再試");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "users", currentUser.uid), { mcpTokenVersion: 0 });
      setTokenVersion(0);
      setIssued(null);
      toast("已撤銷所有舊的 Muse MCP 金鑰");
    } catch {
      toast("撤銷失敗，請重試");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483005,
        background: "rgba(0, 0, 0, 0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        boxSizing: "border-box",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Muse MCP 連接器設定"
        style={{
          width: "min(94vw, 560px)",
          maxHeight: "min(88vh, 760px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: "var(--panel)",
          border: "1px solid var(--border)",
          borderRadius: 16,
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.28)",
          color: "var(--text)",
          fontFamily: "var(--font-body)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 18px",
            borderBottom: "1px solid var(--border-soft)",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 17, fontWeight: 700 }}>Muse MCP 連接器</span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "2px 8px",
                borderRadius: 999,
                background: tokenVersion > 0 ? "#eef7f1" : "var(--panel-alt)",
                color: tokenVersion > 0 ? "#2c5a3f" : "var(--text-muted)",
                border: tokenVersion > 0 ? "1px solid #cfe6d6" : "1px solid var(--border)",
              }}
            >
              {loadingStatus ? "檢查中..." : tokenVersion > 0 ? "已啟用" : "未啟用"}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉 Muse MCP 連接器"
            style={{
              background: "none",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              width: 32,
              height: 32,
              borderRadius: 8,
              fontSize: 17,
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "16px 18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
            把下方專屬網址貼進你自己的 <strong>Muse（自訂 MCP 連接器）</strong>，就能讓你的 Muse 直接讀寫你本人的 EvonChat 資料。AI 額度走你自己的 Muse，<strong>不會扣網站 AI 費</strong>。
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={busy}
              style={{
                flex: 1,
                minWidth: 160,
                padding: "10px 14px",
                borderRadius: 10,
                border: "none",
                background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                color: "var(--accent-text)",
                fontSize: 13,
                fontWeight: 700,
                cursor: busy ? "wait" : "pointer",
              }}
            >
              {busy ? "處理中..." : tokenVersion > 0 ? "重新產生個人金鑰" : "產生我的 Muse 連線金鑰"}
            </button>
            {tokenVersion > 0 && (
              <button
                type="button"
                onClick={handleRevoke}
                disabled={busy}
                style={{
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid #ebd3d3",
                  background: "#fbf0f0",
                  color: "#8e5151",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: busy ? "wait" : "pointer",
                }}
              >
                撤銷連線
              </button>
            )}
          </div>

          <div style={{ border: "1px solid var(--border-soft)", borderRadius: 12, padding: 12, background: "var(--panel-alt)", display: "flex", flexDirection: "column", gap: 10 }}>
            <div>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 4 }}>MCP 伺服器網址（Streamable HTTP）</div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <code style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, padding: "6px 8px", borderRadius: 8, background: "var(--panel)", border: "1px solid var(--border)" }}>
                  {issued?.mcpUrl || baseMcpUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyToClipboard(issued?.mcpUrl || baseMcpUrl, " MCP 網址")}
                  style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--panel)", color: "var(--text)", fontSize: 12, cursor: "pointer", flexShrink: 0 }}
                >
                  複製
                </button>
              </div>
            </div>

            {issued?.token && (
              <>
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 4 }}>個人 Bearer Token（填在 Authorization / Token 欄）</div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <code style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, padding: "6px 8px", borderRadius: 8, background: "var(--panel)", border: "1px solid var(--border)" }}>
                      {issued.token}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(issued.token, "個人金鑰")}
                      style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--panel)", color: "var(--text)", fontSize: 12, cursor: "pointer", flexShrink: 0 }}
                    >
                      複製
                    </button>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 4 }}>單一網址模式（若 Muse 連接器沒有 Token 欄，直接貼這條）</div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <code style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, padding: "6px 8px", borderRadius: 8, background: "var(--panel)", border: "1px solid var(--border)" }}>
                      {issued.mcpUrlWithToken}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(issued.mcpUrlWithToken, "完整連線網址")}
                      style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--panel)", color: "var(--text)", fontSize: 12, cursor: "pointer", flexShrink: 0 }}
                    >
                      複製
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.6 }}>
            <div style={{ fontWeight: 700, color: "var(--text)", marginBottom: 4 }}>支援的 10 項 EvonChat 功能</div>
            <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 3 }}>
              {TOOL_SUMMARY.map(item => <li key={item}>{item}</li>)}
            </ul>
          </div>

          <div style={{ fontSize: 12, color: "#8e5151", background: "#fbf0f0", border: "1px solid #ebd3d3", borderRadius: 10, padding: "8px 10px", lineHeight: 1.5 }}>
            安全提醒：個人金鑰等同你本人的 EvonChat 操作權限，請勿分享給其他人；每次「重新產生」或點「撤銷連線」會立刻讓舊金鑰失效。
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
