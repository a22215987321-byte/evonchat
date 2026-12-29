import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronRight, MessageCircle, Mic, MicOff, Plus, Radio, Video, VideoOff, X, PhoneOff } from "lucide-react";
import useEnglishCall from "../../lib/useEnglishCall";
import styles from "./EnglishMode.module.css";

function Avatar({ person }) {
  // eslint-disable-next-line @next/next/no-img-element
  return person?.avatarImage ? <img className={styles.avatar} src={person.avatarImage} alt="" /> : <span className={styles.avatar} aria-hidden="true">{person?.avatar || "E"}</span>;
}

export function LessonVideo({ stream, muted = false, label, className }) {
  const ref = useRef(null), [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let current = true;
    element.srcObject = stream || null; setBlocked(false);
    if (stream) element.play()?.catch(() => { if (current) setBlocked(true); });
    return () => { current = false; element.srcObject = null; };
  }, [stream]);
  return <><video ref={ref} className={className} autoPlay muted={muted} playsInline aria-label={label} />
    {blocked && <button className={styles.secondary} style={{ zIndex: 2 }} onClick={() => ref.current.play().then(() => setBlocked(false)).catch(() => {})}>點擊播放課堂</button>}</>;
}

function MediaControls({ stream, onEnd }) {
  const [mic, setMic] = useState(true), [camera, setCamera] = useState(true);
  useEffect(() => { setMic(true); setCamera(true); }, [stream]);
  const toggle = type => {
    const enabled = type === "audio" ? !mic : !camera;
    stream?.getTracks().filter(track => track.kind === type).forEach(track => { track.enabled = enabled; });
    type === "audio" ? setMic(enabled) : setCamera(enabled);
  };
  return <div className={styles.controls}>
    <button className={styles.icon} disabled={!stream} aria-label={mic ? "關閉麥克風" : "開啟麥克風"} aria-pressed={!mic} onClick={() => toggle("audio")}>{mic ? <Mic size={18} /> : <MicOff size={18} />}</button>
    <button className={styles.icon} disabled={!stream} aria-label={camera ? "關閉攝影機" : "開啟攝影機"} aria-pressed={!camera} onClick={() => toggle("video")}>{camera ? <Video size={18} /> : <VideoOff size={18} />}</button>
    <button className={`${styles.icon} ${styles.end}`} aria-label="結束通話" onClick={onEnd}><PhoneOff size={18} /></button>
  </div>;
}

function VideoPanel({ calls, peerId, preview }) {
  const status = { preparing: "準備攝影機與麥克風…", ringing: "等待對方接聽…", connecting: "正在連線…", connected: "視訊通話中" }[calls.call?.status];
  return <aside className={styles.videoPanel} aria-label="一對一視訊">
    <div className={styles.stage}>
      {calls.remoteStream ? <LessonVideo stream={calls.remoteStream} label="對方的視訊" /> : <div className={styles.videoPlaceholder}><Video size={24} /><br />{status || "面對面，一起練英文"}{preview && <><br /><small>預覽示意 · 不會撥打真實通話</small></>}</div>}
      {calls.localStream && <div className={styles.selfVideo}><LessonVideo stream={calls.localStream} muted label="你的視訊" /></div>}
    </div>
    {calls.call ? <MediaControls stream={calls.localStream} onEnd={calls.end} /> : <button className={styles.primary} disabled={!calls.enabled} onClick={() => calls.start(peerId)}><Video size={18} />開始視訊</button>}
    {!calls.enabled && <p className={styles.note}>私人視訊待管理員套用通話權限規則後啟用。現在仍可使用文字對話。</p>}
    {calls.error && <p className={styles.error} role="alert">{calls.error}</p>}
  </aside>;
}

function EnglishLiveRoom({ live }) {
  const [text, setText] = useState("");
  const commentsRef = useRef(null);
  useEffect(() => { if (commentsRef.current) commentsRef.current.scrollTop = commentsRef.current.scrollHeight; }, [live.comments?.length]);
  const send = async event => {
    event.preventDefault(); if (!text.trim()) return;
    const sent = await live.onComment(text.trim()); if (sent !== false) setText("");
  };
  const stream = live.hosting ? live.localStream : live.remoteStream;
  return <section className={styles.liveRoom} aria-label="英語直播課堂">
    <div className={styles.sectionHead}>
      <div className={styles.identity}><span className={styles.name}>{live.room.title}</span><span className={styles.caption}>{live.room.hostNickname} · {live.viewerCount || 0} 人觀看 · 公開直播</span></div>
      <button className={styles.secondary} onClick={live.onLeave}>{live.hosting ? "結束直播" : "離開課堂"}</button>
    </div>
    <div className={styles.stage}>
      {stream ? <LessonVideo stream={stream} muted={live.hosting} label={live.hosting ? "你的直播畫面" : "老師的直播畫面"} /> : <div className={styles.videoPlaceholder}>{live.hosting ? "準備好就開始上課" : "等待老師開始直播…"}</div>}
    </div>
    {live.hosting && (stream ? <div className={styles.liveControls}><MediaControls stream={stream} onEnd={live.onLeave} /></div> : <div className={styles.liveControls}>
      <button className={styles.primary} disabled={live.busy} onClick={() => live.onStart("camera")}><Video size={17} />攝影機開課</button>
      <button className={styles.secondary} disabled={live.busy} onClick={() => live.onStart("screen")}><BookOpen size={17} />分享教材螢幕</button>
    </div>)}
    {live.error && <p className={styles.error} role="alert">{live.error}</p>}
    <div className={styles.comments} ref={commentsRef} aria-label="課堂留言">
      {!live.comments?.length && <span className={styles.caption}>向老師提問，或跟大家打個招呼。</span>}
      {live.comments?.map(comment => <p key={comment.id}><strong>{comment.userNickname}</strong>　{comment.text}</p>)}
    </div>
    <form className={styles.commentForm} onSubmit={send}>
      <input className={styles.field} value={text} maxLength={2000} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} placeholder="課堂留言…" aria-label="課堂留言內容" />
      <button className={styles.primary} disabled={!text.trim()}>傳送</button>
    </form>
  </section>;
}

export default function EnglishMode({ user, db, friends = [], selectedPeerId, onSelectPeer, conversation, onClose, onFindFriend,
  onPractice, rooms = [], live, onCreateLive, onJoinLive, preview = false, callService, privateCallsEnabled = false }) {
  const friendIds = friends.map(friend => friend.uid);
  // Private calls stay off until participant-only rules and real-device checks pass.
  const realCalls = useEnglishCall({ db, uid: user?.uid, friendIds, enabled: !preview && privateCallsEnabled });
  const calls = callService || realCalls;
  const [tab, setTab] = useState("private"), [dialog, setDialog] = useState(null), [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const dialogRef = useRef(null);
  const [teacherIds, setTeacherIds] = useState(() => {
    if (preview || typeof window === "undefined") return [];
    try { const ids = JSON.parse(localStorage.getItem(`evon-english-teachers:${user?.uid}`) || "[]"); return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : []; }
    catch { return []; }
  });
  useEffect(() => {
    if (!preview && user?.uid) { try { localStorage.setItem(`evon-english-teachers:${user.uid}`, JSON.stringify(teacherIds)); } catch {} }
  }, [teacherIds, user?.uid, preview]);
  useEffect(() => {
    if (!dialog) return;
    const previous = document.activeElement;
    (dialogRef.current?.querySelector("input") || dialogRef.current?.querySelector("button"))?.focus();
    const listener = event => {
      if (event.key === "Escape" && !busy) { event.preventDefault(); setDialog(null); }
      if (event.key !== "Tab") return;
      const focusable = [...(dialogRef.current?.querySelectorAll("button:not(:disabled), input:not(:disabled), a[href]") || [])];
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", listener);
    return () => { window.removeEventListener("keydown", listener); if (previous?.isConnected) previous.focus(); };
  }, [dialog, busy]);
  const peer = friends.find(friend => friend.uid === selectedPeerId);
  const teachers = friends.filter(friend => teacherIds.includes(friend.uid));
  const englishRooms = rooms.filter(room => room.category === "english" && room.isLive !== false);
  const close = () => { if (calls.call || live?.room) setDialog("leave"); else onClose(); };
  const perform = async action => {
    if (busy) return; setBusy(true); setError("");
    try { await action(); setDialog(null); }
    catch { setError("未能完成操作，請稍後重試。"); }
    finally { setBusy(false); }
  };
  const select = friendId => {
    if (calls.call && calls.call.peerId !== friendId) { setError("請先結束目前通話，再切換老師。"); return; }
    setError(""); onSelectPeer(friendId);
  };
  const accept = () => { const invitation = calls.incoming; onSelectPeer(invitation.callerId); void calls.accept(invitation); };

  return <section className={styles.root} data-english-mode aria-label="EVONCHAT 英語模式">
    <header className={styles.top}>
      <div className={styles.brand}>EVONCHAT<span className={styles.modeName}>English · 英語模式{preview ? " · 預覽" : ""}</span></div>
      <div className={styles.topActions}><button className={styles.icon} aria-label="返回 EVONCHAT" onClick={close}><X size={18} /></button></div>
    </header>
    {calls.incoming && <div className={styles.incoming} style={{ margin: "0 16px 12px" }} role="status"><span className={styles.identity}>{friends.find(friend => friend.uid === calls.incoming.callerId)?.nickname || "好友"} 邀請你視訊</span>
      <button className={styles.secondary} disabled={!!calls.call} onClick={calls.decline}>拒絕</button><button className={styles.primary} disabled={!!calls.call} onClick={accept}>接聽</button></div>}
    {live?.room ? <EnglishLiveRoom live={live} /> : peer ? <div className={styles.lesson}>
      <header className={styles.lessonHead}>
        <button className={styles.icon} aria-label="返回老師列表" onClick={() => onSelectPeer(null)}><ArrowLeft size={18} /></button>
        <Avatar person={peer} /><div className={styles.identity}><span className={styles.name}>{peer.nickname}</span><span className={styles.caption}>一對一 · 視訊與文字</span></div>
      </header>
      <div className={styles.lessonGrid}><VideoPanel calls={calls} peerId={selectedPeerId} preview={preview} /><div className={styles.conversation}>{conversation}</div></div>
    </div> : <main className={styles.body}>
      <div className={styles.intro}><p className={styles.eyebrow}>A LITTLE ENGLISH, EVERY DAY</p><h1 className={styles.title}>讓英文，成為日常。</h1><p className={styles.muted}>和老師聊一聊，或加入一堂直播課。</p></div>
      {calls.call && <div className={styles.incoming}><span className={styles.identity}>你有一通正在進行的視訊</span><button className={styles.secondary} onClick={() => select(calls.call.peerId)}>返回通話</button></div>}
      <nav className={styles.tabs} role="tablist" aria-label="英語學習方式">
        <button id="english-private-tab" className={styles.tab} role="tab" aria-selected={tab === "private"} aria-controls="english-panel" onClick={() => setTab("private")}><MessageCircle size={17} />一對一</button>
        <button id="english-live-tab" className={styles.tab} role="tab" aria-selected={tab === "live"} aria-controls="english-panel" onClick={() => setTab("live")}><Radio size={17} />直播課堂</button>
      </nav>
      <section id="english-panel" role="tabpanel" aria-labelledby={`english-${tab}-tab`}>
        {tab === "private" ? <>
          <div className={styles.sectionHead}><h2>我的老師</h2><button className={styles.secondary} onClick={() => setDialog("teachers")}><Plus size={16} />加入老師</button></div>
          {teachers.length ? <div className={styles.list}>{teachers.map(teacher => <div className={styles.row} key={teacher.uid}>
            <Avatar person={teacher} /><div className={styles.identity}><span className={styles.name}>{teacher.nickname}</span><span className={styles.caption}>{teacher.statusText || "一起練習英文"}</span></div>
            <div className={styles.rowActions}><button className={styles.secondary} onClick={() => select(teacher.uid)}>文字對話</button><button className={styles.primary} onClick={() => { select(teacher.uid); }}><Video size={16} />視訊</button></div>
          </div>)}</div> : <div className={styles.empty}><MessageCircle size={30} /><h3>從熟悉的人開始</h3><p>將已加入好友的英文老師加入清單，即可開啟一對一課堂。</p><button className={styles.primary} onClick={() => setDialog("teachers")}>選擇我的老師<ChevronRight size={16} /></button></div>}
          <p className={styles.note}>此清單由你自行選擇，並非平台認證教師。加入老師不會更改好友或帳號權限。</p>
        </> : <>
          <div className={styles.sectionHead}><h2>正在開課</h2><button className={styles.primary} onClick={() => { setTitle(""); setDialog("live"); }}><Plus size={16} />開直播課</button></div>
          {englishRooms.length ? <div className={styles.list}>{englishRooms.map(room => <div className={styles.row} key={room.id}>
            <Avatar person={{ avatar: room.hostAvatar, avatarImage: room.hostAvatarImage }} /><div className={styles.identity}><span className={styles.name}>{room.title}</span><span className={styles.caption}>{room.hostNickname} · 直播中</span></div>
            <button className={styles.secondary} disabled={busy} onClick={() => perform(() => onJoinLive(room))}>加入課堂<ChevronRight size={16} /></button>
          </div>)}</div> : <div className={styles.empty}><Radio size={30} /><h3>下一堂課，等你加入</h3><p>老師開課後會顯示在這裡。直播使用 EVONCHAT 現有電影院，所有用戶都能觀看。</p></div>}
          <p className={styles.note}>公開課堂 · 攝影機／麥克風或螢幕分享 · 不會自動錄製</p>
        </>}
      </section>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {calls.error && <p className={styles.error} role="alert">{calls.error}</p>}
      <nav className={styles.practice} aria-label="自主練習">{[["englishPron", "發音練習"], ["ieltsBand4", "IELTS 入門"], ["englishMcq", "閱讀練習"]].map(([key, label]) => <button className={styles.textButton} key={key} disabled={!!calls.call} onClick={() => onPractice(key)}>{label} ↗</button>)}</nav>
    </main>}
    {dialog && <div className={styles.overlay} onClick={event => { if (event.target === event.currentTarget && !busy) setDialog(null); }}>
      <section ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="english-dialog-title">
        <div className={styles.sectionHead}><h2 id="english-dialog-title">{dialog === "teachers" ? "選擇我的老師" : dialog === "live" ? "開一堂英語直播" : "離開英語模式？"}</h2><button className={styles.icon} disabled={busy} aria-label="關閉視窗" onClick={() => setDialog(null)}><X size={17} /></button></div>
        {dialog === "teachers" ? <>
          <p className={styles.note}>從你的好友選擇；再次點擊可移出老師清單。</p>
          <div className={styles.list}>{friends.map(friend => <button className={styles.row} key={friend.uid} aria-pressed={teacherIds.includes(friend.uid)} onClick={() => setTeacherIds(ids => ids.includes(friend.uid) ? ids.filter(id => id !== friend.uid) : [...ids, friend.uid])}>
            <Avatar person={friend} /><span className={styles.identity} style={{ textAlign: "left" }}><span className={styles.name}>{friend.nickname}</span></span>{teacherIds.includes(friend.uid) ? <Check size={18} /> : <Plus size={18} />}
          </button>)}</div>
          {!friends.length && <p className={styles.muted}>還沒有好友。先用老師的 Email 加入好友，再來開課。</p>}
          <button className={styles.textButton} onClick={() => { setDialog(null); onFindFriend(); }}>用 Email 加入好友 ↗</button>
        </> : dialog === "live" ? <form onSubmit={event => { event.preventDefault(); if (title.trim()) void perform(() => onCreateLive(title.trim())); }}>
          <label htmlFor="english-live-title">課堂名稱</label><input autoFocus id="english-live-title" className={styles.field} maxLength={80} value={title} onChange={event => setTitle(event.target.value)} placeholder="例如：Everyday English · 日常會話" />
          <p className={styles.note}>這是公開直播。建立後，再選擇攝影機或螢幕分享。</p><button className={styles.primary} style={{ width: "100%", marginTop: 16 }} disabled={!title.trim() || busy}>{busy ? "建立中…" : "建立課堂"}</button>
        </form> : <><p className={styles.muted}>目前的通話或直播會結束；文字訊息會保留。</p><button className={styles.primary} style={{ marginTop: 16 }} disabled={busy} onClick={() => perform(async () => { await calls.end(); if (live?.room) await live.onLeave(); onClose(); })}>結束並返回</button></>}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </section>
    </div>}
  </section>;
}
