"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { NavSceneLayout } from "./nav-character-scene";
import { prefersSaveData, webglAvailable } from "./webgl-support";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

// three.js and the scene are fetched only once the page is idle.
const Scene = dynamic(() => import("./nav-character-scene"), { ssr: false, loading: () => null });

interface Placement extends NavSceneLayout {
  left: number;
  top: number;
}

/** Sized from the label's font, so it fits both the lg and xl nav text sizes. */
function measure(link: HTMLElement): Placement | null {
  const rect = link.getBoundingClientRect();
  const fontSize = parseFloat(getComputedStyle(link).fontSize) || 14;
  if (!rect.width) return null;
  const unit = Math.round(fontSize * 3.4);
  const width = Math.round(unit * 1.75);
  const height = Math.round(unit * 0.95);
  const surfaceY = Math.round(unit * 0.68);
  // top edge of the letters inside the link box
  const capTop = (rect.height - fontSize) / 2 + fontSize * 0.2;
  return { unit, width, height, surfaceY, anchorX: Math.round(unit * 0.62), left: Math.round(-unit * 0.12), top: Math.round(capTop - surfaceY) };
}

/**
 * A small 3D student lounging on top of the "AI Mock Interview" nav label.
 * Render it inside the (relatively positioned) link. Nothing is shown on
 * screens without the desktop nav, without WebGL, or with data saver on.
 */
export function NavMockCharacter() {
  const holder = useRef<HTMLSpanElement>(null);
  const excited = useRef(false);
  const [enabled, setEnabled] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);

  // load after the page has settled, on desktop-nav widths only
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    if (prefersSaveData() || !webglAvailable()) return;
    let timer = 0;
    let idle = 0;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const arm = () => {
      if (!desktop.matches) return;
      timer = window.setTimeout(() => {
        if (w.requestIdleCallback) idle = w.requestIdleCallback(() => setEnabled(true), { timeout: 2000 });
        else setEnabled(true);
      }, 1200);
    };
    arm();
    const onDesktop = () => {
      if (desktop.matches) arm();
    };
    desktop.addEventListener("change", onDesktop);
    return () => {
      desktop.removeEventListener("change", onDesktop);
      window.clearTimeout(timer);
      if (idle && w.cancelIdleCallback) w.cancelIdleCallback(idle);
    };
  }, []);

  // size from the link, and wake up while the link is hovered or focused
  useEffect(() => {
    const link = holder.current?.parentElement;
    if (!enabled || !link) return;
    const update = () => setPlacement(measure(link));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(link);
    document.fonts?.ready.then(update).catch(() => {});
    const on = () => (excited.current = true);
    const off = () => (excited.current = false);
    link.addEventListener("pointerenter", on);
    link.addEventListener("pointerleave", off);
    link.addEventListener("focus", on);
    link.addEventListener("blur", off);
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      ro.disconnect();
      link.removeEventListener("pointerenter", on);
      link.removeEventListener("pointerleave", off);
      link.removeEventListener("focus", on);
      link.removeEventListener("blur", off);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [enabled]);

  return (
    <span ref={holder} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 hidden select-none lg:block">
      {enabled && placement ? (
        <span
          className="absolute block transition-opacity duration-300 dark:[filter:drop-shadow(0_0_6px_rgba(96,165,250,0.25))]"
          style={{ left: placement.left, top: placement.top, width: placement.width, height: placement.height, opacity: ready ? 1 : 0 }}
        >
          <Scene layout={placement} reduced={reduced} active={visible} excitedRef={excited} onReady={() => setReady(true)} />
        </span>
      ) : null}
    </span>
  );
}
