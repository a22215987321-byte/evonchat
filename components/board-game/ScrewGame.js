import { useEffect, useRef, useState } from "react";
import { ArrowLeft, RotateCw } from "lucide-react";
import styles from "./ScrewGame.module.css";

export default function ScrewGame({ user, active = true, onClose }) {
  const frameRef = useRef(null);
  const [profileKey, setProfileKey] = useState(null);
  const [error, setError] = useState("");
  const uid = user?.uid || "guest-local";
  useEffect(() => {
    let current = true;
    setProfileKey(null); setError("");
    const prepare = async () => {
      try {
        const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(uid));
        const key = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
        if (current) setProfileKey(key);
      } catch { if (current) setError("無法建立遊戲存檔。請使用新版瀏覽器並重新開啟。"); }
    };
    void prepare();
    return () => { current = false; };
  }, [uid]);
  const syncActive = () => frameRef.current?.contentWindow?.postMessage({ type: "EVON_SCREW_ACTIVE", active }, window.location.origin);
  useEffect(() => {
    frameRef.current?.contentWindow?.postMessage({ type: "EVON_SCREW_ACTIVE", active }, window.location.origin);
  }, [active, profileKey]);
  return <section className={styles.root} aria-label="擰螺絲配對" data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
    <header className={styles.header}>
      <button aria-label="返回遊戲列表" onClick={onClose}><ArrowLeft size={20} /></button>
      <div><strong>擰螺絲配對</strong><span>100 關 · 每日挑戰 · 自動存檔</span></div>
    </header>
    {error ? <div className={styles.notice} role="alert"><p>{error}</p><button onClick={onClose}><RotateCw size={16} />返回後重試</button></div> : profileKey ?
      <iframe key={profileKey} ref={frameRef} className={styles.frame} title="擰螺絲配對遊戲" src={`/games/screw-match.html?save=${profileKey}`} allow="autoplay" referrerPolicy="no-referrer" onLoad={syncActive} /> :
      <div className={styles.notice} role="status">正在準備遊戲…</div>}
  </section>;
}
