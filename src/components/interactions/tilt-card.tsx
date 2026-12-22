"use client";

import { useRef } from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "framer-motion";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

const MAX_TILT_DEG = 6;

// Gentle 3D tilt toward the cursor, with a spotlight and a glowing edge that
// follow the pointer. Desktop/mouse only: touch devices and
// prefers-reduced-motion get the plain card.
export function TiltCard({
  children,
  className,
  rounded = "rounded-2xl",
  glow = true,
}: {
  children: React.ReactNode;
  className?: string;
  /** Corner radius of the card inside, so the light matches its shape. */
  rounded?: string;
  /** Glowing edge that follows the cursor. */
  glow?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  const rotateXValue = useMotionValue(0);
  const rotateYValue = useMotionValue(0);
  const rotateX = useSpring(rotateXValue, { stiffness: 300, damping: 25 });
  const rotateY = useSpring(rotateYValue, { stiffness: 300, damping: 25 });
  const scale = useSpring(1, { stiffness: 300, damping: 25 });
  const lightX = useMotionValue(50);
  const lightY = useMotionValue(0);
  const lightOpacity = useSpring(0, { stiffness: 200, damping: 30 });
  const sheen = useMotionTemplate`radial-gradient(420px circle at ${lightX}% ${lightY}%, rgba(255,255,255,0.18), transparent 55%)`;
  const edge = useMotionTemplate`radial-gradient(260px circle at ${lightX}% ${lightY}%, rgba(30,94,255,0.75), rgba(139,92,246,0.35) 45%, transparent 70%)`;

  if (reducedMotion) return <div className={className}>{children}</div>;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rotateYValue.set((px - 0.5) * MAX_TILT_DEG * 2);
    rotateXValue.set(-(py - 0.5) * MAX_TILT_DEG * 2);
    lightX.set(px * 100);
    lightY.set(py * 100);
    lightOpacity.set(1);
    scale.set(1.02);
  };

  const handlePointerLeave = () => {
    rotateXValue.set(0);
    rotateYValue.set(0);
    lightOpacity.set(0);
    scale.set(1);
  };

  return (
    <motion.div
      ref={ref}
      className={`relative ${className ?? ""}`}
      style={{ rotateX, rotateY, scale, transformPerspective: 800 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {glow ? (
        // A 1px ring lit only where the cursor is: the mask keeps just the border.
        <motion.div
          aria-hidden
          className={`pointer-events-none absolute -inset-px z-10 ${rounded}`}
          style={{
            background: edge,
            opacity: lightOpacity,
            padding: 1,
            WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        />
      ) : null}
      {children}
      <motion.div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-10 ${rounded}`}
        style={{ background: sheen, opacity: lightOpacity }}
      />
    </motion.div>
  );
}
