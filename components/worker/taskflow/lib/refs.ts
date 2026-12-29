import type { ReactElement, Ref, RefObject } from "react";

/**
 * Assigns a DOM node to a callback or object ref. Used by primitives that
 * clone their trigger element and must keep the consumer's ref working.
 */
export function assignRef<T>(ref: Ref<T> | undefined, node: T | null): void {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(node);
    return;
  }
  (ref as { current: T | null }).current = node;
}

/**
 * Builds a callback ref that stores the node in `target` and also forwards
 * it to the cloned element's own `ref` prop (if any).
 */
export function composeElementRef<T>(element: ReactElement<{ ref?: Ref<T> }>, target: RefObject<T | null>): (node: T | null) => void {
  return (node) => {
    (target as { current: T | null }).current = node;
    assignRef(element.props.ref, node);
  };
}
