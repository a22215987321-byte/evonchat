import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import AiChatRoom from "../components/AiChatRoom";
import ChatMobileTabBar from "../components/ChatMobileTabBar";
import { aiAnswerContent, aiAnswerId } from "../lib/aiAnswerLibrary";

// Anonymous local fixture. No account, Firestore or paid AI calls are used.
export default function AiAnswerPreview() {
  const shell = useRef(null);
  const [ready, setReady] = useState(false);
  const [records, setRecords] = useState([]);
  const [library, setLibrary] = useState(false);
  useEffect(() => {
    try { setRecords(JSON.parse(localStorage.getItem("evon-ai-answer-preview") || "[]")); } catch {}
    const original = window.fetch;
    let replyNumber = 0;
    const fixture = async (input, options = {}) => {
      const url = new URL(typeof input === "string" ? input : input.url, location.origin);
      if (url.origin === location.origin && url.pathname === "/api/ai/chat") {
        if (options.method === "GET") return new Response('{"freellmapiEnabled":false}', { status: 200 });
        await new Promise(resolve => setTimeout(resolve, 450));
        replyNumber += 1;
        const question = JSON.parse(options.body).messages.at(-1).content;
        return new Response(JSON.stringify({ reply: `## A little English, every day\n\n**A night person** is someone who feels more active in the evening.\n\n> I’m a night person, so I like reading after dinner.\n\n「夜貓子」是指晚上比較有精神的人。\n\n- **night**：夜晚\n- **person**：人\n\nTry making a sentence about your own routine.\n\n本機合成回覆 ${replyNumber} · ${question}` }), { status: 200 });
      }
      if (url.pathname.startsWith("/api/")) return new Response("{}", { status: 503 });
      return original(input, options);
    };
    window.fetch = fixture; setReady(true);
    return () => { if (window.fetch === fixture) window.fetch = original; };
  }, []);
  const save = async ({ question, answer, plainText }) => {
    await new Promise(resolve => setTimeout(resolve, 250));
    const id = await aiAnswerId("local-preview", question, answer);
    const existing = JSON.parse(localStorage.getItem("evon-ai-answer-preview") || "[]");
    if (existing.some(record => record.id === id)) return { id, alreadySaved: true };
    const next = [...existing, { id, question, note: plainText, file: aiAnswerContent(question, answer) }];
    localStorage.setItem("evon-ai-answer-preview", JSON.stringify(next)); setRecords(next);
    return { id, alreadySaved: false };
  };
  return <>
    <Head><title>EVONCHAT 回答功能預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <style>{`
      html, body, #__next { margin: 0; height: 100%; overflow: hidden; }
      .theme-toggle-floating { display: none; }
      .answer-preview-note { display: flex; justify-content: center; align-items: center; gap: 8px; height: 36px; font: 11px system-ui; color: #62616e; background: #fff; }
      .answer-preview-note button { border: 0; background: transparent; color: #6357bc; font: inherit; text-decoration: underline; padding: 6px; }
      .answer-preview-shell { --ai-nav-height: 68px; position: relative; display: flex; flex-direction: column; height: calc(100dvh - 36px); max-width: 900px; margin: auto; overflow: hidden; background: var(--panel); }
      .answer-preview-library { position: fixed; inset: 12% max(16px, calc((100vw - 700px) / 2)); z-index: 2000; padding: 22px; border: 1px solid #ddd9eb; background: #fff; color: #282630; border-radius: 20px; overflow: auto; box-shadow: 0 18px 90px #2225; }
      .answer-preview-library h2 { font-size: 18px; }
      .answer-preview-library pre { white-space: pre-wrap; overflow-wrap: anywhere; border-bottom: 1px solid #ddd; padding-bottom: 20px; font: 14px/1.65 system-ui; }
      @media (min-width: 768px) { .answer-preview-shell { --ai-nav-height: 0px; } }
    `}</style>
    <div className="answer-preview-note">本機合成預覽・未連接正式資料 <button onClick={() => setLibrary(true)}>本機收藏（{records.length}）</button></div>
    <div ref={shell} className="cr-shell answer-preview-shell">
      {ready && <AiChatRoom user={null} db={null} onSaveAnswer={save} />}
      {ready && <ChatMobileTabBar glass activeTab="ai" overlayRootRef={shell} />}
    </div>
    {library && <section className="answer-preview-library" role="dialog" aria-label="本機收藏預覽" aria-modal="true">
      <button onClick={() => setLibrary(false)}>關閉預覽</button>
      <h2>自己（筆記）・合成資料</h2>
      {records.map(record => <pre key={record.id} data-preview-note>{record.note}</pre>)}
      <h2>專案檔案・合成資料</h2>
      {records.map(record => <pre key={record.id} data-preview-file>{record.file}</pre>)}
    </section>}
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };
}
