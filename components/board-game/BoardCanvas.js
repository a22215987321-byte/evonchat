import { useEffect, useRef, useState } from "react";
import { BOARD, tilePosition } from "../../lib/board-game/engine";
import styles from "./TownGame.module.css";

export default function BoardCanvas({ game, active, speed, selected, onSelect, flat, onFlat, reducedMotion }) {
  const hostRef = useRef(null), sceneRef = useRef(null), latest = useRef({ game, speed });
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect; latest.current = { game, speed };
  const [error, setError] = useState(""), [ready, setReady] = useState(false);
  useEffect(() => {
    if (!active || flat) return;
    let cancelled = false, api;
    setReady(false); setError("");
    import("./townScene").then(({ createTownScene }) => {
      if (cancelled || !hostRef.current) return;
      try {
        api = createTownScene(hostRef.current, {
          onSelect: id => onSelectRef.current(id), reducedMotion,
          onReady: () => { if (!cancelled) setReady(true); },
          onError: message => { if (!cancelled) { setError(message); api?.dispose(); sceneRef.current = null; } },
        });
        sceneRef.current = api; api.update(latest.current.game, { animate: false, speed: latest.current.speed });
      } catch { api?.dispose(); sceneRef.current = null; setError("此裝置目前無法啟動 3D。可使用 2D 棋盤繼續遊玩，規則與存檔相同。"); }
    }).catch(() => { if (!cancelled) setError("3D 載入失敗，請切換 2D 棋盤繼續，或重新開啟遊戲重試。"); });
    return () => { cancelled = true; api?.dispose(); if (sceneRef.current === api) sceneRef.current = null; };
  }, [active, flat, reducedMotion]);
  useEffect(() => { sceneRef.current?.update(game, { speed }); }, [game, speed]);
  return <div className={styles.stage} data-disable-drawer-swipe="true" data-workspace-gesture-lock="true">
    {!flat && <div className={styles.canvas} ref={hostRef} />}
    {flat && <div className={styles.flatBoard} aria-label="2D 棋盤">
      <div className={styles.flatCentre}><span>EVON</span><strong>TOWN</strong><small>小鎮，每一步都是機會。</small></div>
      {BOARD.map(tile => { const p = tilePosition(tile.id), owner = game.players.find(a => a.id === game.properties[tile.id]?.owner); return <button key={tile.id} onClick={() => onSelect(tile.id)} aria-label={`${tile.id + 1} ${tile.name}${owner ? `，${owner.name}擁有` : ""}`} aria-pressed={selected === tile.id} style={{ gridColumn: p.x + 5, gridRow: p.z + 5, borderTopColor: owner?.color || tile.color }}>
        <span>{tile.id + 1}</span><small>{tile.name}</small><div>{game.players.filter(a => !a.bankrupt && a.position === tile.id).map(a => <i key={a.id} style={{ background: a.color }} title={a.name} />)}</div>
      </button>; })}
    </div>}
    {!flat && !ready && !error && active && <div className={styles.sceneMessage} role="status">正在建造小鎮…</div>}
    {!flat && error && <div className={styles.sceneMessage} role="alert"><p>{error}</p><button className={styles.primary} onClick={() => onFlat(true)}>使用 2D 棋盤繼續</button></div>}
    <div className={styles.stageBadge}><span className={styles.liveDot} />{flat ? "2D 輕量模式" : "3D 小鎮"}<span>32 個街角</span></div>
    {!flat && ready && !error && <div className={styles.cameraTools}>
      <button type="button" onClick={() => sceneRef.current?.zoom(.85)} aria-label="放大棋盤">＋</button>
      <button type="button" onClick={() => sceneRef.current?.zoom(1.15)} aria-label="縮小棋盤">−</button>
      <button type="button" onClick={() => sceneRef.current?.resetCamera()} aria-label="重設棋盤視角">⌂</button>
    </div>}
    <div className={styles.stageHint}>{flat ? "點選土地查看資訊" : "拖曳旋轉 · 點選土地查看資訊"}</div>
  </div>;
}
