import { useEffect, useState } from "react";
import Head from "next/head";
import GuestChatRoom from "../components/GuestChatRoom";
import WorkspaceBlock from "../components/nav/WorkspaceBlock";
import { TabBar, useTabDragController } from "../components/nav/TabbedBlock";

const USER = { uid: "synthetic-member-preview", displayName: "預覽會員", isAnonymous: false };
const PROFILE = { nickname: "預覽會員" };
const KEY = "evon-member-guest-preview-v1";
const META = { guest: { icon: "✦", label: "訪客模式" }, other: { icon: "▤", label: "其他分頁" }, ai: { icon: "◉", label: "AI 助手" } };

function makeRepository() {
  let state = { chats: [{ id: "english", ownerId: USER.uid, title: "日常英文", updatedAt: 2 }, { id: "work", ownerId: USER.uid, title: "工作計劃", updatedAt: 1 }], messages: {
    english: Array.from({ length: 18 }, (_, index) => ({ id: "example-" + index, ownerId: USER.uid, text: index % 3 === 0 ? "Take your time. One small step every day.\n慢慢來，每天進步一點。" : "這是一段本機合成訊息，用來確認閱讀區、長文字與捲動不影響其他工作方塊。 ".repeat(index % 4 + 1) })),
    work: [{ id: "plan", ownerId: USER.uid, text: "Finish the notes, then take a short break." }],
  } };
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved?.chats && saved?.messages) state = saved; } catch {}
  const chats = new Set(), messages = new Set();
  const verify = uid => { if (uid !== USER.uid) throw new Error("Synthetic preview owner only"); };
  const publish = () => {
    localStorage.setItem(KEY, JSON.stringify(state));
    chats.forEach(callback => callback(state.chats.map(row => ({ ...row }))));
    messages.forEach(({ id, callback }) => callback((state.messages[id] || []).map(row => ({ ...row }))));
  };
  return {
    subscribeProfile(uid, callback) { verify(uid); callback(PROFILE); return () => {}; },
    subscribeChats(uid, callback) { verify(uid); chats.add(callback); callback(state.chats.map(row => ({ ...row }))); return () => chats.delete(callback); },
    subscribeMessages(uid, id, callback) { verify(uid); const entry = { id, callback }; messages.add(entry); callback((state.messages[id] || []).map(row => ({ ...row }))); return () => messages.delete(entry); },
    async createChat(uid, title) { verify(uid); const id = crypto.randomUUID(); state.chats.unshift({ id, ownerId: uid, title }); state.messages[id] = []; publish(); return { id }; },
    async renameChat(uid, id, title) { verify(uid); state.chats = state.chats.map(row => row.id === id ? { ...row, title } : row); publish(); },
    async removeChat(uid, id) { verify(uid); state.chats = state.chats.filter(row => row.id !== id); delete state.messages[id]; publish(); },
    async sendMessage(uid, chatId, text) { verify(uid); if (!state.messages[chatId]) throw new Error("Chat missing"); const id = crypto.randomUUID(); state.messages[chatId].push({ id, ownerId: uid, senderId: uid, senderType: "member", text }); publish(); return { id }; },
  };
}

export default function MemberGuestPreview() {
  const [repository, setRepository] = useState(null);
  const [layout, setLayout] = useState("split");
  const [active, setActive] = useState("guest"), [opened, setOpened] = useState(true);
  const [outsideCount, setOutsideCount] = useState(0);
  const controller = useTabDragController({ onMoveTab() {}, onReorderTab() {} });
  useEffect(() => { setRepository(makeRepository()); }, []);
  const close = () => { setOpened(false); setActive("other"); };
  const reopen = () => { setOpened(true); setActive("guest"); };
  return <>
    <Head><title>EVONCHAT 訪客模式本機預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <div className="mg-preview">
      <header className="mg-controls"><button onClick={reopen}>開啟訪客模式</button><select aria-label="預覽版面" value={layout} onChange={event => setLayout(event.target.value)}><option value="split">雙方塊</option><option value="quad">四方塊</option><option value="single">大方塊</option></select><button onClick={() => setOutsideCount(value => value + 1)} data-outside-control>外側按鈕 {outsideCount}</button></header>
      <div className="mg-shell">
        <aside className="mg-nav"><strong>EVONCHAT</strong><button onClick={reopen}>✦ 訪客模式</button><button onClick={() => setActive("other")}>◉ AI 助手</button><p>預覽會員</p></aside>
        <div className={`mg-workspace ${layout}`}>
          <WorkspaceBlock block="A" active={active} tabBar={<TabBar block="A" tabs={opened ? ["guest", "other"] : ["other"]} active={active} meta={META} controller={controller} onActivate={(_, key) => setActive(key)} onClose={(_, key) => { if (key === "guest") close(); }} />}>
            <div className="mg-surface">
              {opened && repository && <div className="mg-pane" style={{ display: active === "guest" ? "flex" : "none" }}><GuestChatRoom user={USER} memberProfile={PROFILE} embedded active={active === "guest"} repository={repository} onClose={close} /></div>}
              {active === "other" && <div className="mg-placeholder"><h2>其他分頁</h2><p>原有工作區仍然可以操作。</p><button onClick={reopen}>返回訪客模式</button></div>}
            </div>
          </WorkspaceBlock>
          {layout !== "single" && <div className="mg-extra"><WorkspaceBlock block="B" active="ai" tabBar={<TabBar block="B" tabs={["ai"]} active="ai" meta={META} controller={controller} onActivate={() => {}} onClose={() => {}} />}><div className="mg-placeholder"><h2>AI 助手</h2><p>這是合成的相鄰工作區，測試局部視窗和樣式隔離。</p><textarea aria-label="相鄰工作區草稿" placeholder="其他工作區保持可用" /></div></WorkspaceBlock></div>}
          {layout === "quad" && ["C", "D"].map(block => <div className="mg-extra" key={block}><WorkspaceBlock block={block} active="other" tabBar={<TabBar block={block} tabs={["other"]} active="other" meta={META} controller={controller} onActivate={() => {}} onClose={() => {}} />}><div className="mg-placeholder"><h2>工作方塊 {block}</h2></div></WorkspaceBlock></div>)}
        </div>
        <aside className="mg-members"><strong>公共大廳</strong><p>預覽好友</p><p>自己的筆記</p></aside>
      </div>
    </div>
    <style jsx global>{`
      .mg-preview { --bg:#f6f6fa; --panel:#fff; --panel-alt:#f8f8fb; --panel-hover:#eeeaf5; --border:#dedde6; --border-soft:#e7e6ee; --text:#292936; --text-muted:#737380; --text-faint:#92929f; --accent:#7965d7; --accent-active:#eee9ff; --font-body:Arial,'Microsoft JhengHei',sans-serif; --col-border:1px solid #d6d5df; --col-radius:18px; height:100dvh; width:100%; display:flex; flex-direction:column; min-height:0; overflow:hidden; background:#f2f1f7; color:var(--text); font-family:var(--font-body); }
      .mg-preview * { box-sizing:border-box; }
      .mg-controls { min-height:48px; display:flex; gap:8px; align-items:center; padding:6px 12px; flex-shrink:0; }
      .mg-controls button,.mg-controls select,.mg-nav button,.mg-placeholder button { min-height:36px; border:1px solid #dddce6; border-radius:9px; background:white; color:#464253; padding:6px 10px; font:inherit; font-size:13px; cursor:pointer; }
      .mg-shell { flex:1; min-height:0; min-width:0; display:flex; gap:12px; padding:0 12px 12px; }
      .mg-nav,.mg-members { width:184px; flex-shrink:0; border:var(--col-border); border-radius:18px; background:white; padding:18px 12px; }
      .mg-nav button { display:block; width:100%; margin-top:14px; text-align:left; }
      .mg-members { width:164px; }
      .mg-workspace { flex:1; min-width:0; min-height:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:minmax(0,1fr); gap:12px; }
      .mg-workspace.single { grid-template-columns:minmax(0,1fr); }
      .mg-workspace.quad { grid-template-rows:repeat(2,minmax(0,1fr)); }
      .mg-workspace > *, .mg-extra { display:flex; min-width:0; min-height:0; }
      .mg-surface,.mg-pane { display:flex; position:relative; flex:1; min-height:0; min-width:0; overflow:hidden; }
      .mg-placeholder { padding:20px; color:#4c4858; overflow:auto; }
      .mg-placeholder textarea { max-width:100%; width:100%; min-height:100px; padding:10px; border:1px solid #ddd; border-radius:9px; font:inherit; }
      .mg-placeholder h2 { font-size:19px; }.mg-placeholder p { font-size:14px; line-height:1.7; }
      .mg-preview .cr-blocktabs { display:flex; gap:7px; padding:8px; flex-shrink:0; min-height:52px; background:#fbfaff; overflow-x:auto; }
      .mg-preview .cr-blocktab { display:flex; gap:9px; align-items:center; min-width:0; max-width:180px; padding:9px 12px; border:1px solid #e5e1ee; border-radius:22px; color:#777180; background:white; font:inherit; font-size:12px; cursor:pointer; }
      .mg-preview .cr-blocktab.act { background:#ece6fc; color:#332a50; border-bottom:3px solid #8970df; }
      .mg-preview .cr-blocktab-label { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }.mg-preview .cr-blocktab-close { margin-left:auto; padding:0 3px; }
      .theme-toggle-floating { display:none; }
      @media(max-width:767px) { .mg-nav,.mg-members,.mg-extra { display:none; }.mg-shell { padding:0 4px 4px; gap:0; }.mg-workspace,.mg-workspace.quad { grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(0,1fr); }.mg-controls { padding:4px; gap:4px; min-height:42px; }.mg-controls button,.mg-controls select { font-size:11px; padding:5px; }.mg-preview .cr-blocktabs { min-height:48px; padding:6px; }.mg-preview .cr-blocktab { padding:7px 10px; } }
    `}</style>
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };
}
