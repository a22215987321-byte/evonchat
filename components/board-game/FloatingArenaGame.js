import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import styles from './FloatingArenaGame.module.css';

export default function FloatingArenaGame({ active = true, onClose }) {
  const frame = useRef(null);
  const [started, setStarted] = useState(active);
  const syncActive = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: 'evonchat:game-active', active: Boolean(active) }, window.location.origin);
  }, [active]);

  useEffect(() => { if (active) setStarted(true); }, [active]);
  useEffect(() => { syncActive(); }, [syncActive]);

  return <section className={`${styles.game}${!onClose ? ` ${styles.standalone}` : ''}`} aria-label="浮空棋盤" data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
    {onClose && <div className={styles.toolbar}><button type="button" onClick={onClose}><ArrowLeft size={20} aria-hidden="true" />返回遊戲</button></div>}
    {started && <iframe ref={frame} title="浮空棋盤" src="/games/floating-arena-v1/index.html" onLoad={syncActive} />}
  </section>;
}
