import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Quote, Volume2 } from "lucide-react";
import { toast } from "../lib/toast";
import { caretAtPoint, isSelectableAiNode, sentenceRange, selectionSnapshot, sentenceToolbarPosition } from "../lib/aiSentenceSelection";
import styles from "./AiSentenceSelection.module.css";

// One controller for the whole answer list; no listeners on individual replies.
// Touch scrolling and the browser's long-press selection remain native.
export default function AiSentenceSelection({ rootRef, resetKey, onQuote, canQuote = true, disabled = false }) {
  const [selected, setSelected] = useState(null);
  const [position, setPosition] = useState(null);
  const selectedRef = useRef(null);
  const toolbarRef = useRef(null);
  const keyboardEntered = useRef(false);
  const clear = useCallback((removeSelection = true) => {
    const previous = selectedRef.current;
    selectedRef.current = null;
    keyboardEntered.current = false;
    setSelected(null); setPosition(null);
    if (removeSelection && previous) {
      const native = window.getSelection();
      if (previous.host.contains(native?.anchorNode)) native.removeAllRanges();
    }
  }, []);

  useEffect(() => {
    clear();
    if (disabled || !rootRef.current) return;
    const root = rootRef.current;
    let selectionTimer, touchStart = null, lastTap = null;
    const show = range => {
      const next = selectionSnapshot(root, range);
      selectedRef.current = next; setSelected(next);
      if (!next) setPosition(null);
    };
    const readSelection = () => {
      if (toolbarRef.current?.contains(document.activeElement)) return;
      const native = window.getSelection();
      show(native?.rangeCount ? native.getRangeAt(0) : null);
    };
    const selectionChanged = () => {
      clearTimeout(selectionTimer);
      selectionTimer = setTimeout(readSelection, 60);
    };
    const expand = event => {
      const host = event.target?.closest?.("[data-ai-selectable]");
      if (!host || !root.contains(host) || !isSelectableAiNode(host, event.target)) return false;
      let point = caretAtPoint(document, event.clientX, event.clientY);
      if (!point) {
        const native = window.getSelection();
        if (native?.rangeCount) point = { node: native.anchorNode, offset: native.anchorOffset };
      }
      if (!point || !host.contains(point.node)) return false;
      const range = sentenceRange(host, point.node, point.offset);
      if (!range) return false;
      const native = window.getSelection();
      native.removeAllRanges(); native.addRange(range);
      show(range);
      return true;
    };
    const doubleClick = event => { if (event.button === 0) expand(event); };
    const pointerDown = event => {
      if (toolbarRef.current?.contains(event.target)) return;
      clear(!root.contains(event.target));
      if (event.pointerType !== "touch" || !event.isPrimary) { touchStart = null; return; }
      touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY, at: Date.now() };
    };
    const pointerMove = event => {
      if (touchStart && (Math.abs(event.clientX - touchStart.x) > 10 || Math.abs(event.clientY - touchStart.y) > 10)) { touchStart = null; lastTap = null; }
    };
    const pointerUp = event => {
      if (event.pointerType === "touch" && touchStart?.id === event.pointerId) {
        const now = Date.now();
        const host = event.target?.closest?.("[data-ai-selectable]");
        if (host && now - touchStart.at < 300) {
          if (lastTap && lastTap.host === host && now - lastTap.at < 360 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 28) {
            expand(event); lastTap = null;
          } else lastTap = { host, at: now, x: event.clientX, y: event.clientY };
        } else lastTap = null;
      }
      touchStart = null;
      selectionChanged();
    };
    const cancelPointer = () => { touchStart = null; lastTap = null; };
    const keyDown = event => {
      if (!selectedRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        const host = selectedRef.current.host;
        const toolbarFocused = toolbarRef.current?.contains(document.activeElement);
        clear();
        if (toolbarFocused) host.focus({ preventScroll: true });
      } else if (event.key === "Tab" && !event.shiftKey && !keyboardEntered.current && !toolbarRef.current?.contains(document.activeElement)) {
        event.preventDefault(); keyboardEntered.current = true;
        toolbarRef.current?.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
      }
    };
    root.addEventListener("dblclick", doubleClick);
    document.addEventListener("selectionchange", selectionChanged);
    document.addEventListener("pointerdown", pointerDown);
    document.addEventListener("pointermove", pointerMove, { passive: true });
    document.addEventListener("pointerup", pointerUp);
    document.addEventListener("pointercancel", cancelPointer);
    document.addEventListener("keydown", keyDown);
    return () => {
      clearTimeout(selectionTimer);
      root.removeEventListener("dblclick", doubleClick);
      document.removeEventListener("selectionchange", selectionChanged);
      document.removeEventListener("pointerdown", pointerDown);
      document.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerup", pointerUp);
      document.removeEventListener("pointercancel", cancelPointer);
      document.removeEventListener("keydown", keyDown);
      const previous = selectedRef.current;
      if (previous?.host.contains(window.getSelection()?.anchorNode)) window.getSelection().removeAllRanges();
    };
  }, [rootRef, resetKey, disabled, clear]);

  useEffect(() => {
    if (!selected) return;
    let frame;
    const update = () => {
      if (!selected.host.isConnected || !toolbarRef.current) { clear(false); return; }
      const rect = selected.range.getBoundingClientRect();
      const viewport = window.visualViewport;
      const view = { left: viewport?.offsetLeft || 0, top: viewport?.offsetTop || 0, width: viewport?.width || window.innerWidth, height: viewport?.height || window.innerHeight };
      if (rect.bottom < view.top || rect.top > view.top + view.height) { clear(false); return; }
      const size = toolbarRef.current.getBoundingClientRect();
      setPosition(sentenceToolbarPosition(rect, size, view));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [selected, clear]);

  if (!selected || disabled || typeof document === "undefined") return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(selected.text); toast("已複製文字", "success"); }
    catch { toast("無法使用剪貼簿，請使用系統的複製功能"); }
  };
  const quote = () => { const text = selected.text; clear(); onQuote?.(text); };
  const toolbarKeys = event => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...toolbarRef.current.querySelectorAll("button:not(:disabled)")];
    const current = buttons.indexOf(document.activeElement);
    const index = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[index]?.focus({ preventScroll: true });
  };
  return createPortal(<div ref={toolbarRef} className={styles.toolbar} role="toolbar" aria-label="選取文字功能"
    style={{ ...position, visibility: position ? "visible" : "hidden" }} onKeyDown={toolbarKeys}
    onPointerDown={event => event.preventDefault()}>
    <button type="button" onClick={copy}><Copy aria-hidden="true" /><span>複製</span></button>
    <button type="button" disabled aria-label="朗讀（尚未開放）"><Volume2 aria-hidden="true" /><span>朗讀</span></button>
    <button type="button" onClick={quote} disabled={!canQuote}><Quote aria-hidden="true" /><span>引用</span></button>
  </div>, document.body);
}
