"use client";

import { useCallback, useEffect, useEffectEvent, useRef } from "react";

/**
 * Asks before the student walks away from something unfinished: the browser's
 * Back button, any link on the page, and closing or refreshing the tab (there
 * the browser shows its own question). `onAttempt` gets the page the student
 * wanted, or null for "back". Call the returned function once they may go, with
 * true when they stay on the same page.
 */
export function useLeaveGuard(active: boolean, onAttempt: (href: string | null) => void) {
  const released = useRef(false);
  /** An extra history entry, so that Back does not leave the page at once. */
  const padded = useRef(false);
  const ask = useEffectEvent(onAttempt);

  useEffect(() => {
    if (!active) return;
    if (!padded.current) {
      padded.current = true;
      window.history.pushState(null, "", window.location.href);
    }
    const onBack = () => {
      if (released.current) return;
      window.history.pushState(null, "", window.location.href);
      ask(null);
    };
    const onClick = (e: MouseEvent) => {
      if (released.current || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      ask(url.pathname === window.location.pathname ? null : url.pathname + url.search + url.hash);
    };
    const onClose = (e: BeforeUnloadEvent) => {
      if (!released.current) e.preventDefault();
    };
    window.addEventListener("popstate", onBack);
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onClose);
    return () => {
      window.removeEventListener("popstate", onBack);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onClose);
    };
  }, [active]);

  return useCallback((stayingOnPage: boolean) => {
    released.current = true;
    // Going back while another page is opening would cancel that page.
    if (stayingOnPage && padded.current) window.history.back();
    padded.current = false;
  }, []);
}
