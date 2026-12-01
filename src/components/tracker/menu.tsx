"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

export const TOOL_BTN =
  "inline-flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center gap-0.5 rounded-md px-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-200 dark:hover:bg-slate-700";
export const TOOL_ON = "!bg-[#d3e3fd] !text-[#0b57d0] dark:!bg-blue-900/60 dark:!text-blue-200";

interface ToolButtonProps {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

/** A toolbar button. It never steals focus from the cell being worked on. */
export function ToolButton({ label, onClick, active, disabled, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`${TOOL_BTN} ${active ? TOOL_ON : ""}`}
    >
      {children}
    </button>
  );
}

export const Divider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-slate-300 dark:bg-slate-600" />;

interface MenuProps {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  active?: boolean;
  className?: string;
  /** Open above the trigger (used along the bottom edge). */
  up?: boolean;
  caret?: boolean;
}

/** A button with a drop-down panel that closes on outside click or Escape. */
export function Menu({ label, trigger, children, active, className = "", up, caret = true }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setShift(0);
          setOpen(!open);
        }}
        className={`${TOOL_BTN} ${active || open ? TOOL_ON : ""} ${className}`}
      >
        {trigger}
        {caret && <ChevronDown className="h-3 w-3 opacity-60" />}
      </button>
      {open && (
        <div
          role="menu"
          // Nudged back inside the window when it would overflow the right edge.
          ref={(el) => {
            if (!el || shift) return;
            const over = el.getBoundingClientRect().right - window.innerWidth + 8;
            if (over > 0) setShift(over);
          }}
          style={{ marginLeft: -shift }}
          className={`absolute left-0 z-[60] max-h-80 min-w-40 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800 ${
            up ? "bottom-full mb-1" : "top-full mt-1"
          }`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

interface ItemProps {
  onClick: () => void;
  children: ReactNode;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
}

export function MenuItem({ onClick, children, checked, disabled, danger }: ItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-xs font-medium hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-slate-700 ${
        danger ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-200"
      }`}
    >
      {checked !== undefined && <Check className={`h-3.5 w-3.5 ${checked ? "" : "invisible"}`} />}
      {children}
    </button>
  );
}

const SWATCHES = [
  "#000000", "#434343", "#666666", "#999999", "#b7b7b7", "#cccccc", "#d9d9d9", "#efefef", "#f3f3f3", "#ffffff",
  "#980000", "#ff0000", "#ff9900", "#ffff00", "#00ff00", "#00ffff", "#4a86e8", "#0000ff", "#9900ff", "#ff00ff",
  "#f4cccc", "#fce5cd", "#fff2cc", "#d9ead3", "#d0e0e3", "#c9daf8", "#cfe2f3", "#d9d2e9", "#ead1dc", "#e6b8af",
  "#cc0000", "#e69138", "#f1c232", "#6aa84f", "#45818e", "#3c78d8", "#3d85c6", "#674ea7", "#a64d79", "#a61c00",
];

export function ColorPicker({ onPick, clearLabel }: { onPick: (color: string | undefined) => void; clearLabel: string }) {
  return (
    <div className="w-56 p-1">
      <MenuItem onClick={() => onPick(undefined)}>{clearLabel}</MenuItem>
      <div className="mt-1 grid grid-cols-10 gap-0.5">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={`Colour ${c}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(c)}
            style={{ backgroundColor: c }}
            className="h-5 w-5 cursor-pointer rounded-sm border border-slate-300 hover:scale-110 dark:border-slate-600"
          />
        ))}
      </div>
      <label className="mt-2 flex items-center justify-between gap-2 px-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        Custom colour
        <input type="color" onChange={(e) => onPick(e.target.value)} className="h-6 w-10 cursor-pointer" />
      </label>
    </div>
  );
}
