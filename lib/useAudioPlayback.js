import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// One playback preference across the favorites list and the floating player.
// Never persist audio URLs or account data in this store.
let playbackMode = "sequence";
const modeListeners = new Set();
const subscribeMode = listener => { modeListeners.add(listener); return () => modeListeners.delete(listener); };
export function setPlaybackMode(mode) {
  if (!["sequence", "repeatOne"].includes(mode) || playbackMode === mode) return;
  playbackMode = mode;
  modeListeners.forEach(listener => listener());
}
export function usePlaybackMode() {
  return [useSyncExternalStore(subscribeMode, () => playbackMode, () => "sequence"), setPlaybackMode];
}

let mediaOwner = null;
const mediaActions = ["play", "pause", "previoustrack", "nexttrack", "seekto", "seekbackward", "seekforward", "stop"];
const mediaSession = () => typeof navigator !== "undefined" ? navigator.mediaSession : null;
const sourceOf = track => track?.audioUrl || track?.videoUrl;

// 避免使用 display:none：行動版 Safari / PWA / Chrome 會把不在渲染樹內的媒體元素
// 當成非活躍背景媒體，在切換 App 或鎖屏時強制暫停。
export const BACKGROUND_SAFE_AUDIO_STYLE = {
  position: "fixed",
  width: 1,
  height: 1,
  opacity: 0.001,
  pointerEvents: "none",
  left: -9999,
  top: 0,
};

export function isAudioPlaying() {
  return Boolean(mediaOwner && !mediaOwner.paused && !mediaOwner.ended);
}

export function formatAudioTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

// Selection and ended transitions call native play() synchronously. React effects
// must not reload the source, especially after reordering or a second user tap.
export default function useAudioPlayback(tracks) {
  const audioRef = useRef(null);
  const queueRef = useRef(tracks);
  queueRef.current = tracks;
  const selectedRef = useRef(null);
  const requestRef = useRef(0);
  const actionsRef = useRef({});
  const [currentId, setCurrentId] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [mode] = usePlaybackMode();
  const invalidateRequest = useCallback(() => { requestRef.current += 1; }, []);

  const updatePosition = useCallback(() => {
    const a = audioRef.current, session = mediaSession();
    if (mediaOwner !== a || !session?.setPositionState) return;
    try {
      if (Number.isFinite(a.duration) && a.duration > 0) {
        session.setPositionState({ duration: a.duration, playbackRate: a.playbackRate || 1,
          position: Math.max(0, Math.min(a.currentTime || 0, a.duration)) });
      } else session.setPositionState();
    } catch (_) { /* Position reporting is optional on older browsers. */ }
  }, []);

  const releaseSession = useCallback((a = audioRef.current) => {
    const session = mediaSession();
    if (mediaOwner !== a) return;
    mediaOwner = null;
    if (!session) return;
    mediaActions.forEach(action => { try { session.setActionHandler(action, null); } catch (_) {} });
    session.metadata = null;
    session.playbackState = "none";
    try { session.setPositionState?.(); } catch (_) {}
  }, []);

  const claimSession = useCallback(() => {
    const a = audioRef.current, session = mediaSession();
    if (mediaOwner && mediaOwner !== a) mediaOwner.pause();
    mediaOwner = a;
    if (!session) return;
    const track = selectedRef.current;
    if (typeof MediaMetadata !== "undefined" && track) {
      session.metadata = new MediaMetadata({ title: track.text?.trim() || "未命名音樂",
        artist: track.userNickname || "EVONCHAT", album: "EVONCHAT 音訊收藏",
        artwork: [{ src: new URL("/icon-512.png", window.location.origin).href, sizes: "512x512", type: "image/png" }] });
    }
    const handlers = {
      play: () => actionsRef.current.resume(), pause: () => a.pause(),
      previoustrack: () => actionsRef.current.step(-1), nexttrack: () => actionsRef.current.step(1),
      stop: () => actionsRef.current.stop(),
      seekto: details => actionsRef.current.seek(details.seekTime),
      seekbackward: details => actionsRef.current.seek(a.currentTime - (details.seekOffset || 10)),
      seekforward: details => actionsRef.current.seek(a.currentTime + (details.seekOffset || 10)),
    };
    const index = queueRef.current.findIndex(item => item.id === track?.id);
    mediaActions.forEach(action => {
      const unavailable = (action === "previoustrack" && index <= 0) ||
        (action === "nexttrack" && index >= queueRef.current.length - 1);
      try { session.setActionHandler(action, unavailable ? null : handlers[action]); } catch (_) {}
    });
    updatePosition();
  }, [updatePosition]);

  const resume = useCallback(() => {
    const a = audioRef.current;
    if (!a || !selectedRef.current) return;
    const request = ++requestRef.current;
    setError("");
    a.loop = playbackMode === "repeatOne";
    if (a.ended) a.currentTime = 0;
    claimSession();
    // 立即宣告 playing，避免切歌或後台自動換下一首時出現 paused 空窗被系統釋放音訊工作階段。
    if (mediaOwner === a && mediaSession()) mediaSession().playbackState = "playing";
    const failed = () => {
      if (request !== requestRef.current) return;
      setPlaying(false);
      setError("播放未能開始，請返回此頁再按播放；若仍失敗，請檢查音訊連結或網路。");
      if (mediaOwner === a && mediaSession()) mediaSession().playbackState = "paused";
    };
    try { a.play()?.catch(failed); } catch (_) { failed(); }
  }, [claimSession]);

  const select = useCallback((track, queue = queueRef.current, toggleSame = false) => {
    const a = audioRef.current;
    if (!a || !track) return;
    queueRef.current = queue;
    if (!sourceOf(track)) { setError("這首音訊沒有可播放的連結。"); return; }
    const same = selectedRef.current?.id === track.id && sourceOf(selectedRef.current) === sourceOf(track);
    if (same && toggleSame && !a.paused && !a.ended) {
      ++requestRef.current;
      a.pause();
      return;
    }
    selectedRef.current = track;
    setCurrentId(track.id);
    if (!same) {
      a.src = sourceOf(track);
      setCurrent(0);
      setDuration(0);
    }
    resume();
  }, [resume]);

  const stop = useCallback(() => {
    ++requestRef.current;
    audioRef.current?.pause();
    releaseSession();
    selectedRef.current = null;
    setCurrentId(null); setPlaying(false); setCurrent(0); setDuration(0); setError("");
  }, [releaseSession]);
  const step = useCallback(delta => {
    const queue = queueRef.current;
    const index = queue.findIndex(t => t.id === selectedRef.current?.id);
    if (index >= 0 && queue[index + delta]) {
      select(queue[index + delta], queue);
      return true;
    }
    return false;
  }, [select]);
  const togglePlay = useCallback(() => {
    if (audioRef.current?.paused) resume();
    else { ++requestRef.current; audioRef.current?.pause(); }
  }, [resume]);
  const seek = useCallback(value => {
    const a = audioRef.current;
    if (!a || !Number.isFinite(value) || !Number.isFinite(a.duration)) return;
    a.currentTime = Math.max(0, Math.min(value, a.duration));
    setCurrent(a.currentTime); updatePosition();
  }, [updatePosition]);
  actionsRef.current = { resume, step, stop, seek };

  useEffect(() => {
    if (audioRef.current) audioRef.current.loop = mode === "repeatOne";
  }, [mode]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onPlay = () => {
      setPlaying(true); setError(""); claimSession();
      if (mediaSession()) mediaSession().playbackState = "playing";
    };
    const onPause = () => {
      setPlaying(false);
      if (mediaOwner === a && mediaSession()) mediaSession().playbackState = "paused";
    };
    const onTime = () => { setCurrent(a.currentTime || 0); updatePosition(); };
    const onLoaded = () => { setDuration(Number.isFinite(a.duration) ? a.duration : 0); updatePosition(); };
    const onEnded = () => {
      if (a.loop) return; // Native repeat-one continues even when JS is suspended.
      // 還有下一首時不可先呼叫 onPause() 把 mediaSession.playbackState 改成 paused，
      // 否則 iOS / Android 會立刻收回背景音訊權限導致下一首無法在後台續播。
      if (!actionsRef.current.step(1)) onPause();
    };
    const onError = () => { onPause(); setError("無法讀取音訊，請檢查網路或重新選擇歌曲。"); };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && !a.paused && !a.ended) {
        if (mediaOwner === a && mediaSession()) mediaSession().playbackState = "playing";
        updatePosition();
      }
    };
    const events = { play: onPlay, pause: onPause, timeupdate: onTime, durationchange: onLoaded,
      loadedmetadata: onLoaded, ended: onEnded, error: onError };
    Object.entries(events).forEach(([name, listener]) => a.addEventListener(name, listener));
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      invalidateRequest();
      Object.entries(events).forEach(([name, listener]) => a.removeEventListener(name, listener));
      document.removeEventListener("visibilitychange", onVisibilityChange);
      a.pause(); releaseSession(a);
    };
  }, [claimSession, releaseSession, updatePosition, invalidateRequest]);

  const currentTrack = tracks.find(track => track.id === currentId) || selectedRef.current;
  return { audioRef, currentId, currentTrack, playing, current, duration, error,
    select, togglePlay, step, seek, stop };
}
