"use client";

import { useEffect, useRef, type RefObject } from "react";

function scrollOffsetAbove(element: HTMLElement): number {
  let total = window.scrollY || 0;
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") total += node.scrollTop;
    node = node.parentElement;
  }
  return total;
}

function fit(element: HTMLElement): void {
  const top = element.getBoundingClientRect().top + scrollOffsetAbove(element);
  element.style.height = `calc(100dvh - ${Math.max(0, Math.round(top))}px)`;
}

/**
 * Sizes the element to fill the viewport below its own top edge, so the
 * list becomes its own scroll container (sticky column header + horizontal
 * scrolling inside the view) regardless of how the page shell is laid out.
 * Re-measures after every render (banners above the view may appear) and on
 * viewport resize.
 */
export function useFillViewport<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (ref.current) fit(ref.current);
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onResize = () => fit(element);
    window.addEventListener("resize", onResize);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    observer?.observe(document.documentElement);
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, []);

  return ref;
}
