import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDoc, collection, doc, limitToLast, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { toast } from "../lib/toast";
import MuseConnectorModal from "./MuseConnectorModal";

function formatShortTime(ts) {
  if (!ts) return "";
  try {
    const d = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
  } catch {
    return "";
  }
}

export default function MuseSpaceChat({ uid, myProfile, isMobile }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [apiConnected, setApiConnected] = useState(() => Number(myProfile?.mcpTokenVersion || 0) > 0);
  const [apiModalOpen, setApiModalOpen] = useState(false);

  const iframeRef = useRef(null);
  const museEndRef = useRef(null);
  const userEndRef = useRef(null);
  const connectBtnRef = useRef(null);
  const lastActivityMsgIdRef = useRef(null);

  useEffect(() => {
    if (!uid) {
      setApiConnected(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        const ver = snap.exists() ? Number(snap.data()?.mcpTokenVersion || 0) : 0;
        setApiConnected(ver > 0);
      },
      (err) => {
        console.error("[MuseSpaceChat] user api status error", err);
      },
    );
    return () => unsub();
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(db, "private_chats", `${uid}_muse`, "messages"),
      orderBy("createdAt"),
      limitToLast(80),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(m => !m.recalled);
        setMessages(list);
      },
      (err) => {
        console.error("[MuseSpaceChat] snapshot error", err);
      },
    );
    return () => unsub();
  }, [uid]);

  const museMessages = useMemo(
    () => messages.filter(m => m.channel === "muse" || m.sender === "muse"),
    [messages],
  );

  const userMessages = useMemo(
    () => messages.filter(m => m.channel !== "muse" && m.sender !== "muse"),
    [messages],
  );

  useEffect(() => {
    museEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    const latest = museMessages[museMessages.length - 1];
    if (
      latest?.id &&
      latest.id !== lastActivityMsgIdRef.current &&
      ["working", "walking", "resting"].includes(latest.activity)
    ) {
      lastActivityMsgIdRef.current = latest.id;
      try {
        iframeRef.current?.contentWindow?.setActivity?.(latest.activity);
      } catch {}
    }
  }, [museMessages]);

  useEffect(() => {
    userEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [userMessages]);

  const sendUserMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || sending || !uid) return;
    setSending(true);
    setInput("");
    try {
      await addDoc(collection(db, "private_chats", `${uid}_muse`, "messages"), {
        channel: "user",
        senderId: uid,
        sender: myProfile?.nickname || "用戶",
        avatar: myProfile?.avatar || "😊",
        senderAvatarImage: myProfile?.avatarImage || "",
        text,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("[MuseSpaceChat] send failed", err);
      setInput(text);
      toast("傳送失敗，請重試");
    } finally {
      setSending(false);
    }
  }, [input, sending, uid, myProfile]);

  const thinBorder = "1px solid color-mix(in srgb, var(--text) 24%, transparent)";
  const paneBorder = "1px solid #d1d5db";
  const headerDivider = "1px solid #e5e7eb";
  const gradientTextBase = {
    display: "inline-block",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    WebkitTextFillColor: "transparent",
  };

  return (
    <div
      data-muse-space-chat
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: isMobile
          ? "8px 10px calc(10px + env(safe-area-inset-bottom))"
          : "12px 18px 16px",
        boxSizing: "border-box",
        overflow: "hidden",
        background: "var(--bg)",
        color: "var(--text)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 820,
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: 8,
          boxSizing: "border-box",
        }}
      >
        {/* Muse 空間方塊（頂部唯一視覺，無頂部欄、無返回鍵） */}
        <div
          className="cr-muse-space-box"
          data-disable-drawer-swipe="true"
          style={{
            width: "100%",
            height: isMobile ? "clamp(240px, 42vh, 330px)" : "clamp(300px, 46vh, 410px)",
            flexShrink: 0,
            background: "#ffffff",
            borderRadius: 14,
            border: thinBorder,
            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.08)",
            overflow: "hidden",
            boxSizing: "border-box",
          }}
        >
          <iframe
            ref={iframeRef}
            src="/fluffy-room.html?v=2"
            title="Muse 空間方塊"
            allow="autoplay"
            style={{
              width: "100%",
              height: "100%",
              border: "none",
              display: "block",
              background: "#ffffff",
            }}
          />
        </div>

        {/* 下方兩個幼線方塊：左右合併總寬度與上方 Muse 空間方塊完全一致 */}
        <div
          data-muse-dual-panes
          style={{
            width: "100%",
            flex: 1,
            minHeight: 0,
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gap: 4,
            boxSizing: "border-box",
          }}
        >
          {/* 左側：muse（直角、淺灰邊框、白底深藍漸變淺藍標題；未接入 API 時模糊並置中顯示 + 按鈕） */}
          <section
            aria-label="muse 對話框"
            data-muse-pane="api"
            data-muse-api-connected={apiConnected ? "true" : "false"}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
              minHeight: 0,
              overflow: "hidden",
              borderRadius: 0,
              border: paneBorder,
              background: "var(--panel)",
              boxSizing: "border-box",
            }}
          >
            <div
              data-muse-pane-inner
              aria-hidden={!apiConnected}
              style={{
                flex: 1,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
                filter: apiConnected ? "none" : "blur(4px)",
                transition: "filter 0.2s ease",
                pointerEvents: apiConnected ? "auto" : "none",
                userSelect: apiConnected ? "auto" : "none",
              }}
            >
              <div
                data-muse-pane-header="muse"
                style={{
                  background: "#ffffff",
                  padding: "6px 10px",
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  borderBottom: headerDivider,
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                <span
                  style={{
                    ...gradientTextBase,
                    backgroundImage: "linear-gradient(90deg, #1d4ed8 0%, #3b82f6 52%, #7dd3fc 100%)",
                  }}
                >
                  muse
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  padding: "8px 7px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  WebkitOverflowScrolling: "touch",
                }}
              >
                {museMessages.length === 0 ? (
                  <div
                    style={{
                      margin: "auto",
                      textAlign: "center",
                      fontSize: 11.5,
                      color: "var(--text-dim)",
                      padding: "12px 6px",
                      lineHeight: 1.5,
                    }}
                  >
                    等待 muse API 訊息
                  </div>
                ) : (
                  museMessages.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        background: "color-mix(in srgb, #061b6e 12%, var(--panel-alt))",
                        border: "1px solid color-mix(in srgb, #061b6e 28%, transparent)",
                        borderRadius: 8,
                        padding: "6px 8px",
                        fontSize: 13,
                        lineHeight: 1.45,
                        color: "var(--text)",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      <div>{m.text}</div>
                      {formatShortTime(m.createdAt) && (
                        <div style={{ fontSize: 10, color: "var(--text-dim)", marginTop: 3, textAlign: "right" }}>
                          {formatShortTime(m.createdAt)}
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={museEndRef} />
              </div>
            </div>

            {!apiConnected && (
              <div
                data-muse-api-overlay
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(255, 255, 255, 0.36)",
                  backdropFilter: "blur(3px)",
                  WebkitBackdropFilter: "blur(3px)",
                }}
              >
                <button
                  ref={connectBtnRef}
                  type="button"
                  data-muse-api-connect-btn
                  aria-label="接入 Muse API"
                  title="接入 Muse API"
                  onClick={() => setApiModalOpen(true)}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    border: paneBorder,
                    background: "rgba(255, 255, 255, 0.94)",
                    boxShadow: "0 6px 18px rgba(15, 23, 42, 0.14)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                    color: "#2563eb",
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>
              </div>
            )}
          </section>

          {/* 右側：用戶使用（直角、淺灰邊框、白底深綠漸變淺藍標題） */}
          <section
            aria-label="用戶對話框"
            data-muse-pane="user"
            style={{
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
              minHeight: 0,
              overflow: "hidden",
              borderRadius: 0,
              border: paneBorder,
              background: "var(--panel)",
              boxSizing: "border-box",
            }}
          >
            <div
              data-muse-pane-header="user"
              style={{
                background: "#ffffff",
                padding: "6px 10px",
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.04em",
                borderBottom: headerDivider,
                flexShrink: 0,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              <span
                style={{
                  ...gradientTextBase,
                  backgroundImage: "linear-gradient(90deg, #15803d 0%, #10b981 50%, #7dd3fc 100%)",
                }}
              >
                用戶
              </span>
            </div>
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                padding: "8px 7px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                WebkitOverflowScrolling: "touch",
              }}
            >
              {userMessages.length === 0 ? (
                <div
                  style={{
                    margin: "auto",
                    textAlign: "center",
                    fontSize: 11.5,
                    color: "var(--text-dim)",
                    padding: "12px 6px",
                    lineHeight: 1.5,
                  }}
                >
                  輸入訊息開始對話
                </div>
              ) : (
                userMessages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      background: "var(--panel-alt)",
                      border: thinBorder,
                      borderRadius: 8,
                      padding: "6px 8px",
                      fontSize: 13,
                      lineHeight: 1.45,
                      color: "var(--text)",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    <div>{m.text}</div>
                    {formatShortTime(m.createdAt) && (
                      <div style={{ fontSize: 10, color: "var(--text-dim)", marginTop: 3, textAlign: "right" }}>
                        {formatShortTime(m.createdAt)}
                      </div>
                    )}
                  </div>
                ))
              )}
              <div ref={userEndRef} />
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: 5,
                borderTop: headerDivider,
                background: "var(--panel-alt)",
                flexShrink: 0,
              }}
            >
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent?.isComposing) sendUserMessage(); }}
                placeholder="輸入..."
                aria-label="輸入用戶訊息"
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: 32,
                  boxSizing: "border-box",
                  padding: "4px 7px",
                  fontSize: 16,
                  borderRadius: 0,
                  border: paneBorder,
                  background: "var(--panel)",
                  color: "var(--text)",
                  outline: "none",
                }}
              />
              <button
                type="button"
                onClick={sendUserMessage}
                disabled={sending || !input.trim()}
                style={{
                  height: 32,
                  padding: "0 9px",
                  borderRadius: 0,
                  border: "none",
                  background: "#164e54",
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: sending || !input.trim() ? "default" : "pointer",
                  opacity: sending || !input.trim() ? 0.5 : 1,
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                }}
              >
                傳送
              </button>
            </div>
          </section>
        </div>
      </div>

      <MuseConnectorModal
        open={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        returnFocusRef={connectBtnRef}
      />
    </div>
  );
}
