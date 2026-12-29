import dynamic from 'next/dynamic';
import Head from 'next/head';

const MaleBaseStudio = dynamic(() => import('../components/board-game/MaleBaseStudio'), { ssr: false });

export default function MaleBasePreview() {
  return <>
    <Head><title>男主角 · 基礎模型</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main className="male-base-preview">
      <header>
        <div className="male-base-heading"><h1>男主角</h1><span>基礎模型</span></div>
        <dl><div><dt>身高</dt><dd>175<span>cm</span></dd></div><div><dt>體重</dt><dd>68<span>kg</span><small>（角色設定）</small></dd></div></dl>
      </header>
      <MaleBaseStudio />
    </main>
    <style jsx global>{`
      body:has(.male-base-preview) { margin:0; background:#fafbf9; color:#253b38; }
      body:has(.male-base-preview) .theme-toggle-floating { display:none; }
      .male-base-preview { width:100%; max-width:1120px; min-height:100dvh; margin:0 auto; padding:40px; box-sizing:border-box; font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
      .male-base-preview * { box-sizing:border-box; }
      .male-base-preview header { display:flex; align-items:center; justify-content:space-between; gap:24px; margin-bottom:24px; }
      .male-base-heading { display:flex; align-items:baseline; gap:14px; }
      .male-base-heading h1 { margin:0; font-size:30px; font-weight:700; letter-spacing:-.03em; }
      .male-base-heading > span { color:#78857d; font-size:15px; }
      .male-base-preview dl { display:flex; gap:28px; margin:0; }
      .male-base-preview dl > div { display:flex; align-items:baseline; gap:9px; }
      .male-base-preview dt { color:#7d8981; font-size:13px; }
      .male-base-preview dd { display:flex; align-items:baseline; gap:4px; margin:0; font-size:23px; font-weight:600; font-variant-numeric:tabular-nums; }
      .male-base-preview dd > span { color:#78857d; font-size:12px; font-weight:400; }
      .male-base-preview dd > small { margin-left:3px; color:#78857d; font-size:11px; font-weight:400; white-space:nowrap; }
      @media(max-width:700px) {
        .male-base-preview { padding:24px 14px 18px; }
        .male-base-preview header { display:block; margin-bottom:18px; }
        .male-base-heading { gap:12px; }
        .male-base-heading h1 { font-size:27px; }
        .male-base-preview dl { margin-top:16px; gap:24px; }
        .male-base-preview dd { font-size:21px; }
      }
    `}</style>
  </>;
}

export async function getServerSideProps() {
  if (process.env.NODE_ENV !== 'development') return { notFound: true };
  return { props: {} };
}
