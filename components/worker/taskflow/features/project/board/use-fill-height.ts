"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Gives an element a definite height: whatever is left of its nearest
 * scroll container (or the viewport) below the element's top edge.
 *
 * Board and timeline need this so their inner panes scroll instead of the
 * page. The height is written straight to the DOM in a layout effect and
 * refreshed on resize; no React state is involved.
 */
export function useFillHeight(ref: RefObject<HTMLElement | null>, options?: { minHeight?: number; revision?: unknown }): void {
  const minHeight = options?.minHeight ?? 360;
  const revision = options?.revision;

  useLayoutEffect(() => {
    // `revision` only exists to re-measure when the caller's chrome changes (e.g. a banner appears).
    void revision;
    const el = ref.current;
    if (!el) return;
    const scroller = findScrollParent(el);

    const update = () => {
      const elTop = el.getBoundingClientRect().top;
      const containerTop = scroller ? scroller.getBoundingClientRect().top : 0;
      const scrollTop = scroller ? scroller.scrollTop : window.scrollY;
      const containerHeight = scroller ? scroller.clientHeight : window.innerHeight;
      const offsetInContent = elTop - containerTop + scrollTop;
      el.style.height = `${Math.max(minHeight, Math.floor(containerHeight - offsetInContent))}px`;
    };

    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(scroller ?? document.documentElement);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      el.style.height = "";
    };
  }, [ref, minHeight, revision]);
}

function findScrollParent(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
    node = node.parentElement;
  }
  return null;
}
