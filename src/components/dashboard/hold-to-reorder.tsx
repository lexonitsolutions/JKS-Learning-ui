"use client";

import { useRef, useState, type ReactNode } from "react";
import { Reorder, useDragControls } from "framer-motion";

const HOLD_MS = 320;
const MOVE_TOLERANCE = 6;

/**
 * One sidebar entry that can be reordered by pressing and holding it, then
 * dragging up or down. A normal click still follows the link; moving the
 * pointer before the hold completes cancels the drag (so scrolling and quick
 * clicks behave as before).
 */
export function HoldToReorder({
  value,
  onCommit,
  className = "",
  children,
}: {
  value: string;
  onCommit: () => void;
  className?: string;
  children: ReactNode;
}) {
  const controls = useDragControls();
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [lifted, setLifted] = useState(false);

  const cancel = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };

  return (
    <Reorder.Item
      as="div"
      value={value}
      dragListener={false}
      dragControls={controls}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        dragged.current = false;
        const native = e.nativeEvent;
        start.current = { x: e.clientX, y: e.clientY };
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          dragged.current = true;
          setLifted(true);
          controls.start(native);
        }, HOLD_MS);
      }}
      onPointerMove={(e) => {
        if (!start.current || dragged.current) return;
        if (Math.abs(e.clientX - start.current.x) > MOVE_TOLERANCE || Math.abs(e.clientY - start.current.y) > MOVE_TOLERANCE) cancel();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onDragEnd={() => {
        cancel();
        setLifted(false);
        onCommit();
      }}
      // A drag must not also follow the link it started on.
      onClickCapture={(e) => {
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
          dragged.current = false;
        }
      }}
      onContextMenu={(e) => {
        if (lifted) e.preventDefault();
      }}
      whileDrag={{ scale: 1.04, zIndex: 50 }}
      transition={{ type: "spring", stiffness: 520, damping: 38 }}
      className={`relative w-full select-none [-webkit-touch-callout:none] ${
        lifted ? "cursor-grabbing rounded-xl shadow-[0_12px_28px_-8px_rgba(11,31,58,0.35)] ring-1 ring-[#1E5EFF]/30" : ""
      } ${className}`}
    >
      {children}
    </Reorder.Item>
  );
}
