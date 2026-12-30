import { useEffect, useRef, useState } from "react";
import FloatingAudioPlayer from "./FloatingAudioPlayer";
import { registerGlobalAudioController } from "../lib/globalAudio";

// 掛載在 pages/_app.js 層級的常駐音頻播放器：跨頁面導覽時不卸載，避免切頁導致
// 音樂中斷；同時保持在用戶點擊事件內同步觸發原生 audio.play() 以相容行動版 Safari。
export default function GlobalAudioHost() {
  const [audioQueue, setAudioQueue] = useState(null);
  const playerRef = useRef(null);

  useEffect(() => {
    return registerGlobalAudioController({
      playQueue(tracks, startIndex = 0) {
        setAudioQueue({ tracks, startIndex });
        playerRef.current?.playQueue(tracks, startIndex);
      },
      ensureOpen() {
        setAudioQueue(prev => prev || { tracks: [], startIndex: 0 });
      },
    });
  }, []);

  return (
    <FloatingAudioPlayer
      ref={playerRef}
      tracks={audioQueue?.tracks || []}
      onClose={() => setAudioQueue(null)}
    />
  );
}
