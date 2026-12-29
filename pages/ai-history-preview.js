import { useRef, useState } from "react";
import Head from "next/head";
import AiConversationHistory from "../components/AiConversationHistory";

export default function HistoryPreview() {
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(true);
  const [conversations, setConversations] = useState([
    { id: "preview", title: "日常英文練習", updatedAt: "2026-10-29T12:00:00Z", messages: [{ role: "assistant", content: "Practice a little every day. 每天練習一句英文，慢慢累積。" }] },
  ]);
  return <>
    <Head><title>AI 對話記錄預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main style={{ width: "min(628px, 100%)", height: "100dvh", margin: "0 auto", display: "flex", flexDirection: "column", background: "var(--panel)", color: "var(--text)", borderInline: "1px solid var(--border)", boxSizing: "border-box" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 64, padding: "0 20px", borderBottom: "1px solid var(--border)" }}><strong>1.0 EVON AI</strong><button ref={triggerRef} onClick={() => setOpen(true)} aria-label="開啟對話記錄" style={{ minHeight: 44, border: 0, background: "transparent", color: "var(--text)" }}>↶</button></header>
      <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
        {open && <AiConversationHistory id="history-preview" conversations={conversations} activeConvId="preview" loading={false} busy={false} deleting={false} triggerRef={triggerRef}
          onOpen={() => setOpen(false)} onClose={() => setOpen(false)} onDelete={async ids => setConversations(rows => rows.filter(row => !ids.includes(row.id)))} />}
      </div>
    </main>
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };
}
