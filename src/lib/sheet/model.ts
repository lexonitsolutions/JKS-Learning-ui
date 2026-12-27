/**
 * The tracker workbook and every pure operation on it. Mirrors the backend rules
 * (student-tracker/tracker-rules.ts), which validate on save.
 */
import { shiftFormula } from "./formula";

export const MAX_SHEETS = 20;
export const MAX_ROWS = 2000;
export const MAX_COLS = 60;
export const MAX_CELL_CHARS = 4000;
export const MAX_CHARTS = 10;
export const DEFAULT_ROWS = 100;
export const DEFAULT_COLS = 12;
export const DEFAULT_WIDTH = 120;
export const DEFAULT_HEIGHT = 24;
export const DEFAULT_FONT_SIZE = 10;
export const FONT_FAMILIES = ["Calibri", "Arial", "Times New Roman", "Courier New", "Georgia", "Verdana"];

export type NumberFormat = "number" | "currency" | "percent" | "date" | "text";

export interface CellStyle {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  /** Font family, size (points), text colour and fill colour. */
  ff?: string;
  fs?: number;
  fc?: string;
  bg?: string;
  ha?: "left" | "center" | "right";
  va?: "top" | "middle" | "bottom";
  wrap?: "wrap" | "clip";
  rot?: number;
  nf?: NumberFormat;
  dp?: number;
  /** Border colours per edge. */
  bt?: string;
  br?: string;
  bb?: string;
  bl?: string;
}

export interface Cell {
  v?: string;
  s?: CellStyle;
  link?: string;
  note?: string;
}

export interface Range {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface Chart {
  id: string;
  type: "bar" | "line" | "pie";
  title: string;
  range: Range;
}

export interface Sheet {
  id: string;
  name: string;
  rows: number;
  cols: number;
  /** Keyed "row,column", both zero based. */
  cells: Record<string, Cell>;
  colWidths: Record<string, number>;
  rowHeights: Record<string, number>;
  merges: Range[];
  frozenRows: number;
  frozenCols: number;
  charts: Chart[];
}

export interface Workbook {
  sheets: Sheet[];
}

export const newId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function blankSheet(name: string): Sheet {
  return {
    id: newId("s"),
    name,
    rows: DEFAULT_ROWS,
    cols: DEFAULT_COLS,
    cells: {},
    colWidths: {},
    rowHeights: {},
    merges: [],
    frozenRows: 0,
    frozenCols: 0,
    charts: [],
  };
}

export const key = (r: number, c: number) => `${r},${c}`;
export const parseKey = (k: string) => k.split(",").map(Number) as [number, number];
export const cellAt = (sheet: Sheet, r: number, c: number): Cell | undefined => sheet.cells[key(r, c)];

export const rangeOf = (a: { r: number; c: number }, b: { r: number; c: number }): Range => ({
  r1: Math.min(a.r, b.r),
  c1: Math.min(a.c, b.c),
  r2: Math.max(a.r, b.r),
  c2: Math.max(a.c, b.c),
});
export const contains = (g: Range, r: number, c: number) => r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2;
export const intersects = (a: Range, b: Range) => a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2;
export const isSingle = (g: Range) => g.r1 === g.r2 && g.c1 === g.c2;
export const mergeAt = (sheet: Sheet, r: number, c: number) => sheet.merges.find((m) => contains(m, r, c));

/** Grows a selection until it fully covers every merged area it touches. */
export function expandToMerges(sheet: Sheet, range: Range): Range {
  const out = { ...range };
  for (let grew = true; grew; ) {
    grew = false;
    for (const m of sheet.merges) {
      if (!intersects(m, out)) continue;
      if (m.r1 < out.r1) [out.r1, grew] = [m.r1, true];
      if (m.c1 < out.c1) [out.c1, grew] = [m.c1, true];
      if (m.r2 > out.r2) [out.r2, grew] = [m.r2, true];
      if (m.c2 > out.c2) [out.c2, grew] = [m.c2, true];
    }
  }
  return out;
}

const isEmpty = (cell: Cell) => !cell.v && !cell.link && !cell.note && !cell.s;

/** Drops unset properties so empty cells do not accumulate. */
function tidy(cell: Cell): Cell | null {
  const out: Cell = {};
  if (cell.v) out.v = cell.v.slice(0, MAX_CELL_CHARS);
  if (cell.link) out.link = cell.link;
  if (cell.note) out.note = cell.note;
  if (cell.s) {
    const s = Object.fromEntries(Object.entries(cell.s).filter(([, v]) => v !== undefined && v !== false)) as CellStyle;
    if (Object.keys(s).length) out.s = s;
  }
  return isEmpty(out) ? null : out;
}

/** Applies a change to every cell of a range. */
export function updateRange(sheet: Sheet, range: Range, change: (cell: Cell, r: number, c: number) => Cell): Sheet {
  const cells = { ...sheet.cells };
  for (let r = range.r1; r <= range.r2; r++) {
    for (let c = range.c1; c <= range.c2; c++) {
      const next = tidy(change(cells[key(r, c)] ?? {}, r, c));
      if (next) cells[key(r, c)] = next;
      else delete cells[key(r, c)];
    }
  }
  return { ...sheet, cells };
}

export const setValue = (sheet: Sheet, r: number, c: number, v: string) =>
  updateRange(sheet, { r1: r, c1: c, r2: r, c2: c }, (cell) => ({ ...cell, v }));

/**
 * Whether new input goes after a box's text instead of replacing it. Words are
 * continued so a sentence is never lost; numbers, dates and formulas are
 * replaced, because adding a digit to them would silently make a wrong value.
 */
export const continuesText = (v: string | undefined): v is string => !!v && !v.startsWith("=") && /\p{L}/u.test(v);

/** Adds pasted text after existing text, on a new line when it has several lines. */
export const joinText = (old: string, added: string) =>
  /\s$/.test(old) || /^\s/.test(added) ? old + added : `${old}${added.includes("\n") ? "\n" : " "}${added}`;

export const styleRange = (sheet: Sheet, range: Range, patch: Partial<CellStyle>) =>
  updateRange(sheet, range, (cell) => ({ ...cell, s: { ...cell.s, ...patch } }));

/** Removes contents but keeps formatting, like the Delete key in Excel. */
export const clearValues = (sheet: Sheet, range: Range) =>
  updateRange(sheet, range, (cell) => ({ s: cell.s }));

export type BorderMode = "all" | "outer" | "inner" | "top" | "bottom" | "left" | "right" | "none";

export function applyBorders(sheet: Sheet, range: Range, mode: BorderMode, color: string): Sheet {
  return updateRange(sheet, range, (cell, r, c) => {
    const s: CellStyle = { ...cell.s };
    if (mode === "none") {
      delete s.bt;
      delete s.br;
      delete s.bb;
      delete s.bl;
      return { ...cell, s };
    }
    const edge = { top: r === range.r1, bottom: r === range.r2, left: c === range.c1, right: c === range.c2 };
    const draw = (side: keyof typeof edge) =>
      mode === "all" || (mode === "outer" && edge[side]) || (mode === side && edge[side]);
    if (draw("top") || (mode === "inner" && !edge.top)) s.bt = color;
    if (draw("left") || (mode === "inner" && !edge.left)) s.bl = color;
    if (draw("bottom")) s.bb = color;
    if (draw("right")) s.br = color;
    return { ...cell, s };
  });
}

/* ── Merging ───────────────────────────────────────────────────── */

export type MergeMode = "all" | "vertically" | "horizontally";

/** Values that merging would discard (every filled cell but the first). */
export function mergeLosses(sheet: Sheet, range: Range, mode: MergeMode): number {
  return mergeAreas(range, mode).reduce((n, area) => {
    let filled = 0;
    for (let r = area.r1; r <= area.r2; r++)
      for (let c = area.c1; c <= area.c2; c++) if (cellAt(sheet, r, c)?.v) filled++;
    return n + Math.max(0, filled - 1);
  }, 0);
}

function mergeAreas(range: Range, mode: MergeMode): Range[] {
  if (mode === "all") return isSingle(range) ? [] : [range];
  if (mode === "vertically") {
    if (range.r1 === range.r2) return [];
    return Array.from({ length: range.c2 - range.c1 + 1 }, (_, i) => ({ ...range, c1: range.c1 + i, c2: range.c1 + i }));
  }
  if (range.c1 === range.c2) return [];
  return Array.from({ length: range.r2 - range.r1 + 1 }, (_, i) => ({ ...range, r1: range.r1 + i, r2: range.r1 + i }));
}

export const unmergeRange = (sheet: Sheet, range: Range): Sheet => ({
  ...sheet,
  merges: sheet.merges.filter((m) => !intersects(m, range)),
});

/** Merges cells, keeping the first value found in each merged area. */
export function mergeRange(sheet: Sheet, range: Range, mode: MergeMode = "all"): Sheet {
  const full = expandToMerges(sheet, range);
  const areas = mergeAreas(full, mode);
  if (!areas.length) return sheet;
  let out = unmergeRange(sheet, full);
  for (const area of areas) {
    let keep: Cell | undefined;
    for (let r = area.r1; r <= area.r2 && !keep; r++)
      for (let c = area.c1; c <= area.c2 && !keep; c++) if (cellAt(out, r, c)?.v) keep = cellAt(out, r, c);
    const first = cellAt(out, area.r1, area.c1);
    out = updateRange(out, area, (cell, r, c) =>
      r === area.r1 && c === area.c1
        ? { ...keep, s: { ...(keep?.s ?? first?.s) } }
        : { s: cell.s },
    );
  }
  return { ...out, merges: [...out.merges, ...areas] };
}

/* ── Inserting and deleting rows and columns ───────────────────── */

export type Axis = "row" | "col";

/**
 * Inserts (count > 0) or deletes (count < 0) rows or columns at an index, moving
 * cells, sizes, merged areas, charts and formula references with them.
 */
export function shiftAxis(sheet: Sheet, axis: Axis, at: number, count: number): Sheet {
  const row = axis === "row";
  const size = row ? sheet.rows : sheet.cols;
  const max = row ? MAX_ROWS : MAX_COLS;
  const amount = count > 0 ? Math.min(count, max - size) : -Math.min(-count, size - 1, size - at);
  if (amount === 0) return sheet;
  const removed = amount < 0 ? -amount : 0;
  const move = (i: number): number | null => {
    if (amount > 0) return i >= at ? i + amount : i;
    if (i < at) return i;
    return i < at + removed ? null : i - removed;
  };
  const moveRange = (g: Range): Range | null => {
    let a = row ? g.r1 : g.c1;
    let b = row ? g.r2 : g.c2;
    if (amount > 0) {
      if (a >= at) a += amount;
      if (b >= at) b += amount;
    } else {
      const end = at + removed;
      if (a >= at && b < end) return null;
      a = a < at ? a : a < end ? at : a - removed;
      b = b < at ? b : b < end ? at - 1 : b - removed;
    }
    return row ? { ...g, r1: a, r2: b } : { ...g, c1: a, c2: b };
  };

  const cells: Record<string, Cell> = {};
  for (const [k, cell] of Object.entries(sheet.cells)) {
    const [r, c] = parseKey(k);
    const next = move(row ? r : c);
    if (next === null) continue;
    const v = cell.v?.startsWith("=") ? shiftFormula(cell.v, axis, at, amount) : cell.v;
    cells[row ? key(next, c) : key(r, next)] = v === cell.v ? cell : { ...cell, v };
  }
  const sizes = (source: Record<string, number>) => {
    const out: Record<string, number> = {};
    for (const [i, v] of Object.entries(source)) {
      const next = move(Number(i));
      if (next !== null) out[next] = v;
    }
    return out;
  };
  const total = size + amount;
  return {
    ...sheet,
    rows: row ? total : sheet.rows,
    cols: row ? sheet.cols : total,
    cells,
    rowHeights: row ? sizes(sheet.rowHeights) : sheet.rowHeights,
    colWidths: row ? sheet.colWidths : sizes(sheet.colWidths),
    merges: sheet.merges.flatMap((m) => {
      const next = moveRange(m);
      return next && !isSingle(next) ? [next] : [];
    }),
    charts: sheet.charts.flatMap((chart) => {
      const range = moveRange(chart.range);
      return range ? [{ ...chart, range }] : [];
    }),
    frozenRows: Math.min(sheet.frozenRows, (row ? total : sheet.rows) - 1),
    frozenCols: Math.min(sheet.frozenCols, (row ? sheet.cols : total) - 1),
  };
}

/* ── Copying and pasting ───────────────────────────────────────── */

export interface Block {
  rows: number;
  cols: number;
  /** Keyed relative to the block's top-left corner. */
  cells: Record<string, Cell>;
  merges: Range[];
  /** Where it was copied from, so relative formulas can follow. */
  origin?: { r: number; c: number };
}

export function copyBlock(sheet: Sheet, range: Range): Block {
  const cells: Record<string, Cell> = {};
  for (let r = range.r1; r <= range.r2; r++)
    for (let c = range.c1; c <= range.c2; c++) {
      const cell = cellAt(sheet, r, c);
      if (cell) cells[key(r - range.r1, c - range.c1)] = cell;
    }
  return {
    rows: range.r2 - range.r1 + 1,
    cols: range.c2 - range.c1 + 1,
    cells,
    merges: sheet.merges
      .filter((m) => contains(range, m.r1, m.c1) && contains(range, m.r2, m.c2))
      .map((m) => ({ r1: m.r1 - range.r1, c1: m.c1 - range.c1, r2: m.r2 - range.r1, c2: m.c2 - range.c1 })),
    origin: { r: range.r1, c: range.c1 },
  };
}

/**
 * Pastes a block at the selection, growing the sheet if needed. A single cell
 * pasted onto a larger selection fills it. `valuesOnly` keeps the target format.
 */
export function pasteBlock(sheet: Sheet, target: Range, block: Block, valuesOnly = false): { sheet: Sheet; range: Range } {
  const fill = block.rows === 1 && block.cols === 1;
  const range: Range = {
    r1: target.r1,
    c1: target.c1,
    r2: Math.min(MAX_ROWS - 1, fill ? target.r2 : target.r1 + block.rows - 1),
    c2: Math.min(MAX_COLS - 1, fill ? target.c2 : target.c1 + block.cols - 1),
  };
  let out: Sheet = {
    ...sheet,
    rows: Math.max(sheet.rows, range.r2 + 1),
    cols: Math.max(sheet.cols, range.c2 + 1),
  };
  if (!fill) out = unmergeRange(out, range);
  out = updateRange(out, range, (cell, r, c) => {
    const from = fill ? block.cells[key(0, 0)] : block.cells[key(r - range.r1, c - range.c1)];
    let v = from?.v;
    if (v?.startsWith("=") && block.origin) {
      const dr = r - (block.origin.r + (fill ? 0 : r - range.r1));
      const dc = c - (block.origin.c + (fill ? 0 : c - range.c1));
      v = shiftFormula(v, "both", dr, dc);
    }
    return valuesOnly ? { ...cell, v } : { ...from, v };
  });
  if (!fill) {
    const merges = block.merges
      .map((m) => ({ r1: m.r1 + range.r1, c1: m.c1 + range.c1, r2: m.r2 + range.r1, c2: m.c2 + range.c1 }))
      .filter((m) => m.r2 <= range.r2 && m.c2 <= range.c2);
    out = { ...out, merges: [...out.merges, ...merges] };
  }
  return { sheet: out, range };
}

/** Copies the format of one block over a selection (the paint-format tool). */
export function paintFormat(sheet: Sheet, target: Range, source: Block): Sheet {
  const range: Range = isSingle(target)
    ? {
        ...target,
        r2: Math.min(sheet.rows - 1, target.r1 + source.rows - 1),
        c2: Math.min(sheet.cols - 1, target.c1 + source.cols - 1),
      }
    : target;
  return updateRange(sheet, range, (cell, r, c) => ({
    ...cell,
    s: source.cells[key((r - range.r1) % source.rows, (c - range.c1) % source.cols)]?.s,
  }));
}

/* ── Sorting ───────────────────────────────────────────────────── */

export const lastFilledRow = (sheet: Sheet) =>
  Object.entries(sheet.cells).reduce((max, [k, cell]) => (cell.v ? Math.max(max, parseKey(k)[0]) : max), -1);

/** Sorts the rows below `headerRow` by one column. Merged data cannot be sorted. */
export function sortRows(sheet: Sheet, headerRow: number, col: number, ascending: boolean): Sheet | null {
  const first = headerRow + 1;
  const last = lastFilledRow(sheet);
  if (last <= first) return sheet;
  if (sheet.merges.some((m) => m.r2 >= first && m.r1 <= last)) return null;
  const sortKey = (r: number) => cellAt(sheet, r, col)?.v?.trim() ?? "";
  const dated = (v: string) => /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  const comparable = (v: string) => {
    const m = dated(v);
    return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : v;
  };
  const order = Array.from({ length: last - first + 1 }, (_, i) => first + i).sort((a, b) => {
    const x = sortKey(a);
    const y = sortKey(b);
    // Blank cells stay at the bottom in either direction.
    if (!x || !y) return x ? -1 : y ? 1 : a - b;
    const cmp = comparable(x).localeCompare(comparable(y), undefined, { numeric: true, sensitivity: "base" });
    return (ascending ? cmp : -cmp) || a - b;
  });
  const cells: Record<string, Cell> = {};
  const heights = { ...sheet.rowHeights };
  for (const [k, cell] of Object.entries(sheet.cells)) {
    const [r] = parseKey(k);
    if (r < first || r > last) cells[k] = cell;
  }
  order.forEach((from, i) => {
    const to = first + i;
    for (let c = 0; c < sheet.cols; c++) {
      const cell = cellAt(sheet, from, c);
      if (!cell) continue;
      cells[key(to, c)] = cell.v?.startsWith("=") ? { ...cell, v: shiftFormula(cell.v, "both", to - from, 0) } : cell;
    }
    if (sheet.rowHeights[from]) heights[to] = sheet.rowHeights[from];
    else delete heights[to];
  });
  return { ...sheet, cells, rowHeights: heights };
}

export const SAFE_LINK = /^(https?:\/\/|mailto:)[^\s<>"']+$/i;

/** Sheet names must be unique in a workbook. */
export function uniqueName(book: Workbook, base: string): string {
  const used = new Set(book.sheets.map((s) => s.name.toLowerCase()));
  let name = base.slice(0, 60);
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base.slice(0, 54)} (${i})`;
  return name;
}
