"use client";

import { createContext, forwardRef, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type AnchorHTMLAttributes, type ReactNode } from "react";

const HOME = "/home";
const RouterContext = createContext<{ href: string; push: (href: string) => void; replace: (href: string) => void } | null>(null);

function normalize(href: string): string {
  const clean = href.replace(/^#/, "");
  if (!clean.startsWith("/") || clean.startsWith("//")) return HOME;
  const path = clean.split(/[?#]/)[0];
  const suffix = clean.slice(path.length);
  if (path === "/my-tasks") return `/my-tasks/list${suffix}`;
  if (/^\/projects\/[^/]+$/.test(path)) return `${path}/list${suffix}`;
  return clean;
}

function readRoute(): string {
  return normalize(window.location.hash.slice(1));
}

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("worker:navigate", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("worker:navigate", callback);
  };
}

/** All feature navigation stays inside the worker iframe's fragment. */
export function WorkerRouter({ children }: { children: ReactNode }) {
  const href = useSyncExternalStore(subscribe, readRoute, () => HOME);
  useEffect(() => {
    const fragment = href.split("#")[1];
    const frame = requestAnimationFrame(() => {
      if (fragment) document.getElementById(fragment)?.scrollIntoView({ block: "start" });
      else document.querySelector(".worker-main")?.scrollTo({ top: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [href]);
  const navigate = useCallback((next: string, replace: boolean) => {
    if (next.startsWith("#") && !next.startsWith("#/")) {
      document.getElementById(next.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const route = normalize(next);
    const url = `${window.location.pathname}${window.location.search}#${route}`;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    window.dispatchEvent(new Event("worker:navigate"));
  }, []);
  const value = useMemo(() => ({ href, push: (next: string) => navigate(next, false), replace: (next: string) => navigate(next, true) }), [href, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

function useNavigation() {
  const context = useContext(RouterContext);
  if (!context) throw new Error("Worker navigation requires WorkerRouter");
  return context;
}

export function usePathname() {
  return useNavigation().href.split(/[?#]/)[0];
}

export function useSearchParams() {
  const { href } = useNavigation();
  return useMemo(() => new URLSearchParams(href.split("?")[1]?.split("#")[0] ?? ""), [href]);
}

export function useRouter() {
  const { push, replace } = useNavigation();
  return useMemo(() => ({ push, replace, back: () => window.history.back(), forward: () => window.history.forward(), refresh: () => window.dispatchEvent(new Event("worker:navigate")), prefetch: () => undefined }), [push, replace]);
}

export function workerHref(path: string) {
  if (typeof window === "undefined") return `/worker#${normalize(path)}`;
  return `${window.location.origin}${window.location.pathname}${window.location.search}#${normalize(path)}`;
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
}

const Link = forwardRef<HTMLAnchorElement, LinkProps>(function WorkerLink({ href, onClick, replace, prefetch: _prefetch, scroll: _scroll, target, children, ...props }, ref) {
  void _prefetch; void _scroll;
  const router = useRouter();
  const internal = href.startsWith("/") && !href.startsWith("//");
  const anchor = href.startsWith("#") && !href.startsWith("#/");
  return <a {...props} ref={ref} href={internal ? `#${href}` : href} target={target} onClick={(event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (target && target !== "_self")) return;
    if (!internal && !anchor) return;
    event.preventDefault();
    if (replace) router.replace(href);
    else router.push(href);
  }}>{children}</a>;
});

export default Link;
