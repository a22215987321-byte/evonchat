import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// The existing Taskflow UI has its own CSS and stores. Isolate them without
// changing EVONCHAT's router, document theme, login or conversation state.
export default function WorkerMode({ onClose }) {
  const frame = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const receive = event => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "evon-worker:close") onCloseRef.current();
    };
    const escape = event => {
      if (event.key === "Escape" && event.target === document.body) {
        frame.current?.contentWindow?.postMessage({ type: "evon-worker:request-close" }, window.location.origin);
      }
    };
    const focused = document.activeElement;
    window.addEventListener("message", receive);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("keydown", escape);
      // Restore only when this workspace actually closes. The host receives
      // live updates and passes a new callback on each render; restoring focus
      // during those updates steals keyboard input from the active iframe.
      if (focused?.isConnected) focused.focus?.({ preventScroll: true });
    };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <section role="dialog" aria-modal="true" aria-label="工作者模式" style={{ position: "fixed", inset: 0, zIndex: 2200, background: "#f6f7f9", overflow: "hidden" }}>
      <iframe ref={frame} title="EVONCHAT 工作者模式" src="/worker" style={{ display: "block", width: "100%", height: "100%", border: 0 }} />
    </section>, document.body,
  );
}
