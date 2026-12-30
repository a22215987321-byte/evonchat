import { forwardRef, useImperativeHandle, useState, useRef, useEffect } from "react";
import useAudioPlayback, { BACKGROUND_SAFE_AUDIO_STYLE, usePlaybackMode } from "../lib/useAudioPlayback";
import useIsMobile from "../lib/useIsMobile";

const EDGE_MARGIN = 16;
const WIN_WIDTH = 340;
const MINI_WIDTH = 220;
const MINI_HEIGHT = 44;
const VOLUME_KEY = "cr-audio-player-volume";

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Mounted for the entire ChatRoom session, including while hidden, so every
// user selection reuses the same native audio element (including the first tap).
const FloatingAudioPlayer = forwardRef(function FloatingAudioPlayer({ tracks = [], onClose }, ref) {
  const player = useAudioPlayback(tracks);
  const { audioRef, currentTrack, playing, current, duration, togglePlay, select, stop } = player;
  const isMobile = useIsMobile();
  const currentIndex = tracks.findIndex(track => track.id === player.currentId);
  const [mode, setMode] = usePlaybackMode();
  const repeatOne = mode === "repeatOne";
  const winRef = useRef(null);
  const dragRef = useRef({ dragging: false });
  const [left, setLeft] = useState(EDGE_MARGIN);
  const [minimized, setMinimized] = useState(false);
  const [volume, setVolume] = useState(1);
  const [volumeReady, setVolumeReady] = useState(false);
  const width = minimized ? MINI_WIDTH : WIN_WIDTH;

  useImperativeHandle(ref, () => ({
    playQueue(queue, index = 0) { select(queue[index], queue, true); },
    stop,
  }), [select, stop]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VOLUME_KEY);
      if (saved !== null && saved.trim() !== "" && Number.isFinite(Number(saved)) && Number(saved) >= 0 && Number(saved) <= 1) {
        setVolume(Number(saved));
      }
    } catch (_) { /* Private mode may deny storage. Keep the audible default. */ }
    setVolumeReady(true);
  }, []);
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    if (volumeReady) { try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch (_) {} }
  }, [audioRef, volume, volumeReady]);
  useEffect(() => {
    const clamp = () => setLeft(l => Math.max(EDGE_MARGIN, Math.min(l, window.innerWidth - width - EDGE_MARGIN)));
    clamp(); window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [width]);
  const playPrev = () => player.step(-1);
  const playNext = () => player.step(1);
  const seekTo = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width) player.seek(((e.clientX - rect.left) / rect.width) * duration);
  };
  const close = () => { player.stop(); onClose?.(); };

  const onHeaderPointerDown = (e) => {
    if (isMobile && !minimized) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = winRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = { dragging: true, pointerId: e.pointerId, grabX: e.clientX - rect.left };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
  };
  const onHeaderPointerMove = (e) => {
    const st = dragRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;
    e.preventDefault();
    const el = winRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const x = Math.max(4, Math.min(e.clientX - st.grabX, window.innerWidth - w - 4));
    el.style.left = `${x}px`;
  };
  const endDrag = () => {
    const st = dragRef.current;
    if (!st.dragging) return;
    dragRef.current = { dragging: false };
    const el = winRef.current;
    if (!el) return;
    setLeft(el.getBoundingClientRect().left);
  };

  const progressPct = duration ? (current / duration) * 100 : 0;

  return (
    <>
    <audio ref={audioRef} preload="auto" playsInline x-webkit-airplay="allow" style={BACKGROUND_SAFE_AUDIO_STYLE} />
    {tracks.length > 0 && <div ref={winRef} data-floating-audio style={{
      position: "fixed",
      ...(isMobile && !minimized
        ? { left: 12, right: 12, width: "auto", maxWidth: "none" }
        : { left, width, maxWidth: `calc(100vw - ${EDGE_MARGIN * 2}px)` }),
      ...(minimized
        ? {
            top: "auto",
            bottom: isMobile
              ? "calc(var(--mobile-tabbar-h, 56px) + env(safe-area-inset-bottom, 0px) + 10px)"
              : `calc(${EDGE_MARGIN}px + env(safe-area-inset-bottom, 0px))`,
            height: MINI_HEIGHT,
          }
        : isMobile
        ? {
            top: "calc(12px + env(safe-area-inset-top, 0px))",
            bottom: "calc(var(--mobile-tabbar-h, 56px) + env(safe-area-inset-bottom, 0px) + 12px)",
          }
        : {
            top: "calc(var(--shell-margin, 0px) + env(safe-area-inset-top, 0px))",
            bottom: "calc(var(--shell-margin, 0px) + env(safe-area-inset-bottom, 0px))",
          }),
      zIndex: 2500, display: "flex", flexDirection: "column",
      background: "var(--panel)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg, 18px)",
      boxShadow: "0 16px 48px rgba(0,0,0,0.4)", overflow: "hidden",
    }}>

      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          height: 44, flexShrink: 0, display: "flex", flexDirection: "column", justifyContent: "center",
          background: "var(--panel-alt)", borderBottom: "1px solid var(--border)",
          cursor: "grab", touchAction: "none", userSelect: "none",
        }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 10px 0 14px", minWidth: 0 }}>
          <span style={{ fontSize: 14, flexShrink: 0 }}>🎵</span>
          <div style={{ flex: 1, fontWeight: 700, fontSize: 13, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
            {minimized ? (currentTrack?.text?.trim() || "音頻播放") : "音頻播放"}
          </div>
          <button onClick={() => setMinimized(v => !v)} onPointerDown={e => e.stopPropagation()} aria-label={minimized ? "還原視窗" : "縮小視窗"}
            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 15, padding: 6, lineHeight: 1, flexShrink: 0 }}>
            {minimized ? "⤢" : "─"}
          </button>
          <button onClick={close} onPointerDown={e => e.stopPropagation()} aria-label="關閉"
            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 15, padding: 6, lineHeight: 1, flexShrink: 0 }}>✕</button>
        </div>
        {/* 縮小狀態下額外顯示的播放進度條——貼在小方塊底部一條細線，不用點的
            （太窄不好精準拖曳），純顯示目前播到哪。 */}
        {minimized && (
          <div style={{ height: 2, background: "var(--border)", marginTop: 4 }}>
            <div style={{ width: `${progressPct}%`, height: "100%", background: "var(--accent)" }} />
          </div>
        )}
      </div>

      {!minimized && (
      <>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
        {tracks.map((t, i) => {
          const isCurrent = currentIndex === i;
          const isPlayingThis = isCurrent && playing;
          return (
            <button key={t.id} onClick={() => player.select(t, tracks, true)}
              style={{ display: "flex", alignItems: "center", gap: 10, background: isCurrent ? "var(--panel-hover)" : "var(--panel)", border: "1px solid var(--border)", borderRadius: 12, padding: "8px 10px", cursor: "pointer", textAlign: "left", flexShrink: 0 }}>
              {t.userAvatarImage
                ? <img src={t.userAvatarImage} alt={t.userNickname} style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
                : <div style={{ width: 32, height: 32, borderRadius: "50%", background: t.userColor || "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: "#fff", flexShrink: 0 }}>{t.userAvatar || "🎵"}</div>
              }
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: isCurrent ? "var(--accent)" : "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {t.text?.trim() || "（未命名音樂）"}
                </div>
                <div style={{ fontSize: 10, color: "var(--text-faint)" }}>{t.userNickname}</div>
              </div>
              <div style={{
                width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
                background: isCurrent ? "var(--accent)" : "var(--panel-alt)",
                border: isCurrent ? "none" : "1px solid var(--border)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, color: isCurrent ? "var(--accent-text)" : "var(--text-muted)",
              }}>
                {isPlayingThis ? "⏸" : "▶"}
              </div>
            </button>
          );
        })}
      </div>

      {currentTrack && (
        <div style={{ flexShrink: 0, borderTop: "1px solid var(--border)", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {currentTrack.text?.trim() || "（未命名音樂）"}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 10, color: "var(--text-faint)", width: 30, flexShrink: 0 }}>{formatTime(current)}</span>
            <div onClick={seekTo} style={{ flex: 1, height: 4, background: "var(--border)", borderRadius: 2, cursor: "pointer" }}>
              <div style={{ width: duration ? `${progressPct}%` : "0%", height: "100%", background: "var(--accent)", borderRadius: 2 }} />
            </div>
            <span style={{ fontSize: 10, color: "var(--text-faint)", width: 30, flexShrink: 0, textAlign: "right" }}>{formatTime(duration)}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={playPrev} disabled={currentIndex === 0} aria-label="上一首" style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 16, opacity: currentIndex === 0 ? 0.4 : 1 }}>⏮</button>
            <button onClick={togglePlay} aria-label={playing ? "暫停" : "播放"} style={{ background: "var(--accent)", border: "none", borderRadius: "50%", width: 32, height: 32, color: "var(--accent-text)", cursor: "pointer", fontSize: 15, flexShrink: 0 }}>{playing ? "⏸" : "▶"}</button>
            <button onClick={playNext} disabled={currentIndex === tracks.length - 1} aria-label="下一首" style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 16, opacity: currentIndex === tracks.length - 1 ? 0.4 : 1 }}>⏭</button>
            <button onClick={() => setMode(repeatOne ? "sequence" : "repeatOne")} title={repeatOne ? "單曲循環（點擊改為順序播放）" : "順序播放（點擊開啟單曲循環）"} aria-label="單曲循環" aria-pressed={repeatOne}
              style={{ background: repeatOne ? "var(--accent-active)" : "none", border: "1px solid var(--border)", borderRadius: "50%", width: 26, height: 26, color: repeatOne ? "var(--accent)" : "var(--text-faint)", cursor: "pointer", fontSize: 12, flexShrink: 0 }}>
              🔂
            </button>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 13 }}>{volume === 0 ? "🔇" : volume < 0.5 ? "🔉" : "🔊"}</span>
            <input type="range" min={0} max={1} step={0.01} value={volume}
              aria-label="音量"
              onChange={e => setVolume(Number(e.target.value))}
              style={{ width: isMobile ? 56 : 70, accentColor: "var(--accent)", flexShrink: 0 }} />
          </div>
        </div>
      )}
      </>
      )}
      {player.error && <p role="alert" style={{ padding: "0 12px", fontSize: 12, color: "var(--text-muted)" }}>{player.error}</p>}
    </div>}
    </>
  );
});
export default FloatingAudioPlayer;
