import { useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import EnglishMode from "../components/english/EnglishMode";

// Explicitly synthetic preview. No Firestore, real users or camera permission.
const friends = [{ uid: "demo-teacher", nickname: "英文老師 · 示範", avatar: "E", statusText: "Everyday English" }];
const rooms = [{ id: "demo-class", category: "english", title: "Let's talk · 日常英文會話", hostNickname: "示範老師", hostAvatar: "E", isLive: true }];
const primary = { border: "none", borderRadius: 12, background: "#d86f9d", color: "#401a2c", padding: "10px 14px", fontWeight: 600, cursor: "pointer" };

export default function EnglishPreview() {
  const router = useRouter(), [peer, setPeer] = useState(null), [call, setCall] = useState(null), [live, setLive] = useState(null);
  const [text, setText] = useState(""), [messages, setMessages] = useState([{ id: 0, text: "Hi! What would you like to practise today?", mine: false }]);
  const [comments, setComments] = useState([]), [notice, setNotice] = useState("");
  const frame = router.query.frame === "1", desktop = router.query.desktop === "1";
  const send = () => { if (text.trim()) { setMessages(list => [...list, { id: list.length, text: text.trim(), mine: true }]); setText(""); } };
  if (!frame) return <><Head><title>EVONCHAT · 英語模式預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main style={{ minHeight: "100dvh", background: "#f2e8ed", color: "#33272e", padding: 16 }}>
      <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>英語模式 · 可操作預覽</h1>
      <p style={{ fontSize: 14, margin: "0 0 12px" }}>淡粉紅漸變 · 一對一視訊＋文字 · 電影院直播。此頁只使用示範資料。</p>
      <div style={{ display: "flex", gap: 12, marginBottom: 12 }}><button style={primary} onClick={() => router.replace("/english-preview")}>390px 手機</button><button style={primary} onClick={() => router.replace("/english-preview?desktop=1")}>桌面版</button></div>
      <iframe title={desktop ? "英語模式桌面預覽" : "390px 英語模式手機預覽"} src="/english-preview?frame=1" style={{ display: "block", width: desktop ? "100%" : 390, maxWidth: "100%", height: "calc(100dvh - 148px)", minHeight: 480, border: "1px solid #e6cbd8", borderRadius: 20, margin: "0 auto" }} />
    </main></>;
  const liveState = live ? { room: live, hosting: live.hostId === "demo-user", viewerCount: 1, comments,
    onStart: () => setNotice("預覽不會使用攝影機；真實版本會在此取得裝置權限。"),
    error: notice, onLeave: () => { setLive(null); setNotice(""); },
    onComment: value => { setComments(list => [...list, { id: list.length, userNickname: "你 · 示範", text: value }]); return true; } } : null;
  return <><Head><title>EVONCHAT · 英語模式</title></Head><EnglishMode preview user={{ uid: "demo-user" }} friends={friends}
    selectedPeerId={peer} onSelectPeer={setPeer} rooms={rooms} live={liveState}
    onJoinLive={room => { setLive(room); setComments([]); }}
    onCreateLive={title => { setLive({ ...rooms[0], title, hostId: "demo-user" }); setComments([]); }}
    onClose={() => router.replace("/english-preview")}
    onFindFriend={() => setNotice("正式版會開啟既有 Email 好友搜尋。")}
    onPractice={() => setNotice("正式版會開啟既有英文練習。")}
    callService={{ enabled: true, call, start: peerId => setCall({ peerId, status: "ringing" }), end: () => setCall(null), error: notice }}
    conversation={<div style={{ display: "flex", flex: 1, flexDirection: "column", minWidth: 0, minHeight: 0 }}>
      <div data-conversation="demo-private" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        {messages.map(message => <div key={message.id} style={{ alignSelf: message.mine ? "flex-end" : "flex-start", maxWidth: "88%", padding: "10px 14px", background: "#fff", border: "1px solid #ecdce3", borderRadius: 14, fontSize: 15, lineHeight: 1.6, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{message.text}</div>)}
      </div>
      <form onSubmit={event => { event.preventDefault(); send(); }} style={{ display: "flex", padding: 12, gap: 8 }}>
        <input aria-label="示範訊息" value={text} onChange={event => setText(event.target.value)} placeholder="Write a message…" style={{ minWidth: 0, flex: 1, border: "1px solid #ecdce3", borderRadius: 14, padding: "10px 12px", fontSize: 16, background: "#fff" }} />
        <button disabled={!text.trim()} style={primary}>傳送</button>
      </form>
    </div>} /></>;
}
export function getServerSideProps() { return process.env.NODE_ENV === "development" ? { props: {} } : { notFound: true }; }
