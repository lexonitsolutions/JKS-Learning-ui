"use client";

import { useEffect, useState, type RefObject } from "react";
import dynamic from "next/dynamic";
import type { SceneLayout } from "./hero-character-scene";
import { webglAvailable } from "./webgl-support";

// three.js and the scene are fetched only after the hero has painted.
const Scene = dynamic(() => import("./hero-character-scene"), { ssr: false, loading: () => null });

interface Placement extends SceneLayout {
  left: number;
  top: number;
}

/**
 * Finds the end of the headline's first line and builds a canvas that reaches
 * from just left of it to the right edge of the hero, so the character can walk
 * in from off screen and sit on the last letter. Recomputed on resize.
 */
function measure(section: HTMLElement, heading: HTMLElement): Placement | null {
  const sec = section.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(heading);
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
  range.detach?.();
  if (!rects.length) return null;
  const firstTop = Math.min(...rects.map((r) => r.top));
  const line = rects.filter((r) => Math.abs(r.top - firstTop) < 6);
  const lineRight = Math.max(...line.map((r) => r.right));
  const fontSize = parseFloat(getComputedStyle(heading).fontSize) || 32;
  const capTop = firstTop + fontSize * 0.22; // top of the capital letters

  // Size from the headline; the seated character (about 0.85 units above the
  // letters) must stay inside the hero, below the site header.
  const seatFor = (u: number) => Math.min(lineRight - u * 0.1, sec.right - u * 0.45);
  const room = capTop - sec.top - 6;
  let unit = Math.max(30, Math.min(fontSize * 1.45, 96, room / 0.85));
  unit = Math.round(unit);
  const seatX = seatFor(unit);

  // With room beside the line, walk in on its baseline and hop up; otherwise
  // walk in along the top of the letters.
  const besideRoom = sec.right - lineRight;
  const walkDrop = besideRoom > unit * 1.4 ? fontSize * 0.74 : 0;
  const left = Math.max(sec.left, seatX - unit * 1.1);
  const top = capTop - unit * 1.55;
  const width = Math.round(sec.right - left);
  const height = Math.round(capTop + Math.max(walkDrop, unit * 0.45) + unit * 0.25 - top);
  if (width < unit * 1.5 || height < unit) return null;
  return {
    left: Math.round(left - sec.left),
    top: Math.round(top - sec.top),
    width,
    height,
    anchorX: seatX - left,
    anchorY: capTop - top,
    unit,
    walkDrop,
  };
}

export function HeroCharacter({
  sectionRef,
  headingRef,
}: {
  sectionRef: RefObject<HTMLElement | null>;
  headingRef: RefObject<HTMLElement | null>;
}) {
  const [enabled, setEnabled] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [place, setPlace] = useState<Placement | null>(null);
  const [active, setActive] = useState(true);
  const [shown, setShown] = useState(false);

  // Decide once whether to load at all; wait for the headline's own entrance and an idle moment.
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || !webglAvailable()) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the user's motion preference after mount
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let idle = 0;
    const timer = window.setTimeout(() => {
      if (w.requestIdleCallback) idle = w.requestIdleCallback(() => setEnabled(true), { timeout: 1500 });
      else setEnabled(true);
    }, 900);
    return () => {
      mq.removeEventListener("change", onChange);
      window.clearTimeout(timer);
      if (idle && w.cancelIdleCallback) w.cancelIdleCallback(idle);
    };
  }, []);

  // Position on the headline, and keep it there as the layout changes.
  useEffect(() => {
    if (!enabled) return;
    const section = sectionRef.current;
    const heading = headingRef.current;
    if (!section || !heading) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = measure(section, heading);
        setPlace((prev) =>
          prev && next && Object.keys(next).every((k) => Math.abs((prev as never)[k] - (next as never)[k]) < 0.5) ? prev : next,
        );
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(section);
    ro.observe(heading);
    window.addEventListener("resize", update);
    void document.fonts?.ready.then(update);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [enabled, sectionRef, headingRef]);

  // Stop rendering while the hero is scrolled away or the tab is hidden.
  useEffect(() => {
    if (!enabled) return;
    const section = sectionRef.current;
    if (!section) return;
    let visible = true;
    const sync = () => setActive(visible && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(section);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [enabled, sectionRef]);

  if (!enabled || !place) return null;
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute z-30 transition-opacity duration-500 ${shown ? "opacity-100" : "opacity-0"}`}
      style={{ left: place.left, top: place.top, width: place.width, height: place.height }}
    >
      <Scene layout={place} reduced={reduced} active={active} onReady={() => setShown(true)} />
    </div>
  );
}
