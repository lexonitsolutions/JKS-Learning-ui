/** How a stored cell looks on screen and on paper. */
import type { CSSProperties } from "react";
import { DEFAULT_FONT_SIZE, type Cell, type CellStyle } from "./model";
import { toNumber, type Value } from "./formula";

export function displayText(cell: Cell | undefined, value: Value): string {
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  const style = cell?.s;
  const nf = style?.nf;
  const dp = style?.dp;
  if (nf !== "text" && (nf || dp !== undefined || typeof value === "number")) {
    const n = typeof value === "number" ? value : toNumber(value);
    if (n !== null) {
      const digits = (d: number) => ({ minimumFractionDigits: d, maximumFractionDigits: d });
      if (nf === "currency") return `₹${n.toLocaleString("en-IN", digits(dp ?? 2))}`;
      if (nf === "percent") return `${(n * 100).toLocaleString("en-IN", digits(dp ?? 0))}%`;
      if (nf === "number" || dp !== undefined) return n.toLocaleString("en-IN", digits(dp ?? 2));
      // A computed result is shown without floating point noise.
      if (typeof value === "number") return String(+n.toFixed(10));
    }
  }
  if (nf === "date") {
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
    if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  }
  return String(value);
}

/** Alignment applied when the user has not chosen one: numbers go right. */
export const defaultAlign = (value: Value, style?: CellStyle) =>
  style?.nf !== "text" && (typeof value === "number" || (typeof value === "string" && toNumber(value) !== null))
    ? "right"
    : "left";

const FONT_STACK: Record<string, string> = {
  Calibri: "Calibri, Carlito, 'Segoe UI', sans-serif",
  Arial: "Arial, Helvetica, sans-serif",
  "Times New Roman": "'Times New Roman', Times, serif",
  "Courier New": "'Courier New', Courier, monospace",
  Georgia: "Georgia, serif",
  Verdana: "Verdana, Geneva, sans-serif",
};

export function cellCss(style: CellStyle | undefined): CSSProperties {
  const s = style ?? {};
  const border = (c?: string) => (c ? `1px solid ${c}` : undefined);
  return {
    fontFamily: FONT_STACK[s.ff ?? "Calibri"],
    fontSize: `${(s.fs ?? DEFAULT_FONT_SIZE) * 1.333}px`,
    fontWeight: s.b ? 700 : undefined,
    fontStyle: s.i ? "italic" : undefined,
    textDecoration: [s.u && "underline", s.s && "line-through"].filter(Boolean).join(" ") || undefined,
    color: s.fc,
    backgroundColor: s.bg,
    textAlign: s.ha,
    verticalAlign: s.va ?? "bottom",
    borderTop: border(s.bt),
    borderRight: border(s.br),
    borderBottom: border(s.bb),
    borderLeft: border(s.bl),
  };
}

export function textCss(style: CellStyle | undefined): CSSProperties {
  const s = style ?? {};
  const wrap = s.wrap !== "clip";
  const rotated: CSSProperties =
    s.rot === 90 || s.rot === -90
      ? { writingMode: "vertical-rl", transform: s.rot === 90 ? "rotate(180deg)" : undefined, display: "inline-block" }
      : s.rot
        ? { transform: `rotate(${-s.rot}deg)`, display: "inline-block" }
        : {};
  return {
    whiteSpace: wrap ? "pre-wrap" : "pre",
    overflowWrap: wrap ? "anywhere" : undefined,
    overflow: wrap ? undefined : "hidden",
    ...rotated,
  };
}
