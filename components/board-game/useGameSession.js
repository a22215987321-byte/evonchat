import { useCallback, useEffect, useRef, useState } from "react";
import { readGame, saveKey, writeGame } from "../../lib/board-game/storage";

// Exclusive per-account browser lock: two tabs must never overwrite one save.
// Without Web Locks the game remains playable in memory, but does not write.
export default function useGameSession(uid, active) {
  const [game, setGame] = useState(null), [warning, setWarning] = useState("");
  const [lock, setLock] = useState("loading"), [attempt, setAttempt] = useState(0);
  const stateRef = useRef(null), modeRef = useRef("loading"), activeRef = useRef(active);
  const unsavedRef = useRef(false);
  activeRef.current = active;
  useEffect(() => {
    if (!active) { modeRef.current = "paused"; setLock("paused"); return; }
    let cancelled = false, release;
    const abort = new AbortController();
    // Queue, rather than ifAvailable: React StrictMode's cleanup/re-mount can
    // briefly overlap a released lock and otherwise falsely report a rival tab.
    const waiting = setTimeout(() => {
      if (!cancelled && modeRef.current === "loading") { modeRef.current = "busy"; setLock("busy"); }
    }, 500);
    modeRef.current = "loading"; setLock("loading");
    const acquire = async browserLock => {
      if (cancelled) return;
      clearTimeout(waiting);
      if (!browserLock) { modeRef.current = "busy"; setLock("busy"); return; }
      const loaded = (() => { try { return readGame(window.localStorage, uid); } catch { return { game: null, warning: "無法使用本機儲存空間；重新整理後將無法恢復。" }; } })();
      // A different tab may have started a NEW match with a lower revision.
      // Persisted state wins unless this exact match has an unsaved local move.
      const keepUnsaved = unsavedRef.current && stateRef.current && (!loaded.game ||
        (loaded.game.seed === stateRef.current.seed && loaded.game.revision <= stateRef.current.revision));
      const next = keepUnsaved ? stateRef.current : loaded.game;
      unsavedRef.current = Boolean(keepUnsaved);
      stateRef.current = next; setGame(next);
      setWarning(keepUnsaved ? "本機存檔仍未成功，目前保留未儲存的對局，請勿重新整理。" : loaded.warning);
      modeRef.current = "owned"; setLock("owned");
      await new Promise(resolve => { release = resolve; if (cancelled) resolve(); });
    };
    if (navigator.locks?.request) navigator.locks.request(saveKey(uid), { signal: abort.signal }, acquire).catch(() => {
      if (!cancelled) { modeRef.current = "memory"; setLock("memory"); setWarning("存檔鎖定無法使用；此局只在本分頁保留，不會覆蓋其他分頁的存檔。"); }
    });
    else { modeRef.current = "memory"; setLock("memory"); setWarning("此瀏覽器不支援存檔鎖定；此局只在本分頁保留，重新整理後會消失。"); }
    return () => { cancelled = true; clearTimeout(waiting); abort.abort(); modeRef.current = "paused"; release?.(); };
  }, [uid, active, attempt]);
  const commit = useCallback(change => {
    if (!activeRef.current || !["owned", "memory"].includes(modeRef.current)) return false;
    const next = change(stateRef.current);
    if (next === stateRef.current) return false;
    if (modeRef.current === "owned") {
      let stored = false;
      try { stored = writeGame(window.localStorage, uid, next); } catch {}
      unsavedRef.current = !stored;
      if (!stored) setWarning("本機存檔失敗（儲存空間不足或受限）。目前仍可玩，但請勿重新整理。");
      else setWarning("");
    }
    stateRef.current = next; setGame(next); return true;
  }, [uid]);
  return { game, warning, lock, commit, retry: () => setAttempt(a => a + 1) };
}
