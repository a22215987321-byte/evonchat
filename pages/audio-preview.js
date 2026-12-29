import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { AudioQueuePlayer, PlaybackModeMenu } from "../components/AudioQueuePlayer";
import FloatingAudioPlayer from "../components/FloatingAudioPlayer";
import { usePlaybackMode } from "../lib/useAudioPlayback";

// Synthetic, quiet WAV tones only: no user accounts, production music or API calls.
function makePreviewAudio(frequency) {
  const rate = 16000, seconds = 8, count = rate * seconds;
  const buffer = new ArrayBuffer(44 + count * 2), view = new DataView(buffer);
  const text = (offset, value) => [...value].forEach((character, i) => view.setUint8(offset + i, character.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + count * 2, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, count * 2, true);
  for (let i = 0; i < count; i++) {
    const t = i / rate, envelope = Math.min(1, t * 5, (seconds - t) * 5);
    view.setInt16(44 + i * 2, Math.sin(2 * Math.PI * frequency * t) * envelope * 1600, true);
  }
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export default function AudioPreview() {
  const router = useRouter();
  const [tracks, setTracks] = useState([]), [queue, setQueue] = useState([]), [floating, setFloating] = useState(false);
  const [mode, setMode] = usePlaybackMode(), playerRef = useRef(null);
  useEffect(() => {
    const urls = [220, 261.63, 329.63].map(makePreviewAudio);
    setTracks(urls.map((audioUrl, i) => ({ id: `preview-${i}`, text: [`晨光 · 手機播放測試`, `微風 · 第二次播放測試`, `星空 · 循環播放測試`][i],
      userNickname: "EVONCHAT 測試音訊 · 8 秒", userAvatarImage: "/evon-avatar.png", audioUrl })));
    return () => urls.forEach(URL.revokeObjectURL);
  }, []);
  const play = (items, index) => { setQueue(items); playerRef.current?.playQueue(items, index); };
  const frame = router.query.frame === "1";
  if (!frame) return <><Head><title>EVONCHAT · 音訊修正預覽</title></Head>
    <main style={{ padding: 16, minHeight: "100dvh", boxSizing: "border-box", background: "#eeedf5", color: "#303040" }}>
      <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>手機音訊修正預覽</h1>
      <p style={{ margin: "0 0 12px", fontSize: 14 }}>390px 手機版 · 點擊播放不移位 · 長按右側把手排序 · 順序／單曲循環</p>
      <iframe title="390px 手機音訊預覽" src="/audio-preview?frame=1" style={{ display: "block", width: 390, maxWidth: "100%", height: 760,
        maxHeight: "calc(100dvh - 108px)", border: "1px solid #dcdbe6", borderRadius: 20, background: "#faf9ff", margin: "0 auto" }} />
    </main></>;
  return <><Head><title>EVONCHAT · 手機音訊預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main data-audio-preview style={{ minHeight: "100dvh", background: "#faf9ff", color: "#303040", padding: "24px 16px", boxSizing: "border-box",
      "--panel": "#fff", "--panel-alt": "#f8f7fd", "--panel-hover": "#efedff", "--border": "#e3e1ec", "--accent": "#6b60ed", "--accent-text": "#fff", "--text": "#303040", "--text-muted": "#777485", "--text-faint": "#858092" }}>
      <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>音訊收藏</h1>
      <p style={{ fontSize: 13, lineHeight: 1.6, color: "#777485", margin: "0 0 16px" }}>這裡是低音量測試音訊，不會修改你的收藏。卡片點擊後會留在原位。</p>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 13 }}>3 首測試音訊</span><PlaybackModeMenu value={mode} onChange={setMode} />
      </div>
      <AudioQueuePlayer key={String(floating)} tracks={tracks} onReorder={setTracks} onPlayAudioQueue={floating ? play : undefined} />
      <p style={{ fontSize: 12, color: "#777485", marginTop: 16 }}>排序：長按右側 ⠿ 350ms 後拖曳；卡片其餘區域可正常上下捲動。</p>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginTop: 24 }}>
        <input type="checkbox" checked={floating} onChange={e => { playerRef.current?.stop(); setQueue([]); setFloating(e.target.checked); }} />測試聊天室浮動播放器
      </label>
      <div style={{ marginTop: 28, padding: 16, border: "1px solid #e3e1ec", borderRadius: 12, fontSize: 13, lineHeight: 1.7 }}>
        <strong>手機實機驗收</strong><br />播放第二首 → 鎖定螢幕 → 暫停／繼續 → 下一首。<br />iPhone 鎖定畫面無法新增自訂循環按鈕；請在這裡切換模式。
      </div>
      <FloatingAudioPlayer ref={playerRef} tracks={queue} onClose={() => setQueue([])} />
    </main></>;
}
export function getServerSideProps() {
  return process.env.NODE_ENV === "development" ? { props: {} } : { notFound: true };
}
