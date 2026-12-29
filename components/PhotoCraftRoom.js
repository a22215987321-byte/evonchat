import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import styles from "./PhotoCraftRoom.module.css";

export default function PhotoCraftRoom({ active = true, onClose }) {
  const room = useRef(null);
  const viewport = useRef(null);
  const [started, setStarted] = useState(active);
  const [expanded, setExpanded] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [position, setPosition] = useState(22);
  const [overview, setOverview] = useState(false);
  const compact = size.width > 0 && (size.width < 900 || size.height < 640);
  const scale = compact && overview ? Math.min(1, size.width / 900, size.height / 640) : 1;
  const virtualWidth = Math.max(900, size.width / scale);
  const offset = overview ? 0 : (virtualWidth - size.width) * position / 100;

  useEffect(() => {
    if (active) setStarted(true);
  }, [active]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = room.current;
    function syncSize() {
      setExpanded(document.fullscreenElement === node || node.hasAttribute("popover"));
    }
    function closeOverlay(event) {
      if (event.key === "Escape" && node.hasAttribute("popover")) {
        node.hidePopover();
        node.removeAttribute("popover");
        syncSize();
      }
    }
    document.addEventListener("fullscreenchange", syncSize);
    document.addEventListener("keydown", closeOverlay);
    return () => {
      document.removeEventListener("fullscreenchange", syncSize);
      document.removeEventListener("keydown", closeOverlay);
    };
  }, []);

  async function toggleSize() {
    const node = room.current;
    if (document.fullscreenElement === node) {
      await document.exitFullscreen();
    } else if (node.hasAttribute("popover")) {
      node.hidePopover();
      node.removeAttribute("popover");
      setExpanded(false);
    } else {
      if (node.requestFullscreen && document.fullscreenEnabled) {
        try { await node.requestFullscreen(); return; } catch { /* Fall back to the browser's top layer. */ }
      }
      if (node.showPopover) {
        node.setAttribute("popover", "manual");
        node.showPopover();
        setExpanded(true);
      }
    }
  }

  return <section className={styles.room} ref={room} aria-label="PhotoCraft" data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
    <header className={styles.toolbar}>
      {onClose && <button type="button" aria-label="返回功能選單" title="返回功能選單" onClick={onClose}><ArrowLeft size={20} /></button>}
      <span>PhotoCraft</span>
      <button type="button" className={styles.expand} aria-label={expanded ? "還原大小" : "全螢幕"} title={expanded ? "還原大小" : "全螢幕"} aria-pressed={expanded} onClick={toggleSize}>
        {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
      </button>
    </header>
    <div ref={viewport} className={styles.viewport}>
      {started && <iframe className={styles.frame} src="/apps/photocraft/index.html" title="PhotoCraft 圖像編輯器"
        style={compact ? { width: virtualWidth, height: size.height / scale, transform: `translateX(-${offset}px) scale(${scale})` } : undefined}
        allow="fullscreen; clipboard-read; clipboard-write" allowFullScreen />}
    </div>
    {compact && <div className={styles.navigator} role="group" aria-label="編輯區視野">
      {size.width < 900 && <>
        <button type="button" onClick={() => { setOverview(false); setPosition(0); }}>工具</button>
        <input type="range" min="0" max="100" value={position} disabled={overview}
          aria-label="水平移動編輯區" onChange={event => setPosition(Number(event.target.value))} />
        <button type="button" onClick={() => { setOverview(false); setPosition(100); }}>圖層</button>
      </>}
      <button type="button" className={styles.zoom} aria-pressed={overview} onClick={() => setOverview(!overview)}>{overview ? "原大" : "全覽"}</button>
    </div>}
  </section>;
}
