import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import styles from "./SelfNotesComposer.module.css";

const MIN_HEIGHT = 44;
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function SelfNotesComposer({ value, onChange, onSend, disabled = false, actions, sending = false }) {
  const rootRef = useRef(null);
  const textareaRef = useRef(null);
  const pendingRef = useRef(false);
  const mountedRef = useRef(false);
  const [pending, setPending] = useState(false);
  const draft = typeof value === "string" ? value : "";
  const busy = sending || pending;
  const cannotSend = disabled || busy || !draft.trim() || typeof onSend !== "function";

  const fitHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const computed = window.getComputedStyle(textarea);
    const minimum = Math.max(MIN_HEIGHT, Number.parseFloat(computed.minHeight) || 0);
    const viewportHeight = window.visualViewport?.height || window.innerHeight || 600;
    const maximum = Math.max(minimum, Math.min(240, Math.floor(viewportHeight * 0.4)));
    const borderHeight = (Number.parseFloat(computed.borderTopWidth) || 0)
      + (Number.parseFloat(computed.borderBottomWidth) || 0);
    // Reset before measuring so deleting text or widening the row shrinks it.
    textarea.style.height = "0px";
    const contentHeight = Math.ceil(textarea.scrollHeight + borderHeight);
    textarea.style.maxHeight = `${maximum}px`;
    textarea.style.height = `${Math.max(minimum, Math.min(maximum, contentHeight))}px`;
    textarea.style.overflowY = contentHeight > maximum ? "auto" : "hidden";
  }, []);

  useBrowserLayoutEffect(() => { fitHeight(); }, [draft, fitHeight]);

  useEffect(() => {
    mountedRef.current = true;
    const root = rootRef.current;
    let lastWidth = root?.getBoundingClientRect().width;
    const observer = typeof window.ResizeObserver === "function" ? new window.ResizeObserver(entries => {
      const entry = entries.find(item => item.target === root);
      const width = entry?.contentRect.width ?? root?.getBoundingClientRect().width;
      if (width !== lastWidth) { lastWidth = width; fitHeight(); }
    }) : null;
    if (root) observer?.observe(root);
    window.addEventListener("resize", fitHeight);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", fitHeight);
    return () => {
      mountedRef.current = false;
      observer?.disconnect();
      window.removeEventListener("resize", fitHeight);
      viewport?.removeEventListener("resize", fitHeight);
    };
  }, [fitHeight]);

  const send = () => {
    if (cannotSend || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    const finish = () => {
      pendingRef.current = false;
      if (mountedRef.current) setPending(false);
    };
    try {
      // The parent owns the draft, persistence and send-error feedback.
      Promise.resolve(onSend()).then(finish, finish);
    } catch {
      finish();
    }
  };

  return <div ref={rootRef} className={styles.root} data-self-notes-composer>
    <div className={styles.row}>
      {actions && <div className={styles.actions}>{actions}</div>}
      <textarea ref={textareaRef} className={styles.input} rows={1} enterKeyHint="enter"
        aria-label="筆記內容" placeholder="寫下筆記…" value={draft} disabled={disabled}
        onChange={event => onChange(event.target.value)} />
      <button type="button" className={styles.send} aria-label="傳送筆記" aria-busy={busy}
        disabled={cannotSend} onClick={send}>
        <SendHorizontal size={21} aria-hidden="true" />
      </button>
    </div>
  </div>;
}
