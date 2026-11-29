/** Reading and writing spreadsheet content on the system clipboard. */
import { parseTsv, toTsv } from "../utils/grid";
import { key, MAX_COLS, MAX_ROWS, type Block, type CellStyle } from "./model";

export function blockToText(block: Block): string {
  return toTsv(
    Array.from({ length: block.rows }, (_, r) =>
      Array.from({ length: block.cols }, (_, c) => block.cells[key(r, c)]?.v ?? ""),
    ),
  );
}

export function textToBlock(text: string): Block | null {
  const data = parseTsv(text);
  if (!data.length) return null;
  const block: Block = { rows: data.length, cols: Math.max(...data.map((r) => r.length)), cells: {}, merges: [] };
  data.forEach((row, r) => row.forEach((v, c) => v && (block.cells[key(r, c)] = { v })));
  return block;
}

/** CSS colour to #rrggbb; transparent and unknown values are ignored. */
export function hexColor(css: string): string | undefined {
  const value = css.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(value);
  if (!rgb || rgb[4] === "0") return undefined;
  return `#${[1, 2, 3].map((i) => Math.min(255, Number(rgb[i])).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Reads a table copied from Excel or Google Sheets, keeping merged cells and
 * basic formatting. The markup is only parsed, never inserted into the page.
 */
export function htmlToBlock(html: string): Block | null {
  if (!html.includes("<table")) return null;
  const table = new DOMParser().parseFromString(html, "text/html").querySelector("table");
  if (!table) return null;
  const block: Block = { rows: 0, cols: 0, cells: {}, merges: [] };
  const taken = new Set<string>();
  const trs = Array.from(table.rows).slice(0, MAX_ROWS);
  trs.forEach((tr, r) => {
    let c = 0;
    for (const td of Array.from(tr.cells)) {
      while (taken.has(key(r, c))) c++;
      if (c >= MAX_COLS) break;
      const h = Math.max(1, Math.min(td.rowSpan || 1, trs.length - r));
      const w = Math.max(1, Math.min(td.colSpan || 1, MAX_COLS - c));
      for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) taken.add(key(r + i, c + j));
      td.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
      const css = td.style;
      const s: CellStyle = {
        b: css.fontWeight === "bold" || Number(css.fontWeight) >= 600 || !!td.querySelector("b,strong") || undefined,
        i: css.fontStyle === "italic" || undefined,
        bg: hexColor(css.backgroundColor),
        fc: hexColor(css.color),
        ha: ["left", "center", "right"].includes(css.textAlign) ? (css.textAlign as CellStyle["ha"]) : undefined,
        va: ["top", "middle", "bottom"].includes(css.verticalAlign) ? (css.verticalAlign as CellStyle["va"]) : undefined,
      };
      const v = (td.textContent ?? "").replace(/ /g, " ").trim();
      const hasStyle = Object.values(s).some(Boolean);
      if (v || hasStyle) block.cells[key(r, c)] = { v: v || undefined, s: hasStyle ? s : undefined };
      if (h > 1 || w > 1) block.merges.push({ r1: r, c1: c, r2: r + h - 1, c2: c + w - 1 });
      block.cols = Math.max(block.cols, c + w);
      block.rows = Math.max(block.rows, r + h);
      c += w;
    }
  });
  return block.rows && block.cols ? block : null;
}
