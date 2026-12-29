import { useEffect } from "react";
import { MOBILE_BREAKPOINT } from "./useIsMobile";

const KEYBOARD_GAP = 120;
const BLUR_GRACE_MS = 250;
const owners = new WeakMap();
const TEXT_INPUT_TYPES = new Set(["text", "search", "url", "tel", "email", "password", "number"]);

function editableWithin(thread, element) {
  if (!element || !thread.contains(element) || element.closest?.('[hidden], [inert], [aria-hidden="true"]')) return false;
  if (element.tagName === "TEXTAREA") return !element.disabled && !element.readOnly;
  if (element.tagName === "INPUT") return TEXT_INPUT_TYPES.has(element.type) && !element.disabled && !element.readOnly;
  const editable = element.closest?.("[contenteditable]");
  return Boolean(editable && thread.contains(editable)
    && ["", "true", "plaintext-only"].includes(editable.getAttribute("contenteditable").toLowerCase()));
}

// Scope keyboard geometry to one visible mobile conversation. Native page
// scrolling, body styles and all non-conversation viewports stay untouched.
export default function useConversationViewport(threadRef, enabled, conversationKey) {
  useEffect(() => {
    if (!enabled) return undefined;
    const thread = threadRef.current;
    const shell = thread?.closest(".cr-shell");
    const viewport = window.visualViewport;
    if (!thread || !shell || !viewport) return undefined;
    const owner = {};
    let blurTimer = null;

    const pinnedScroller = () => {
      const scroller = thread.querySelector('[data-conversation], [data-ai-messages="true"]');
      return scroller?.clientHeight > 0
        && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 64 ? scroller : null;
    };
    const keepPinned = scroller => {
      if (scroller?.isConnected) scroller.scrollTop = scroller.scrollHeight;
    };
    const cancelBlur = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      blurTimer = null;
    };
    const clear = () => {
      cancelBlur();
      if (owners.get(shell) !== owner) return;
      const scroller = pinnedScroller();
      shell.removeAttribute("data-chat-keyboard");
      shell.style.removeProperty("--chat-viewport-height");
      shell.style.removeProperty("--chat-viewport-top");
      owners.delete(shell);
      keepPinned(scroller);
    };
    const measure = () => {
      const focused = editableWithin(thread, document.activeElement);
      const height = Number(viewport.height);
      const scale = Number(viewport.scale) || 1;
      const layoutHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
      const finishingBlur = blurTimer !== null && owners.get(shell) === owner;
      if (window.innerWidth >= MOBILE_BREAKPOINT || !Number.isFinite(height) || height <= 0
        || Math.abs(scale - 1) > 0.02 || layoutHeight - height < KEYBOARD_GAP
        || (!focused && !finishingBlur)) {
        clear();
        return;
      }
      if (focused) cancelBlur();
      const offsetTop = Math.max(0, Number(viewport.offsetTop) || 0);
      const heightValue = `${height}px`;
      const topValue = `${offsetTop}px`;
      const geometryChanged = shell.getAttribute("data-chat-keyboard") !== "true"
        || shell.style.getPropertyValue("--chat-viewport-height") !== heightValue
        || shell.style.getPropertyValue("--chat-viewport-top") !== topValue;
      // Capture before the CSS override shrinks the reader. Measuring pinned
      // state afterwards would mistake the hidden last message for history.
      const scroller = geometryChanged ? pinnedScroller() : null;
      owners.set(shell, owner);
      shell.setAttribute("data-chat-keyboard", "true");
      shell.style.setProperty("--chat-viewport-height", heightValue);
      shell.style.setProperty("--chat-viewport-top", topValue);
      keepPinned(scroller);
    };
    const focusIn = event => {
      if (!thread.contains(event.target)) { clear(); return; }
      measure();
    };
    const focusOut = () => {
      if (owners.get(shell) !== owner) return;
      cancelBlur();
      // A blur can precede the keyboard's closing resize. Keep following its
      // geometry briefly, but always clear if the viewport never reports back.
      blurTimer = window.setTimeout(() => { blurTimer = null; measure(); }, BLUR_GRACE_MS);
    };

    document.addEventListener("focusin", focusIn);
    thread.addEventListener("focusout", focusOut);
    window.addEventListener("resize", measure);
    window.addEventListener("focus", measure);
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    measure();
    return () => {
      document.removeEventListener("focusin", focusIn);
      thread.removeEventListener("focusout", focusOut);
      window.removeEventListener("resize", measure);
      window.removeEventListener("focus", measure);
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
      clear();
    };
  }, [threadRef, enabled, conversationKey]);
}
