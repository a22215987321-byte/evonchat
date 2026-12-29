import { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import AiChatRoom from '../components/AiChatRoom';
import ChatMobileTabBar from '../components/ChatMobileTabBar';

// Development-only, anonymous preview of the real AI room and shared tab bar.
// Both API responses are synthetic; uid is absent, so no Firestore work runs.
export default function ChatInputPreview() {
  const shellRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState('ai');
  useEffect(() => {
    const original = window.fetch;
    const previewFetch = async (input, options = {}) => {
      const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
      if (url.origin === location.origin && url.pathname === '/api/ai/chat') {
        return new Response(JSON.stringify(options.method === 'GET'
          ? { freellmapiEnabled: false }
          : { reply: '這是本機合成回覆。\n\n點選輸入訊息時，底部功能列會收起；結束輸入後會恢復。\n\n草稿和送出行為維持原樣。' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.pathname.startsWith('/api/')) return new Response('{}', { status: 503 });
      return original(input, options);
    };
    window.fetch = previewFetch; setReady(true);
    return () => { if (window.fetch === previewFetch) window.fetch = original; };
  }, []);
  return <>
    <Head><title>EVONCHAT 手機輸入預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <style>{`
      html, body, #__next { margin: 0; height: 100%; overflow: hidden; }
      .input-preview-note { height: 32px; display: flex; align-items: center; justify-content: center; font: 12px system-ui; color: #59616b; background: #fff; }
      .input-preview-shell { --ai-nav-height: 68px; display: flex; flex-direction: column; position: relative; height: calc(100dvh - 32px); margin: 0 auto; max-width: 100%; overflow: hidden; background: var(--panel, #f6f5fa); }
      .input-preview-home { padding: 24px; flex: 1; min-height: 0; }
      @media (min-width: 768px) { .input-preview-shell { --ai-nav-height: 0px; max-width: 900px; } }
    `}</style>
    <div className="input-preview-note">本機合成預覽・沒有登入或傳送正式資料</div>
    <div ref={shellRef} className="cr-shell input-preview-shell">
      {view === 'ai' ? ready && <AiChatRoom user={null} db={null} /> : <div className="input-preview-home"><h2>首頁預覽</h2><input aria-label="搜尋好友" placeholder="搜尋好友…" /></div>}
      {ready && <ChatMobileTabBar glass={view === 'ai'} overlayRootRef={shellRef} activeTab={view}
        onSelectHome={() => setView('home')} onSelectAi={() => setView('ai')} onOpenProfile={() => setView('home')} />}
    </div>
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === 'production' ? { notFound: true } : { props: {} };
}
