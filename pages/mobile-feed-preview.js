import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { Home, Newspaper, Bot, Smile, X, Heart, MessageCircle, Send } from "lucide-react";
import { FeedToolbar, NewPostForm } from "../components/Feed";
import MobileHomeList from "../components/MobileHomeList";
import ChatMoreMenu from "../components/ChatMoreMenu";
import { AudioQueuePlayer } from "../components/AudioQueuePlayer";
import feedStyles from "../components/Feed.module.css";

// This development-only harness uses synthetic people and posts. It never
// mounts the Firestore readers and intercepts publishing before any API call.
const profile = { uid: "local-preview", nickname: "預覽用戶", avatar: "😊", avatarImage: "/evon-avatar.png", color: "#6b60ed" };
const people = Array.from({ length: 50 }, (_, i) => ({ ...profile, uid: `preview-friend-${i}`, nickname: `好友 ${i + 1}`, status: "online", statusText: i ? "今天也要開心" : "所以愛是會消失的嗎" }));
const posts = [
  { title: "今天的小記錄", text: "在忙碌的一天裡，留一點時間給自己。\n分享一首喜歡的歌，也分享今天的心情。" },
  { title: "週末計劃", text: "這個週末想去走走，你們有什麼好提議？" },
  { title: "新的開始", text: "每天進步一點點，慢慢成為喜歡的自己。" },
];
function quietTone() {
  const buffer = new ArrayBuffer(44 + 16000 * 2), view = new DataView(buffer);
  const write = (start, value) => [...value].forEach((letter, i) => view.setUint8(start + i, letter.charCodeAt(0)));
  write(0, "RIFF"); view.setUint32(4, buffer.byteLength - 8, true); write(8, "WAVE"); write(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, 32000, true);
  for (let i = 0; i < 16000; i++) view.setInt16(44 + i * 2, Math.sin(2 * Math.PI * 220 * i / 16000) * 300, true);
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export default function MobileFeedPreview() {
  const [page, setPage] = useState("feed"), [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(""), [sort, setSort] = useState("latest"), [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState([]), [notice, setNotice] = useState(""), [count, setCount] = useState(2);
  const triggerRef = useRef(null), longPressFiredRef = useRef(false), longPressTimerRef = useRef(null);
  useEffect(() => {
    const previous = document.documentElement.getAttribute("data-theme");
    document.documentElement.setAttribute("data-theme", "neon");
    setCount(Math.min(50, Math.max(0, Number(new URLSearchParams(window.location.search).get("friends") ?? 2))));
    const url = quietTone();
    setTracks([1, 2, 3].map(i => ({ ...profile, id: `preview-audio-${i}`, text: `預覽音樂 ${i}`, userNickname: "本機合成音訊", userAvatarImage: profile.avatarImage, audioUrl: url })));
    return () => {
      URL.revokeObjectURL(url);
      if (previous == null) document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", previous);
      clearTimeout(longPressTimerRef.current);
    };
  }, []);
  const noWrite = () => setNotice("本機預覽：不會修改帳號或正式資料");
  const switchPage = value => { setPage(value); setSearch(""); setDrawer(false); setNotice(""); };
  const openFeature = setter => { setter?.(true); setDrawer(false); };
  const setters = new Proxy({}, { get: (_, key) => key === "setShowAudio" ? () => switchPage("audio") : noWrite });
  const filtered = people.slice(0, count).filter(friend => friend.nickname.includes(search) || friend.statusText.includes(search));
  const shownPosts = posts.filter(post => `${post.title}${post.text}`.includes(search));

  return <>
    <Head><title>EVONCHAT · 手機版介面預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main className="mobile-ui-preview">
      <div className="preview-pane">
        {page === "home" ? <MobileHomeList pendingInCount={0} searchQuery={search} setSearchQuery={setSearch}
          myGroups={[]} myFriends={filtered} activeGroupId={null} activeFriendId={null} uid={profile.uid} privateUnread={{}}
          setShowFriendReqs={noWrite} setShowFriendSearch={noWrite} setShowCreateGroup={noWrite}
          setActiveGroupId={noWrite} setActiveFriendId={noWrite} setContextMenu={noWrite} setMobileHomeSubview={noWrite}
          resetAllViews={() => {}} longPressFiredRef={longPressFiredRef} longPressTimerRef={longPressTimerRef} onOpenSidebar={() => setDrawer(true)} />
          : page === "audio" ? <section style={{ overflowY: "auto", padding: 16 }}>
            <button className="preview-menu" aria-label="顯示左側功能頁" onClick={() => setDrawer(true)}>☰</button>
            <h2 style={{ fontSize: 20, margin: "12px 0" }}>音頻音樂</h2><AudioQueuePlayer tracks={tracks} />
          </section> : <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
            <div className={feedStyles.content}>
              <FeedToolbar searchQuery={search} onSearchChange={setSearch} sortMode={sort} onSortChange={setSort}
                onCompose={() => setOpen(true)} composeTriggerRef={triggerRef} onOpenSidebar={() => setDrawer(true)} />
              <div onClickCapture={event => {
                if (event.target.closest("button")?.textContent.trim() === "發佈") { event.preventDefault(); event.stopPropagation(); noWrite(); }
              }}>
                <NewPostForm myProfile={profile} dialogOpen={open} onClose={() => setOpen(false)} triggerRef={triggerRef} />
              </div>
              {(sort === "hot" ? [...shownPosts].reverse() : shownPosts).map((post, i) => <article key={post.title} className={feedStyles.postCard} style={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 16, padding: 16 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <img src={profile.avatarImage} alt="" width={40} height={40} style={{ borderRadius: "50%" }} />
                  <div><strong>預覽用戶</strong><div style={{ fontSize: 12, color: "var(--text-muted)" }}>剛剛</div></div>
                </div>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.7, overflowWrap: "anywhere" }}>{post.text}</p>
                {i === 0 && tracks[0] && <audio controls src={tracks[0].audioUrl} style={{ width: "100%", height: 34 }} aria-label="貼文音訊" />}
                <div style={{ display: "flex", gap: 16, color: "var(--text-muted)" }}><Heart size={20} /><MessageCircle size={20} /><Send size={20} /></div>
              </article>)}
            </div>
          </div>}
      </div>
      {notice && <output className="preview-notice">{notice}</output>}
      <nav className="preview-tabs" aria-label="底部導覽">
        {[['home', Home, '首頁'], ['feed', Newspaper, '動態消息'], ['ai', Bot, 'AI 助手'], ['me', Smile, '我']].map(([key, Icon, label]) =>
          <button key={key} onClick={() => ['home', 'feed'].includes(key) ? switchPage(key) : noWrite()} style={{ color: page === key ? "var(--accent)" : "var(--text-muted)" }}><Icon size={22} /><span>{label}</span></button>)}
      </nav>
      {drawer && <div className="preview-drawer-backdrop" onClick={() => setDrawer(false)}>
        <aside className="preview-drawer" aria-label="左側功能頁" onClick={event => event.stopPropagation()}>
          <div style={{ display: "flex", padding: 16, justifyContent: "space-between", alignItems: "center" }}><strong>功能頁</strong><button className="preview-menu" aria-label="關閉功能頁" onClick={() => setDrawer(false)}><X size={20} /></button></div>
          <ChatMoreMenu state={{ showAudio: page === "audio" }} setters={setters} onOpen={openFeature} />
        </aside>
      </div>}
    </main>
    <style jsx global>{`
      .mobile-ui-preview { height:100dvh; display:flex; flex-direction:column; background:var(--bg); color:var(--text); overflow:hidden; font-family:var(--font-body); }
      .preview-pane { display:flex; flex:1; min-height:0; min-width:0; flex-direction:column; }
      .preview-tabs { display:flex; flex-shrink:0; padding:10px 8px calc(10px + env(safe-area-inset-bottom)); border-top:1px solid var(--border); background:var(--panel); }
      .preview-tabs button { display:flex; flex:1; align-items:center; flex-direction:column; gap:5px; padding:6px 0; background:none; border:none; font:inherit; font-size:12px; cursor:pointer; }
      .preview-menu { width:44px; height:44px; display:flex; align-items:center; justify-content:center; flex-shrink:0; border:0; border-radius:12px; background:transparent; color:var(--text); cursor:pointer; }
      .preview-notice { padding:8px 12px; font-size:12px; background:var(--panel); }
      .preview-drawer-backdrop { position:fixed; inset:0; background:#0008; z-index:500; }
      .preview-drawer { height:100%; width:min(280px,85vw); display:flex; flex-direction:column; background:var(--panel); }
      .mobile-ui-preview .fb { width:100%; display:flex; align-items:center; gap:12px; min-height:64px; box-sizing:border-box; padding:8px 0; border-radius:14px; border:none; background:transparent; color:var(--text); cursor:pointer; text-align:left; }
      .mobile-ui-preview .cr-fb-name { font-weight:600; font-size:16px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .mobile-ui-preview .cr-fb-sub { font-size:13px; color:var(--text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .mobile-ui-preview .cr-nav-hdr { padding:0 16px; display:flex; justify-content:space-between; align-items:center; margin-top:8px; margin-bottom:6px; }
      .mobile-ui-preview .cr-nav-hdr-label { font-size:13px; font-weight:700; color:var(--text-muted); }
      .mobile-ui-preview .cr-nav-icon-btn { width:32px; height:32px; border-radius:16px; padding:0; background:var(--panel-alt); border:1px solid var(--border); display:flex; align-items:center; justify-content:center; color:var(--text-muted); }
    `}</style>
  </>;
}
export function getServerSideProps() {
  return process.env.NODE_ENV === "development" ? { props: {} } : { notFound: true };
}
