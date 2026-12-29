import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import styles from './BreakfastTrailsGame.module.css';

export default function BreakfastTrailsGame({ active = true, onClose }) {
  const frame = useRef(null);
  const syncActive = () => frame.current?.contentWindow?.postMessage({ type: 'evonchat:game-active', active }, window.location.origin);
  useEffect(() => { syncActive(); }, [active]);
  return <section className={`${styles.game} ${!onClose ? styles.standalone : ''}`} aria-label="Breakfast Trails game" data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
    {onClose && <div className={styles.toolbar}><button type="button" onClick={onClose}><ArrowLeft size={18} aria-hidden="true" /> All games / 遊戲列表</button><a href="/games/breakfast-trails.html" download="breakfast-trails.html">Download HTML</a></div>}
    <iframe ref={frame} title="Breakfast Trails — four-direction word puzzle" src="/games/breakfast-trails.html" onLoad={syncActive} />
  </section>;
}
