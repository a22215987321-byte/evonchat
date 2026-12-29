import { useEffect, useRef, useState } from "react";
import { ArrowLeft, X, ZoomIn, ZoomOut } from "lucide-react";
import styles from "./StockCardLibrary.module.css";

const cards = [
  { id: "green-swan", name: "綠天鵝", text: "看不見的自然警鐘，在氣候變遷中悄然敲響。當大自然的怒火被點燃，環境崩潰將席捲全球經濟。這不是遙遠的警告，而是迫在眉睫的生態債務清算，在自然法則面前，所有的繁華都將面臨考驗。" },
  { id: "dragon-king", name: "龍王事件", text: "這是凌駕於一切之上的終極災難，當沉睡的巨龍睜眼，整個市場將被滔天巨浪吞噬。這不是預測，而是宿命的清算，在絕對的力量面前，所有規則都將化為泡影。" },
  { id: "black-jellyfish", name: "黑水母", text: "無形無影的暗流，在平靜的深海中悄然擴散，看似透明而無害，觸碰時卻是致命的劇毒。唯有保持距離，才能避開這無形的螫刺。" },
  { id: "gray-rhino", name: "灰犀牛", text: "巨大而緩慢的威脅，早已被所有人看見，卻在忽視與推遲中，迎面而來。唯有直面危險，才能搏得一線生機。" },
];
const slots = Array.from({ length: 10 }, (_, index) => cards[index] ?? null);
const srcFor = (card) => `/games/capital-tycoon/cards/${card.id}.png`;

function CardViewer({ card, onDismiss }) {
  const dialog = useRef(null);
  const scrollArea = useRef(null);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  function toggleZoom() {
    scrollArea.current?.scrollTo(0, 0);
    setZoomed(value => !value);
  }

  return <dialog ref={dialog} className={styles.dialog} data-card-viewer={card.id}
    aria-label={card.name} onClose={onDismiss}
    onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
    onClick={event => {
      if (event.target === dialog.current) dialog.current.close();
    }}>
    <div className={styles.viewer}>
      <div className={styles.viewerBar}>
        <button type="button" className={styles.tool} data-card-zoom=""
          aria-pressed={zoomed} aria-label={zoomed ? "縮小卡片" : "放大卡片"} onClick={toggleZoom}>
          {zoomed ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
        </button>
        <button type="button" className={styles.tool} aria-label="關閉卡片" autoFocus
          onClick={() => dialog.current?.close()}><X size={21} /></button>
      </div>
      <div className={styles.scan} ref={scrollArea} data-zoomed={zoomed}>
        <img src={srcFor(card)} alt={`${card.name}。 ${card.text}`} width="687" height="1024" draggable="false" />
      </div>
    </div>
  </dialog>;
}

export default function StockCardLibrary({ onBack }) {
  const [selected, setSelected] = useState(null);
  const back = useRef(null);
  useEffect(() => { back.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (selected) return undefined;
    const handleEscape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onBack?.();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [selected, onBack]);

  return <section className={styles.library} aria-label="卡片庫" data-stock-library="">
    <div className={styles.sheet}>
      <header className={styles.header}>
        <button ref={back} type="button" className={styles.back} aria-label="返回玩家大廳" onClick={onBack}>
          <ArrowLeft size={21} />
        </button>
        <h2 className={styles.title}>卡片庫</h2>
      </header>
      <ol className={styles.grid} aria-label="卡片欄位">
        {slots.map((card, index) => <li key={index} data-card-slot={index + 1}
          className={styles.slot} aria-label={card ? undefined : `第 ${index + 1} 格，空卡位`}>
          {card ? <button className={styles.card} type="button" data-card-id={card.id}
            aria-label={`查看${card.name}`} onClick={() => setSelected(card)}>
            <img src={srcFor(card)} alt="" width="687" height="1024" draggable="false" />
          </button> : <span className={styles.empty} aria-hidden="true" />}
        </li>)}
      </ol>
    </div>
    {selected && <CardViewer card={selected} onDismiss={() => setSelected(null)} />}
  </section>;
}
