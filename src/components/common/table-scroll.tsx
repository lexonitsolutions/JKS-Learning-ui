"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Scroll container for wide data tables (see `.table-scroll` in globals.css).
 *
 * Sticky key columns (`.sticky-l` / `.sticky-r`) blend into the table while
 * nothing is hidden behind them. A soft edge shadow fades in only once rows
 * actually slide under a pinned column, so the table never looks split into
 * separate panels.
 */
export function TableScroll({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = el.scrollWidth - el.clientWidth;
      el.dataset.scrolledLeft = el.scrollLeft > 1 ? "true" : "false";
      el.dataset.scrolledRight = el.scrollLeft < max - 1 ? "true" : "false";
      el.dataset.scrolledTop = el.scrollTop > 1 ? "true" : "false";
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", schedule);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className={`table-scroll scrollbar-subtle ${className}`.trim()}>
      {children}
    </div>
  );
}
