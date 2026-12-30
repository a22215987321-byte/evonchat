import { useEffect, useMemo, useRef, useState } from "react";
import PortalPopover from "./PortalPopover";
import useAudioPlayback, { BACKGROUND_SAFE_AUDIO_STYLE, formatAudioTime, usePlaybackMode } from "../lib/useAudioPlayback";

const ROW_HEIGHT = 60;
const ROW_STEP = 68;
const LONG_PRESS_MS = 350;

export function PlaybackModeMenu({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);
  const modes = [{ id: "sequence", label: "順序播放", icon: "➡️" },
    { id: "repeatOne", label: "單曲循環", icon: "🔂" }];
  const selected = modes.find(mode => mode.id === value) || modes[0];
  return <div>
    <button ref={anchorRef} type="button" aria-label="播放模式" aria-haspopup="menu" aria-expanded={open}
      onClick={() => setOpen(v => !v)} style={{ display: "flex", alignItems: "center", gap: 5,
        background: "var(--panel-alt)", border: "1px solid var(--border)", borderRadius: 20,
        padding: "5px 12px", color: "var(--text-muted)", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
      {selected.icon} {selected.label} <span aria-hidden="true">▾</span>
    </button>
    <PortalPopover anchorRef={anchorRef} open={open} onClose={() => setOpen(false)}
      placement="bottom-right" minWidth={170} constrainToViewport zIndex={3000}>
      <div role="menu" aria-label="播放模式" style={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 10, boxShadow: "var(--card-shadow)", overflow: "hidden" }}>
        {modes.map(mode => <button key={mode.id} role="menuitemradio" aria-checked={value === mode.id}
          onClick={() => { onChange(mode.id); setOpen(false); }} style={{ display: "flex", gap: 8,
            width: "100%", textAlign: "left", background: value === mode.id ? "var(--panel-hover)" : "none",
            border: 0, padding: "12px", color: "var(--text)", cursor: "pointer", fontSize: 13 }}>
          <span>{mode.icon}</span><span style={{ flex: 1 }}>{mode.label}</span>{value === mode.id && "✓"}
        </button>)}
      </div>
    </PortalPopover>
  </div>;
}

export function AudioQueuePlayer({ tracks, onPlayAudioQueue, onReorder }) {
  const [order, setOrder] = useState(() => tracks.map(t => t.id));
  const orderRef = useRef(order);
  const dragRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const [mode, setMode] = usePlaybackMode();
  const incomingOrderKey = JSON.stringify(tracks.map(track => track.id));
  useEffect(() => {
    const ids = JSON.parse(incomingOrderKey);
    // Sync a genuinely changed saved order, not an equivalent array recreated by
    // a parent render while a drag/order save is still in progress.
    orderRef.current = ids;
    setOrder(ids);
  }, [incomingOrderKey]);
  useEffect(() => () => clearTimeout(dragRef.current?.timer), []);
  const byId = useMemo(() => new Map(tracks.map(t => [t.id, t])), [tracks]);
  const ordered = order.map(id => byId.get(id)).filter(Boolean);
  const player = useAudioPlayback(ordered);
  const index = ordered.findIndex(t => t.id === player.currentId);

  const finishDrag = (cancel = false) => {
    const info = dragRef.current;
    if (!info) return;
    clearTimeout(info.timer);
    dragRef.current = null;
    setDrag(null);
    if (cancel) { orderRef.current = info.original; setOrder(info.original); }
    else if (info.moved) onReorder?.(orderRef.current.map(id => byId.get(id)).filter(Boolean));
  };
  const startDrag = (event, id, rowIndex) => {
    if (!onReorder || (event.pointerType === "mouse" && event.button !== 0)) return;
    finishDrag(true);
    const handle = event.currentTarget;
    const info = { id, startY: event.clientY, pointerId: event.pointerId, originTop: rowIndex * ROW_STEP,
      original: [...orderRef.current], active: false, moved: false };
    dragRef.current = info;
    try { handle.setPointerCapture(event.pointerId); } catch (_) {}
    // Do not mark the row as dragged on pointerdown. Initialize from its actual
    // row position only after holding the dedicated handle, never from top: 0.
    info.timer = setTimeout(() => {
      if (dragRef.current !== info) return;
      info.active = true;
      setDrag({ id, top: info.originTop });
    }, LONG_PRESS_MS);
  };
  const moveDrag = event => {
    const info = dragRef.current;
    if (!info || event.pointerId !== info.pointerId) return;
    const delta = event.clientY - info.startY;
    if (!info.active) { if (Math.abs(delta) > 8) finishDrag(true); return; }
    event.preventDefault();
    if (Math.abs(delta) > 4) info.moved = true;
    const top = Math.max(0, Math.min((ordered.length - 1) * ROW_STEP, info.originTop + delta));
    setDrag({ id: info.id, top });
    const target = Math.round(top / ROW_STEP);
    const previous = orderRef.current.indexOf(info.id);
    if (target !== previous) {
      const next = [...orderRef.current]; next.splice(previous, 1); next.splice(target, 0, info.id);
      orderRef.current = next; setOrder(next);
    }
  };
  const moveWithKeyboard = (event, id) => {
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const next = [...orderRef.current], from = next.indexOf(id), to = from + (event.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= next.length) return;
    next.splice(from, 1); next.splice(to, 0, id);
    orderRef.current = next; setOrder(next); onReorder?.(next.map(key => byId.get(key)));
  };

  return <div data-audio-queue>
    <audio ref={player.audioRef} preload="auto" playsInline x-webkit-airplay="allow" style={BACKGROUND_SAFE_AUDIO_STYLE} />
    <div style={{ position: "relative", height: ordered.length ? ordered.length * ROW_STEP - 8 : 0 }}>
      {ordered.map((track, i) => {
        const active = player.currentId === track.id;
        const dragging = drag?.id === track.id;
        const title = track.text?.trim() || "（未命名音樂）";
        return <div key={track.id} data-audio-row={track.id} style={{ position: "absolute", left: 0, right: 0,
          top: dragging ? drag.top : i * ROW_STEP, height: ROW_HEIGHT, display: "flex", alignItems: "center",
          background: active ? "var(--panel-hover)" : "var(--panel)", border: "1px solid var(--border)",
          borderRadius: 12, padding: "0 8px 0 12px", boxSizing: "border-box", touchAction: "pan-y",
          zIndex: dragging ? 10 : 1, boxShadow: dragging ? "0 6px 16px rgba(0,0,0,.12)" : "none" }}>
          <button type="button" aria-label={`${active && player.playing ? "暫停" : "播放"} ${title}`}
            onClick={() => onPlayAudioQueue ? onPlayAudioQueue(ordered, i, mode) : player.select(track, ordered, true)}
            style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, height: "100%",
              background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", touchAction: "pan-y" }}>
            {track.userAvatarImage ? <img src={track.userAvatarImage} alt="" draggable={false}
              style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} /> :
              <span style={{ width: 36, height: 36, borderRadius: "50%", background: track.userColor || "var(--accent)",
                display: "grid", placeItems: "center", flexShrink: 0, color: "#fff" }}>{track.userAvatar || "🎵"}</span>}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: active ? "var(--accent)" : "var(--text)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</span>
              <span style={{ display: "block", fontSize: 11, color: "var(--text-faint)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{track.userNickname}</span>
            </span>
            <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
              background: active ? "var(--accent)" : "var(--panel-alt)", border: "1px solid var(--border)",
              display: "grid", placeItems: "center", color: active ? "var(--accent-text)" : "var(--text-muted)" }}>
              {active && player.playing ? "⏸" : "▶"}
            </span>
          </button>
          {onReorder && <button type="button" aria-label={`長按排序 ${title}`} title="長按後拖曳排序；鍵盤可用上下方向鍵"
            onPointerDown={e => startDrag(e, track.id, i)} onPointerMove={moveDrag}
            onPointerUp={() => finishDrag()} onPointerCancel={() => finishDrag(true)}
            onLostPointerCapture={() => finishDrag(true)} onKeyDown={e => moveWithKeyboard(e, track.id)}
            style={{ width: 28, height: 44, padding: 0, marginLeft: 4, flexShrink: 0, background: "none", border: 0,
              color: "var(--text-faint)", touchAction: "none", cursor: dragging ? "grabbing" : "grab" }}>⠿</button>}
        </div>;
      })}
    </div>
    {!onPlayAudioQueue && player.currentTrack && <div style={{ position: "sticky", bottom: 8, marginTop: 12,
      background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 12, padding: "8px 12px", zIndex: 11 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={() => player.step(-1)} disabled={index <= 0} aria-label="上一首" style={controlStyle}>⏮</button>
        <button onClick={player.togglePlay} aria-label={player.playing ? "暫停" : "播放"} style={controlStyle}>{player.playing ? "⏸" : "▶"}</button>
        <button onClick={() => player.step(1)} disabled={index >= ordered.length - 1} aria-label="下一首" style={controlStyle}>⏭</button>
        <span style={{ flex: 1, fontSize: 11, color: "var(--text-faint)" }}>{formatAudioTime(player.current)} / {formatAudioTime(player.duration)}</span>
        <button onClick={() => setMode(mode === "repeatOne" ? "sequence" : "repeatOne")}
          aria-label="單曲循環" aria-pressed={mode === "repeatOne"} style={{ ...controlStyle, color: mode === "repeatOne" ? "var(--accent)" : "var(--text-faint)" }}>🔂</button>
      </div>
      <input aria-label="播放進度" type="range" min={0} max={player.duration || 1} step={0.1} value={Math.min(player.current, player.duration || 1)}
        disabled={!player.duration} onChange={e => player.seek(Number(e.target.value))} style={{ width: "100%", margin: 0, accentColor: "var(--accent)" }} />
    </div>}
    {player.error && <p role="alert" style={{ fontSize: 12, color: "var(--text-muted)" }}>{player.error}</p>}
  </div>;
}
const controlStyle = { background: "none", border: 0, color: "var(--text-muted)", cursor: "pointer", minWidth: 32, minHeight: 36, padding: 0, flexShrink: 0 };
