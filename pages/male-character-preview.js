import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Head from 'next/head';

const CharacterStudio = dynamic(() => import('../components/board-game/CharacterStudio'), { ssr: false });

export default function MaleCharacterPreview({ drawing }) {
  const [ink, setInk] = useState(false);
  const [count, setCount] = useState(128);
  const [total, setTotal] = useState(128);
  const [markup, setMarkup] = useState(drawing);
  useEffect(() => {
    const document = new DOMParser().parseFromString(drawing, 'image/svg+xml');
    const svg = document.documentElement;
    const strokes = [...svg.querySelectorAll('path,ellipse,circle,polyline,line,rect')].filter(node => !node.closest('defs'));
    setTotal(strokes.length);
    if (ink) {
      svg.querySelector('[id="01-sketch-proportions"]')?.removeAttribute('display');
      strokes.forEach((node, index) => {
        node.style.fill = 'none'; node.style.stroke = index < 6 ? '#b8a28e' : '#35434a';
        node.style.strokeWidth = index < 6 ? '1.4' : '2';
        node.style.strokeLinecap = 'round'; node.style.strokeLinejoin = 'round';
        node.style.display = index < count ? 'inline' : 'none';
      });
    }
    setMarkup(new XMLSerializer().serializeToString(svg));
  }, [drawing, ink, count]);
  return <>
    <Head><title>男主角 · 完整重繪預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main className="male-review">
      <header><div><span>EVON TOWN · 本機預覽</span><h1>男主角，從完整線稿開始。</h1></div><a href="/game-preview?embedded=1">遊戲內查看 ↗</a></header>
      <div className="male-review-grid">
        <section aria-label="完整人物設定稿">
          <div className="male-review-title"><h2>完整設定稿</h2><div className="male-review-tabs"><button aria-pressed={!ink} onClick={() => setInk(false)}>上色</button><button aria-pressed={ink} onClick={() => setInk(true)}>逐筆檢視</button></div></div>
          <div className="male-review-art" dangerouslySetInnerHTML={{ __html: markup }} />
          {ink && <label className="male-review-range">筆觸 <output>{count} / {total}</output><input aria-label="筆觸進度" type="range" min="0" max={total} value={count} onChange={event => setCount(Number(event.target.value))} /></label>}
        </section>
        <section aria-label="可旋轉立體男主角"><div className="male-review-title"><h2>遊戲模型</h2><span>拖曳旋轉 · 滾輪縮放</span></div><CharacterStudio initial="male" /></section>
      </div>
    </main>
    <style jsx global>{`
      body:has(.male-review) { margin:0; background:#f5f4ef; color:#253b38; }
      .male-review { max-width:1440px; margin:auto; padding:40px; font-family:system-ui,sans-serif; box-sizing:border-box; }
      .male-review * { box-sizing:border-box; }
      .male-review header { display:flex; align-items:center; justify-content:space-between; gap:20px; margin-bottom:30px; }
      .male-review header span { font-size:11px; letter-spacing:2px; color:#6b8076; }
      .male-review h1 { margin:10px 0 0; font-size:clamp(22px,3vw,34px); font-weight:600; letter-spacing:-.03em; }
      .male-review header a { padding:12px 18px; border-radius:99px; background:#244d45; color:white; font-size:14px; text-decoration:none; white-space:nowrap; }
      .male-review-grid { display:grid; grid-template-columns:1fr 1fr; gap:24px; align-items:start; }
      .male-review section { min-width:0; background:#fff; border:1px solid #dde3db; border-radius:24px; padding:20px; }
      .male-review-title { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; min-height:44px; }
      .male-review h2 { margin:0; font-size:16px; font-weight:600; }
      .male-review-title > span { color:#748278; font-size:12px; }
      .male-review-tabs { display:flex; gap:4px; background:#f1f3ee; padding:4px; border-radius:99px; }
      .male-review-tabs button { font:inherit; font-size:13px; padding:8px 14px; border:0; border-radius:99px; background:transparent; color:#52665a; cursor:pointer; }
      .male-review-tabs button[aria-pressed=true] { background:white; color:#244d45; box-shadow:0 1px 5px #15372a13; }
      .male-review-art { background:#f5f4ef; border-radius:16px; height:650px; max-height:70dvh; }
      .male-review-art svg { display:block; width:100%; height:100%; }
      .male-review-art svg .outline { outline:none; }
      .male-review-range { display:flex; align-items:center; flex-wrap:wrap; gap:10px; font-size:13px; margin-top:16px; }
      .male-review-range output { margin-left:auto; color:#6b8076; }
      .male-review-range input { width:100%; accent-color:#328b79; min-height:32px; }
      .male-review [class*=modelViewer] { height:594px; max-height:calc(70dvh - 56px); }
      .male-review [class*=modelNote] { display:none; }
      .male-review button:focus-visible, .male-review input:focus-visible, .male-review a:focus-visible { outline:3px solid #42b9aa; outline-offset:3px; }
      @media(max-width:700px) {
        .male-review { padding:20px 14px; }
        .male-review header { flex-direction:column; align-items:flex-start; gap:16px; }
        .male-review-grid { grid-template-columns:1fr; gap:16px; }
        .male-review section { padding:14px; border-radius:20px; }
        .male-review-art { height:520px; max-height:none; }
        .male-review [class*=modelViewer] { height:480px; max-height:none; }
      }
    `}</style>
  </>;
}

export async function getServerSideProps() {
  if (process.env.NODE_ENV !== 'development') return { notFound: true };
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  return { props: { drawing: await fs.readFile(path.join(process.cwd(), 'public/games/evon-town/male-drawn.svg'), 'utf8') } };
}
