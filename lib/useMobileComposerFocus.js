import { useEffect, useState } from "react";
import { MOBILE_BREAKPOINT } from "./useIsMobile";

const KEYBOARD_GAP = 120;
const BLUR_GRACE_MS = 250;
const TEXT_TYPES = new Set(["text", "search", "email", "url", "tel", "number", "password"]);

function isComposerField(scope, element) {
  if (!element || !scope.contains(element) || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  const composer = element.closest('.cr-input-bar, [data-chat-composer]');
  if (!composer || !scope.contains(composer)) return false;
  if (element.tagName === "TEXTAREA") return !element.disabled && !element.readOnly;
  if (element.tagName === "INPUT") return TEXT_TYPES.has(element.type) && !element.disabled && !element.readOnly;
  const editable = element.closest('[contenteditable]');
  return Boolean(editable && composer.contains(editable)
    && ["", "true", "plaintext-only"].includes(editable.getAttribute("contenteditable").toLowerCase()));
}

// Hide app navigation immediately on composer focus, including before the
// keyboard's resize arrives. Search/settings fields do not trigger this mode.
export default function useMobileComposerFocus(scopeRef, contextKey) {
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    const scope = scopeRef?.current;
    if (!scope) return undefined;
    const viewport = window.visualViewport;
    let active = false;
    let sawKeyboard = false;
    let initialHeight = 0;
    let blurTimer = null;

    const cancelBlur = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      blurTimer = null;
    };
    const finish = () => {
      cancelBlur();
      active = false;
      sawKeyboard = false;
      setComposing(false);
    };
    const measure = () => {
      if (window.innerWidth >= MOBILE_BREAKPOINT) { finish(); return; }
      if (!active || !viewport || Math.abs((Number(viewport.scale) || 1) - 1) > 0.02) return;
      const height = Number(viewport.height);
      if (!Number.isFinite(height) || height <= 0) return;
      const layoutHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
      if (Math.max(initialHeight, layoutHeight) - height >= KEYBOARD_GAP) sawKeyboard = true;
      // Android and some iOS dismissal gestures keep the field focused. Restore
      // navigation only after an observed keyboard has actually closed.
      else if (sawKeyboard) finish();
    };
    const start = element => {
      if (window.innerWidth >= MOBILE_BREAKPOINT || !isComposerField(scope, element)) return false;
      cancelBlur();
      if (!active) {
        initialHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0, Number(viewport?.height) || 0);
        sawKeyboard = false;
      }
      active = true;
      setComposing(true);
      measure();
      return true;
    };
    const finishAfterBlur = () => {
      cancelBlur();
      if (!active) return;
      blurTimer = window.setTimeout(() => {
        blurTimer = null;
        if (!isComposerField(scope, document.activeElement)) finish();
      }, BLUR_GRACE_MS);
    };
    const onFocus = event => { if (!start(event.target)) finishAfterBlur(); };
    // A field may retain focus after keyboard dismissal; tapping it must hide
    // navigation again even when the browser does not dispatch another focus.
    const onPointer = event => { start(event.target); };

    document.addEventListener("focusin", onFocus);
    scope.addEventListener("focusout", finishAfterBlur);
    scope.addEventListener("pointerdown", onPointer);
    window.addEventListener("resize", measure);
    viewport?.addEventListener("resize", measure);
    if (!start(document.activeElement)) setComposing(false);
    return () => {
      cancelBlur();
      document.removeEventListener("focusin", onFocus);
      scope.removeEventListener("focusout", finishAfterBlur);
      scope.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("resize", measure);
      viewport?.removeEventListener("resize", measure);
    };
  }, [scopeRef, contextKey]);

  return composing;
}
