import Head from "next/head";
import MarkdownMessage from "../../components/MarkdownMessage";
import { SHARED_SPANISH_FAVORITES } from "../../lib/sharedSpanishFavorites";

export default function SpanishFavorites() {
  return (
    <main className="page" lang="zh-Hant">
      <Head><title>西班牙語詞表 · EVONCHAT 收藏</title></Head>
      <div className="column">
        <header>
          <a href="/">EVONCHAT</a>
          <h1>西班牙語詞表</h1>
        </header>
        {SHARED_SPANISH_FAVORITES.map(file => (
          <section key={file.id} id={file.slug} aria-labelledby={`${file.slug}-title`}>
            <h2 id={`${file.slug}-title`}>{file.name.replace(/\.md$/, "")}</h2>
            <div className="pf-doc"><MarkdownMessage content={file.content} /></div>
          </section>
        ))}
      </div>
      <style jsx>{`
        .page { height: 100vh; height: 100dvh; overflow-y: auto; color: var(--text); background: var(--panel); }
        .column { max-width: 760px; margin: auto; padding: 24px clamp(16px, 4vw, 36px) 54px; }
        header a { color: var(--accent); font-weight: 700; text-decoration: none; }
        h1 { font-size: clamp(24px, 4vw, 34px); margin: 12px 0 26px; }
        section { margin-bottom: 36px; scroll-margin-top: 16px; }
        h2 { font-size: clamp(18px, 3vw, 22px); margin: 0 0 12px; }
        .pf-doc { max-width: 100%; overflow-x: auto; border-radius: 12px; border: 1px solid var(--border); }
        .pf-doc :global(table) { width: 100%; border-collapse: collapse; margin: 0; font-size: 16px; line-height: 1.55; }
        .pf-doc :global(th) { background: var(--panel-alt); text-align: left; }
        .pf-doc :global(td), .pf-doc :global(th) { padding: 8px clamp(6px, 1.4vw, 14px); border-bottom: 1px solid var(--border); vertical-align: top; overflow-wrap: anywhere; }
        .pf-doc :global(td:first-child), .pf-doc :global(th) { white-space: nowrap; }
        .pf-doc :global(tbody tr:last-child td) { border-bottom: 0; }
      `}</style>
    </main>
  );
}
