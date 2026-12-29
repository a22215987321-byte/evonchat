"use client";

import { useCallback, useLayoutEffect, useState, type RefObject } from "react";

export type Placement = "bottom-start" | "bottom-end" | "top-start" | "top-end" | "right-start" | "left-start";

export interface FloatingPosition {
  top: number;
  left: number;
  maxHeight: number;
  placement: Placement;
  /** Width of the anchor element, for "match trigger width" layouts. */
  anchorWidth: number;
}

const GAP = 4;
const VIEWPORT_PADDING = 8;

/**
 * Positions a fixed-position floating element next to an anchor, flipping
 * vertically when there is not enough room. Recomputes on scroll/resize.
 * Returns `null` while closed or until both elements are mounted.
 */
export function useFloating(
  anchorRef: RefObject<HTMLElement | null>,
  floatingRef: RefObject<HTMLElement | null>,
  open: boolean,
  placement: Placement = "bottom-start",
  offset = GAP,
): FloatingPosition | null {
  const [position, setPosition] = useState<FloatingPosition | null>(null);

  const update = useCallback(() => {
    const anchor = anchorRef.current;
    const floating = floatingRef.current;
    if (!anchor || !floating) return;
    const a = anchor.getBoundingClientRect();
    const f = floating.getBoundingClientRect();
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;

    let resolved: Placement = placement;
    const spaceBelow = vh - a.bottom - VIEWPORT_PADDING;
    const spaceAbove = a.top - VIEWPORT_PADDING;
    if (placement.startsWith("bottom") && f.height > spaceBelow && spaceAbove > spaceBelow) {
      resolved = placement === "bottom-start" ? "top-start" : "top-end";
    } else if (placement.startsWith("top") && f.height > spaceAbove && spaceBelow > spaceAbove) {
      resolved = placement === "top-start" ? "bottom-start" : "bottom-end";
    }

    let top = 0;
    let left = 0;
    switch (resolved) {
      case "bottom-start":
        top = a.bottom + offset;
        left = a.left;
        break;
      case "bottom-end":
        top = a.bottom + offset;
        left = a.right - f.width;
        break;
      case "top-start":
        top = a.top - offset - f.height;
        left = a.left;
        break;
      case "top-end":
        top = a.top - offset - f.height;
        left = a.right - f.width;
        break;
      case "right-start":
        top = a.top;
        left = a.right + offset;
        break;
      case "left-start":
        top = a.top;
        left = a.left - offset - f.width;
        break;
    }
    left = Math.max(VIEWPORT_PADDING, Math.min(left, vw - f.width - VIEWPORT_PADDING));
    top = Math.max(VIEWPORT_PADDING, Math.min(top, vh - Math.min(f.height, vh - VIEWPORT_PADDING * 2) - VIEWPORT_PADDING));
    const maxHeight = Math.max(32, vh - top - VIEWPORT_PADDING);
    const next: FloatingPosition = { top, left, maxHeight, placement: resolved, anchorWidth: Math.min(a.width, vw - VIEWPORT_PADDING * 2) };
    setPosition((prev) =>
      prev &&
      prev.top === next.top &&
      prev.left === next.left &&
      prev.maxHeight === next.maxHeight &&
      prev.placement === next.placement &&
      prev.anchorWidth === next.anchorWidth
        ? prev
        : next,
    );
  }, [anchorRef, floatingRef, placement, offset]);

  useLayoutEffect(() => {
    if (!open) return;
    update();
    const raf = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [open, update]);

  return open ? position : null;
}
