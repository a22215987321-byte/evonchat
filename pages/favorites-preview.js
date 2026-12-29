import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import AiChatRoom from "../components/AiChatRoom";
import ProjectFilesPanel from "../components/ProjectFilesPanel";
import FavoritesNavItem from "../components/nav/FavoritesNavItem";
import FormattingNavItem from "../components/nav/FormattingNavItem";
import FormattingLibrary from "../components/FormattingLibrary";
import NavItem from "../components/nav/NavItem";
import ChatMoreMenu from "../components/ChatMoreMenu";
import ChatMobileTabBar from "../components/ChatMobileTabBar";
import { aiAnswerId, aiAnswerContent } from "../lib/aiAnswerLibrary";
import { Timestamp } from "firebase/firestore";

const STORAGE = "evon-favorites-preview-v1";
const OWNER = { uid: "local-favorites-preview" };
function createRepository() {
  const listeners = new Set();
  const now = Math.floor(Date.now() / 1000);
  let rows = [
    { id: "legacy", name: "AI 收藏－日常英文.md", source: "ai-answer", content: "## A little English, every day\n\n**A night person** feels more active in the evening.\n\n> I like reading after dinner.\n\n夜貓子：晚上比較有精神的人。", folder: "", size: 210, createdAt: { seconds: 100 } },
    { id: "trip", name: "AI 收藏－旅行常用句.md", source: "ai-answer", library: "favorites", content: "## At the station\n\nCould I have a ticket to Central, please?\n\n請給我一張往中環的車票。", folder: "", size: 140, createdAt: { seconds: 110 } },
    { id: "ordinary", name: "我的專案筆記.md", content: "This is an ordinary project document.", folder: "", size: 40, createdAt: { seconds: 50 } },
    { id: "formatting-example", library: "formatting", format: "text", name: "英文練習.txt", content: "A little practice, every day.\n每天練習一句英文。", size: 70, folder: "", createdAt: { seconds: 120 } },
    { id: "english-folder", kind: "folder", library: "favorites", name: "英文練習", size: 0, createdAt: { seconds: 115 } },
    { id: "weekend", name: "AI 收藏－週末生活提案.md", source: "ai-answer", library: "favorites", content: "## A quiet weekend\n\nTake a walk, visit a bookshop, and enjoy a slow breakfast.\n\n留一點時間給自己。", folder: "", size: 150, createdAt: { seconds: 112 } },
    { id: "example", name: "AI 收藏－日常對話例句.md", source: "ai-answer", library: "favorites", content: "## Take your time\n\nThere is no need to rush.\n\n慢慢來，不用急。", folder: "英文練習", size: 100, createdAt: { seconds: 108 } },
  ].map(row => ({ ...row, createdAt: { seconds: now - (120 - row.createdAt.seconds) * 60 }, uid: OWNER.uid, projectId: "default" }));
  try { const saved = JSON.parse(localStorage.getItem(STORAGE)); if (Array.isArray(saved)) rows = saved; } catch {}
  const snapshot = () => rows.map(row => ({ ...row, createdAt: new Timestamp(row.createdAt?.seconds || 0, 0), updatedAt: new Timestamp(row.updatedAt?.seconds || row.createdAt?.seconds || 0, 0) }));
  const publish = () => { localStorage.setItem(STORAGE, JSON.stringify(rows)); listeners.forEach(listener => listener(snapshot())); };
  const repository = {
    subscribe: (_, callback) => { listeners.add(callback); callback(snapshot()); return () => listeners.delete(callback); },
    create: async data => { const id = data.id || crypto.randomUUID(); rows.push({ ...data, id, createdAt: { seconds: Date.now() / 1000 }, updatedAt: { seconds: Date.now() / 1000 } }); publish(); return { id }; },
    update: async (id, patch) => { rows = rows.map(row => row.id === id ? { ...row, ...patch, updatedAt: { seconds: Date.now() / 1000 } } : row); publish(); },
    remove: async id => { rows = rows.filter(row => row.id !== id); publish(); },
    saveAnswer: async ({ question, answer }) => {
      const id = await aiAnswerId(OWNER.uid, question, answer);
      if (rows.some(row => row.id === id)) return { alreadySaved: true };
      const content = aiAnswerContent(question, answer);
      await repository.create({ id, uid: OWNER.uid, projectId: "default", library: "favorites", source: "ai-answer", name: `AI 收藏－${question}.md`, content, size: new Blob([content]).size, folder: "" });
      return { alreadySaved: false };
    },
  };
  return repository;
}

export default function FavoritesPreview() {
  const shell = useRef(null);
  const [repository] = useState(createRepository);
  const [ready, setReady] = useState(false);
  const [library, setLibrary] = useState(null);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    const previous = window.fetch;
    const synthetic = async (input, options = {}) => {
      const url = new URL(typeof input === "string" ? input : input.url, location.origin);
      if (url.origin === location.origin && url.pathname === "/api/ai/chat") return new Response(JSON.stringify(options.method === "GET" ? { freellmapiEnabled: false }
        : { reply: "## Small steps, every day\n\n**Practice makes progress.**\n\nTry one sentence a day, and save the answers you want to read again.\n\n每天練習一句英文，把想重溫的回答加入收藏。\n\nThe police **combed through** the evidence.（警方仔細搜查了證據。）\n\nTake your time. One sentence is a good start!" }), { status: 200 });
      if (url.pathname.startsWith("/api/")) return new Response("{}", { status: 503 });
      return previous(input, options);
    };
    window.fetch = synthetic; setReady(true);
    return () => { if (window.fetch === synthetic) window.fetch = previous; };
  }, []);
  const open = value => { setLibrary(value); setDrawer(false); };
  return <>
    <Head><title>EVONCHAT 收藏預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <style>{`
      html, body, #__next { margin: 0; height: 100%; overflow: hidden; }
      .theme-toggle-floating { display: none; }
      .favorites-preview-banner { height: 32px; display: flex; align-items: center; justify-content: center; background: #fff; color: #696574; font: 11px system-ui; }
      .favorites-preview-layout { display: flex; height: calc(100dvh - 32px); padding: 16px; gap: 16px; box-sizing: border-box; }
      .favorites-preview-nav { width: 236px; padding: 14px; flex-shrink: 0; border: 1px solid var(--border); border-radius: 20px; background: var(--panel); }
      .favorites-preview-nav h2 { margin: 4px 8px 24px; font: 700 18px system-ui; }
      .favorites-preview-main { --ai-nav-height: 0px; flex: 1; min-width: 0; position: relative; display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 20px; overflow: hidden; background: var(--panel); }
      .favorites-preview-mobile { display: none; }
      .favorites-preview-drawer { position: fixed; inset: 32px 20% 0 0; z-index: 100; display: flex; box-shadow: 8px 0 40px #0003; }
      @media (max-width: 767px) {
        .favorites-preview-layout { padding: 0; gap: 0; }
        .favorites-preview-nav { display: none; }
        .favorites-preview-main { --ai-nav-height: 68px; border: 0; border-radius: 0; }
        .favorites-preview-mobile { display: inline-flex; position: absolute; left: 8px; top: 4px; border: 0; background: transparent; color: #61548f; font-size: 12px; }
      }
    `}</style>
    <div className="favorites-preview-banner">本機合成預覽・沒有正式資料 <button className="favorites-preview-mobile" aria-label="開啟功能頁" onClick={() => setDrawer(value => !value)}>☰ 功能</button></div>
    <div className="favorites-preview-layout">
      <aside className="favorites-preview-nav" aria-label="左側功能頁">
        <h2>EVONCHAT</h2>
        <NavItem icon="🤖" iconBg="linear-gradient(135deg,#4f46e5,#7c3aed)" label="AI 助手" active={!library} />
        <FavoritesNavItem active={library === "favorites"} onClick={() => open("favorites")} />
        <FormattingNavItem active={library === "formatting"} onClick={() => open("formatting")} />
        <NavItem icon="📁" iconBg="linear-gradient(135deg,#475569,#1e293b)" label="專案檔案" onClick={() => open("projects")} />
      </aside>
      <main ref={shell} className="cr-shell favorites-preview-main">
        {ready && <AiChatRoom user={null} db={null} onSaveAnswer={repository.saveAnswer} />}
        {ready && <ChatMobileTabBar activeTab="ai" overlayRootRef={shell} />}
      </main>
    </div>
    {drawer && <aside className="favorites-preview-drawer"><ChatMoreMenu state={{}} setters={{ setShowFavorites: () => open("favorites"), setShowProjectFiles: () => open("projects"), setShowFormatting: () => open("formatting") }} onOpen={setter => setter?.(true)} /></aside>}
    {ready && (library === "formatting" ? <FormattingLibrary user={OWNER} repository={repository} onClose={() => setLibrary(null)} />
      : library && <ProjectFilesPanel key={library} user={OWNER} library={library} repository={repository} onClose={() => setLibrary(null)} />)}
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };
}
