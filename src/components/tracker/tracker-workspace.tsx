"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownAZ, ArrowUpAZ, CheckCircle2, Cloud, Download, Loader2, Maximize2, Minimize2, RefreshCw, Save, Table2 } from "lucide-react";
import { exportTracker, fetchTracker, saveTracker, type Tracker, type TrackerScope } from "@/lib/data/tracker-api";
import { ApiError } from "@/lib/api/base-url";
import {
  applyBorders,
  blankSheet,
  cellAt,
  clearValues,
  continuesText,
  copyBlock,
  expandToMerges,
  isSingle,
  joinText,
  key,
  lastFilledRow,
  MAX_CELL_CHARS,
  MAX_CHARTS,
  MAX_COLS,
  MAX_ROWS,
  MAX_SHEETS,
  mergeAt,
  mergeLosses,
  mergeRange,
  newId,
  paintFormat,
  parseKey,
  pasteBlock,
  rangeOf,
  SAFE_LINK,
  setValue,
  shiftAxis,
  sortRows,
  styleRange,
  uniqueName,
  unmergeRange,
  updateRange,
  type Block,
  type CellStyle,
  type Range,
  type Sheet,
  type Workbook,
} from "@/lib/sheet/model";
import { createEvaluator, toNumber } from "@/lib/sheet/formula";
import { blockToText, htmlToBlock, textToBlock } from "@/lib/sheet/clipboard";
import { displayText } from "@/lib/sheet/view";
import { printSheet } from "@/lib/sheet/print";
import { columnLetter } from "@/lib/utils/grid";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";
import { SpreadsheetGrid, type CellPos, type Editing, type Selection } from "./spreadsheet-grid";
import { SheetToolbar, type ToolbarActions } from "./sheet-toolbar";
import { SheetTabs } from "./sheet-tabs";
import { SheetCharts } from "./sheet-chart";
import { Menu, MenuItem, ToolButton } from "./menu";

interface Props {
  scope: TrackerScope;
  enrollmentId: string;
  /** Lets the parent warn before switching away. */
  onDirtyChange?: (dirty: boolean) => void;
}

interface FilterState {
  sheetId: string;
  row: number;
  /** Per column, the values that are hidden. */
  hidden: Record<number, string[]>;
}

interface Snapshot {
  book: Workbook;
  sheetId: string;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const HISTORY = 100;
const ORIGIN: Selection = { anchor: { r: 0, c: 0 }, focus: { r: 0, c: 0 } };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const BTN =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200";

/** The editable spreadsheet tracker for one enrollment. */
export function TrackerWorkspace({ scope, enrollmentId, onDirtyChange }: Props) {
  const [meta, setMeta] = useState<Tracker | null>(null);
  const [book, setBook] = useState<Workbook | null>(null);
  const [sheetId, setSheetId] = useState("");
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const [selection, setSelection] = useState<Selection>(ORIGIN);
  const [editing, setEditingState] = useState<Editing | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"load" | "save" | "export" | null>("load");
  const [message, setMessage] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const [recovery, setRecovery] = useState<{ workbook: Workbook; revision: number; savedAt: string } | null>(null);
  const [zoom, setZoom] = useState(100);
  const [full, setFull] = useState(false);
  const [painter, setPainter] = useState<Block | null>(null);
  const [filter, setFilter] = useState<FilterState | null>(null);
  const [filterMenu, setFilterMenu] = useState<{ col: number; x: number; y: number } | null>(null);
  const [context, setContext] = useState<{ x: number; y: number } | null>(null);
  const [dialog, setDialog] = useState<{ kind: "link" | "note"; value: string } | null>(null);
  const [exportFilter, setExportFilter] = useState({ from: "", to: "", status: "" });
  const [nameBox, setNameBox] = useState<string | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const clipboard = useRef<{ text: string; block: Block } | null>(null);
  /** Bumped on every edit so a save knows whether more changes arrived. */
  const version = useRef(0);
  /** The latest workbook and edit, readable from handlers that run mid-update. */
  const bookRef = useRef<Workbook | null>(null);
  const editingRef = useRef<Editing | null>(null);
  const sheetIdRef = useRef("");

  const scopeKey = scope.kind === "me" ? "me" : scope.studentId;
  const draftKey = `jks_sheet_draft_${scopeKey}_${enrollmentId}`;

  const setEditing = (next: Editing | null) => {
    editingRef.current = next;
    setEditingState(next);
  };
  const showBook = (next: Workbook) => {
    bookRef.current = next;
    setBook(next);
  };
  const showSheet = (id: string) => {
    sheetIdRef.current = id;
    setSheetId(id);
  };
  const grab = () => setTimeout(() => gridRef.current?.focus({ preventScroll: true }));
  const warn = (text: string) => setMessage({ tone: "warn", text });

  const load = useCallback(async () => {
    setBusy("load");
    setMessage(null);
    try {
      const t = await fetchTracker(scope, enrollmentId);
      setMeta(t);
      showBook(t.workbook);
      showSheet(t.workbook.sheets[0].id);
      setSelection(ORIGIN);
      setEditing(null);
      setFilter(null);
      setPast([]);
      setFuture([]);
      setDirty(false);
      try {
        const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
        setRecovery(draft && Array.isArray(draft.workbook?.sheets) && draft.workbook.sheets.length ? draft : null);
      } catch {
        setRecovery(null);
      }
    } catch (e) {
      setMessage({ tone: "error", text: errMsg(e) });
    } finally {
      setBusy(null);
    }
    // scope is identified by scopeKey; the object itself is recreated by parents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, enrollmentId, draftKey]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Unsaved work is kept in the browser and the user is warned before leaving.
  useEffect(() => {
    if (!dirty || !book || !meta) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ workbook: book, revision: meta.revision, savedAt: new Date().toISOString() }));
      } catch {
        /* storage full or blocked */
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [dirty, book, meta, draftKey]);

  useEffect(() => {
    if (!dirty) return;
    const leaving = (e: BeforeUnloadEvent) => e.preventDefault();
    // In-app links do not fire beforeunload, so they are confirmed here.
    const guardLinks = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || link.hasAttribute("download")) return;
      if (!window.confirm("You have unsaved tracker changes. Leave this page without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", leaving);
    document.addEventListener("click", guardLinks, true);
    return () => {
      window.removeEventListener("beforeunload", leaving);
      document.removeEventListener("click", guardLinks, true);
    };
  }, [dirty]);

  useEffect(() => {
    if (!context && !filterMenu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if ((e.target as HTMLElement).closest?.("[data-popup]")) return;
      setContext(null);
      setFilterMenu(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [context, filterMenu]);

  const sheet: Sheet | null = book?.sheets.find((s) => s.id === sheetId) ?? book?.sheets[0] ?? null;

  const evaluate = useMemo(
    () => createEvaluator((r, c) => (sheet ? (sheet.cells[key(r, c)]?.v ?? "") : "")),
    [sheet],
  );

  /** A cell's shown text, reading through merged areas. */
  const textOf = useCallback(
    (r: number, c: number) => {
      if (!sheet) return "";
      const m = mergeAt(sheet, r, c);
      const at = m ? { r: m.r1, c: m.c1 } : { r, c };
      return displayText(cellAt(sheet, at.r, at.c), evaluate(at.r, at.c)).trim();
    },
    [sheet, evaluate],
  );

  const activeFilter = filter && sheet && filter.sheetId === sheet.id && filter.row < sheet.rows ? filter : null;
  const hiddenRows = useMemo(() => {
    const out = new Set<number>();
    if (!sheet || !activeFilter) return out;
    const rules = Object.entries(activeFilter.hidden).filter(([, v]) => v.length);
    if (!rules.length) return out;
    const last = lastFilledRow(sheet);
    for (let r = activeFilter.row + 1; r <= last; r++) {
      if (rules.some(([c, values]) => values.includes(textOf(r, Number(c))))) out.add(r);
    }
    return out;
  }, [sheet, activeFilter, textOf]);

  /* ── Changing the workbook ─────────────────────────────────────── */

  const commitBook = (next: Workbook, nextSheetId = sheetIdRef.current) => {
    const current = bookRef.current;
    if (!current || next === current) return;
    version.current++;
    setPast((p) => [...p.slice(-HISTORY + 1), { book: current, sheetId: sheetIdRef.current }]);
    setFuture([]);
    showBook(next);
    showSheet(nextSheetId);
    setDirty(true);
    setMessage(null);
  };

  const currentSheet = () => {
    const b = bookRef.current;
    return b ? (b.sheets.find((s) => s.id === sheetIdRef.current) ?? b.sheets[0]) : null;
  };

  /** Applies a change to the sheet being viewed. */
  const change = (edit: (s: Sheet) => Sheet) => {
    const b = bookRef.current;
    const s = currentSheet();
    if (!b || !s) return;
    const next = edit(s);
    if (next === s) return;
    commitBook({ sheets: b.sheets.map((x) => (x.id === s.id ? next : x)) }, s.id);
  };

  const travel = (back: boolean) => {
    const from = back ? past : future;
    const target = back ? from[from.length - 1] : from[0];
    const current = bookRef.current;
    if (!target || !current) return;
    const here = { book: current, sheetId: sheetIdRef.current };
    version.current++;
    if (back) {
      setPast(past.slice(0, -1));
      setFuture([here, ...future]);
    } else {
      setFuture(future.slice(1));
      setPast([...past, here]);
    }
    setEditing(null);
    showBook(target.book);
    showSheet(target.sheetId);
    setDirty(true);
  };

  /* ── Selection ─────────────────────────────────────────────────── */

  const clampPos = (p: CellPos) => ({
    r: clamp(p.r, 0, (sheet?.rows ?? 1) - 1),
    c: clamp(p.c, 0, (sheet?.cols ?? 1) - 1),
  });
  const sel: Selection = { anchor: clampPos(selection.anchor), focus: clampPos(selection.focus) };
  const range: Range = sheet ? expandToMerges(sheet, rangeOf(sel.anchor, sel.focus)) : rangeOf(sel.anchor, sel.focus);
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const painterRef = useRef(painter);
  painterRef.current = painter;

  const selectCell = (p: CellPos, extend = false) =>
    setSelection((s) => ({ anchor: extend ? s.anchor : p, focus: p }));

  /** Moves the cursor, stepping over merged areas and filtered rows. */
  const move = (dr: number, dc: number, extend = false) => {
    if (!sheet) return;
    const from = sel.focus;
    const m = mergeAt(sheet, from.r, from.c);
    let r = dr > 0 ? (m?.r2 ?? from.r) + dr : dr < 0 ? (m?.r1 ?? from.r) + dr : from.r;
    const c = dc > 0 ? (m?.c2 ?? from.c) + dc : dc < 0 ? (m?.c1 ?? from.c) + dc : from.c;
    r = clamp(r, 0, sheet.rows - 1);
    while (hiddenRows.has(r) && r > 0 && r < sheet.rows - 1) r += dr < 0 ? -1 : 1;
    selectCell({ r, c: clamp(c, 0, sheet.cols - 1) }, extend);
  };

  /** The top-left cell that holds a position's content. */
  const anchorOf = (p: CellPos) => {
    const s = currentSheet();
    const m = s && mergeAt(s, p.r, p.c);
    return m ? { r: m.r1, c: m.c1 } : p;
  };

  /* ── Editing ───────────────────────────────────────────────────── */

  const startEdit = (pos: CellPos, initial?: string, source: Editing["source"] = "cell") => {
    const s = currentSheet();
    if (!s) return;
    const at = anchorOf(pos);
    setEditing({ ...at, source, value: initial ?? cellAt(s, at.r, at.c)?.v ?? "" });
  };

  const endEdit = (commit: boolean, step?: [number, number]) => {
    const edit = editingRef.current;
    if (!edit) return;
    // Cleared first: the editor's blur fires again as focus moves away.
    editingRef.current = null;
    setEditingState(null);
    if (commit) change((s) => ((cellAt(s, edit.r, edit.c)?.v ?? "") === edit.value ? s : setValue(s, edit.r, edit.c, edit.value)));
    if (step) move(step[0], step[1]);
    if (step || !commit) grab();
  };

  /* ── Clipboard ─────────────────────────────────────────────────── */

  const copy = (cut: boolean) => {
    const s = currentSheet();
    if (!s) return "";
    const g = rangeRef.current;
    const block = copyBlock(s, g);
    const text = blockToText(block);
    clipboard.current = { text, block };
    if (cut) change((x) => unmergeRange(updateRange(x, g, () => ({})), g));
    return text;
  };

  const paste = (text: string, html?: string, valuesOnly = false) => {
    const s = currentSheet();
    if (!s) return;
    const own = clipboard.current && clipboard.current.text === text.replace(/\r\n/g, "\n") ? clipboard.current.block : null;
    const table = own ?? (html ? htmlToBlock(html) : null);
    // Only copied table cells spread over several boxes. Other text, even with
    // many lines, stays together in the selected box.
    const plain = !table && !text.includes("\t");
    let words = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
    const g = rangeRef.current;
    const m = mergeAt(s, g.r1, g.c1);
    const oneBox = isSingle(g) || (!!m && m.r2 === g.r2 && m.c2 === g.c2);
    const before = cellAt(s, g.r1, g.c1)?.v;
    if (plain && words && oneBox && continuesText(before)) {
      words = joinText(before, words);
      if (words.length > MAX_CELL_CHARS) return warn(`A box can hold at most ${MAX_CELL_CHARS} characters. Nothing was pasted.`);
    }
    const block =
      table ??
      (text.includes("\t")
        ? textToBlock(text)
        : text
          ? { rows: 1, cols: 1, cells: { "0,0": { v: words } }, merges: [] }
          : null);
    if (!block) return;
    // Plain text keeps the formatting of the box it is pasted into.
    const result = pasteBlock(s, rangeRef.current, block, valuesOnly || plain);
    change(() => result.sheet);
    setSelection({ anchor: { r: result.range.r1, c: result.range.c1 }, focus: { r: result.range.r2, c: result.range.c2 } });
  };

  const menuCopy = (cut: boolean) => {
    const text = copy(cut);
    void navigator.clipboard?.writeText(text).catch(() => {});
  };
  const menuPaste = async (valuesOnly: boolean) => {
    let text: string | undefined;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = clipboard.current?.text;
    }
    if (text) paste(text, undefined, valuesOnly);
    else warn("Use Ctrl+V to paste.");
  };

  const finishPaint = useCallback(() => {
    const source = painterRef.current;
    if (!source) return;
    setPainter(null);
    // Read after the selection state has settled.
    setTimeout(() => change((s) => paintFormat(s, rangeRef.current, source)));
    // change reads refs only, so a stable callback is safe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Tools ─────────────────────────────────────────────────────── */

  const applyStyle = (patch: Partial<CellStyle>) => change((s) => styleRange(s, rangeRef.current, patch));

  const merge: ToolbarActions["merge"] = (mode) => {
    const s = currentSheet();
    if (!s) return;
    const g = rangeRef.current;
    if (isSingle(g)) return warn("Select two or more cells to merge.");
    if (mergeLosses(s, g, mode) && !window.confirm("Merging keeps only the first value in each merged area. Continue?")) return;
    const next = mergeRange(s, g, mode);
    if (next === s) return warn("Select more than one cell in that direction.");
    change(() => next);
  };

  const insert: ToolbarActions["insert"] = (what) => {
    const s = currentSheet();
    if (!s) return;
    const g = rangeRef.current;
    const row = what.startsWith("row");
    if (row ? s.rows >= MAX_ROWS : s.cols >= MAX_COLS) {
      return warn(row ? `A sheet can have at most ${MAX_ROWS} rows.` : `A sheet can have at most ${MAX_COLS} columns.`);
    }
    const after = what === "rowBelow" || what === "colRight";
    const at = row ? (after ? g.r2 + 1 : g.r1) : after ? g.c2 + 1 : g.c1;
    const count = row ? g.r2 - g.r1 + 1 : g.c2 - g.c1 + 1;
    // A whole-column selection inserts a single row, not a copy of the sheet.
    change((x) => shiftAxis(x, row ? "row" : "col", at, count >= (row ? x.rows : x.cols) ? 1 : count));
  };

  const remove: ToolbarActions["remove"] = (what) => {
    const s = currentSheet();
    if (!s) return;
    const g = rangeRef.current;
    const row = what === "rows";
    const [from, to] = row ? [g.r1, g.r2] : [g.c1, g.c2];
    const count = to - from + 1;
    if (count >= (row ? s.rows : s.cols)) return warn(`A sheet needs at least one ${row ? "row" : "column"}.`);
    const filled = Object.entries(s.cells).some(([k, cell]) => {
      const i = parseKey(k)[row ? 0 : 1];
      return cell.v && i >= from && i <= to;
    });
    if (filled && !window.confirm(`Delete ${count} ${row ? "row" : "column"}(s) and their contents? You can undo this.`)) return;
    change((x) => shiftAxis(x, row ? "row" : "col", from, -count));
  };

  const insertFunction = (name: string) => {
    const s = currentSheet();
    if (!s) return;
    const g = rangeRef.current;
    const ref = (r: number, c: number) => `${columnLetter(c)}${r + 1}`;
    if (isSingle(g)) return startEdit({ r: g.r1, c: g.c1 }, `=${name}(`);
    // A single row puts its result to the right; anything else puts one under each column.
    const across = g.r1 === g.r2;
    if (across ? g.c2 + 1 >= s.cols : g.r2 + 1 >= s.rows) return warn("Add an empty row or column for the result first.");
    const targets: [number, number, string][] = across
      ? [[g.r1, g.c2 + 1, `=${name}(${ref(g.r1, g.c1)}:${ref(g.r1, g.c2)})`]]
      : Array.from({ length: g.c2 - g.c1 + 1 }, (_, i) => [g.r2 + 1, g.c1 + i, `=${name}(${ref(g.r1, g.c1 + i)}:${ref(g.r2, g.c1 + i)})`]);
    if (targets.some(([r, c]) => cellAt(s, r, c)?.v) && !window.confirm("Replace the cells next to the selection with the result?")) return;
    change((x) => targets.reduce((out, [r, c, v]) => setValue(out, r, c, v), x));
    selectCell({ r: targets[0][0], c: targets[0][1] });
  };

  const toggleFilter = () => {
    const s = currentSheet();
    if (!s) return;
    if (activeFilter) return setFilter(null);
    // The heading row is the selected row, or the first row with content.
    const firstFilled = Object.entries(s.cells).reduce((min, [k, cell]) => (cell.v ? Math.min(min, parseKey(k)[0]) : min), Infinity);
    const g = rangeRef.current;
    const row = g.r1 === g.r2 && Object.entries(s.cells).some(([k, cell]) => cell.v && parseKey(k)[0] === g.r1) ? g.r1 : firstFilled;
    if (row === Infinity) return warn("Type your column headings first, then create the filter.");
    setFilter({ sheetId: s.id, row, hidden: {} });
  };

  const actions: ToolbarActions = {
    undo: () => travel(true),
    redo: () => travel(false),
    print: () => sheet && meta && printSheet(sheet, `${meta.courseTitle} · ${meta.student.name} · ${sheet.name}`, hiddenRows, evaluate),
    paint: () => sheet && setPainter(painter ? null : copyBlock(sheet, range)),
    zoom: setZoom,
    style: applyStyle,
    clearFormat: () => change((s) => updateRange(s, rangeRef.current, (cell) => ({ ...cell, s: undefined }))),
    borders: (mode, color) => change((s) => applyBorders(s, rangeRef.current, mode, color)),
    merge,
    unmerge: () => change((s) => unmergeRange(s, rangeRef.current)),
    link: () => sheet && setDialog({ kind: "link", value: cellAt(sheet, range.r1, range.c1)?.link ?? "" }),
    note: () => sheet && setDialog({ kind: "note", value: cellAt(sheet, range.r1, range.c1)?.note ?? "" }),
    chart: (type) => {
      if (!sheet) return;
      if (isSingle(range)) return warn("Select the labels and numbers to chart first.");
      if (sheet.charts.length >= MAX_CHARTS) return warn(`A sheet can have at most ${MAX_CHARTS} charts.`);
      const title = `${type === "bar" ? "Column" : type === "line" ? "Line" : "Pie"} chart`;
      change((s) => ({ ...s, charts: [...s.charts, { id: newId("g"), type, title, range }] }));
    },
    filter: toggleFilter,
    func: insertFunction,
    insert,
    remove,
    freeze: (rows, cols) =>
      change((s) => ({
        ...s,
        frozenRows: rows === null ? s.frozenRows : Math.min(rows, s.rows - 1, 10),
        frozenCols: cols === null ? s.frozenCols : Math.min(cols, s.cols - 1, 5),
      })),
  };

  const applyDialog = () => {
    if (!dialog) return;
    const value = dialog.value.trim();
    const at = { r: range.r1, c: range.c1 };
    if (dialog.kind === "link") {
      const link = value && !/^[a-z][a-z0-9+.-]*:/i.test(value) ? `https://${value}` : value;
      if (link && !SAFE_LINK.test(link)) return warn("Enter a web address (https://…) or an email link (mailto:…).");
      change((s) => updateRange(s, rangeOf(at, at), (cell) => ({ ...cell, link: link || undefined, v: cell.v || link || undefined })));
    } else {
      change((s) => updateRange(s, rangeOf(at, at), (cell) => ({ ...cell, note: value.slice(0, 1000) || undefined })));
    }
    setDialog(null);
    grab();
  };

  /* ── Keyboard ──────────────────────────────────────────────────── */

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (editingRef.current || !sheet) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    const lower = k.toLowerCase();
    const handled = (run: () => void) => {
      e.preventDefault();
      run();
    };
    const active = cellAt(sheet, anchorOf(sel.focus).r, anchorOf(sel.focus).c)?.s ?? {};
    if (mod) {
      if (lower === "s") handled(() => void save());
      else if (lower === "z") handled(() => travel(!e.shiftKey));
      else if (lower === "y") handled(() => travel(false));
      else if (lower === "b") handled(() => applyStyle({ b: !active.b }));
      else if (lower === "i") handled(() => applyStyle({ i: !active.i }));
      else if (lower === "u") handled(() => applyStyle({ u: !active.u }));
      else if (lower === "k") handled(actions.link);
      else if (lower === "a") handled(() => setSelection({ anchor: { r: 0, c: 0 }, focus: { r: sheet.rows - 1, c: sheet.cols - 1 } }));
      return; // copy, cut and paste arrive as clipboard events
    }
    const jump = (r: number, c: number) => selectCell({ r: clamp(r, 0, sheet.rows - 1), c: clamp(c, 0, sheet.cols - 1) }, e.shiftKey);
    if (k === "ArrowUp") handled(() => move(-1, 0, e.shiftKey));
    else if (k === "ArrowDown") handled(() => move(1, 0, e.shiftKey));
    else if (k === "ArrowLeft") handled(() => move(0, -1, e.shiftKey));
    else if (k === "ArrowRight") handled(() => move(0, 1, e.shiftKey));
    else if (k === "Tab") {
      // At the sheet's edge Tab leaves the grid, so keyboard users are not trapped.
      if (e.shiftKey ? sel.focus.c === 0 : sel.focus.c === sheet.cols - 1) return;
      handled(() => move(0, e.shiftKey ? -1 : 1));
    } else if (k === "Home") handled(() => jump(sel.focus.r, 0));
    else if (k === "End") handled(() => jump(sel.focus.r, sheet.cols - 1));
    else if (k === "PageDown" || k === "PageUp") handled(() => jump(sel.focus.r + (k === "PageDown" ? 20 : -20), sel.focus.c));
    else if (k === "Enter" || k === "F2") handled(() => startEdit(sel.focus));
    else if (k === "Delete" || k === "Backspace") handled(() => change((s) => clearValues(s, rangeRef.current)));
    else if (k === "Escape") {
      setPainter(null);
      if (full) setFull(false);
    } else if (k.length === 1 && !e.altKey) {
      // Typing in a box that already has text carries on from its end.
      const before = cellAt(sheet, anchorOf(sel.focus).r, anchorOf(sel.focus).c)?.v;
      handled(() => startEdit(sel.focus, continuesText(before) ? before + k : k));
    }
  };

  /* ── Saving and downloading ────────────────────────────────────── */

  const save = async () => {
    if (!meta || busy) return;
    endEdit(true);
    const current = bookRef.current!;
    const at = version.current;
    setBusy("save");
    setMessage(null);
    try {
      const saved = await saveTracker(scope, enrollmentId, { revision: meta.revision, workbook: current });
      setMeta(saved);
      if (version.current === at) {
        showBook(saved.workbook);
        setDirty(false);
        try {
          localStorage.removeItem(draftKey);
        } catch {
          /* storage blocked */
        }
      }
      setRecovery(null);
      setMessage({ tone: "ok", text: "Tracker saved successfully." });
    } catch (e) {
      setMessage({
        tone: "error",
        text:
          e instanceof ApiError && e.status === 409
            ? `${e.message} Your changes are kept in this browser and can be restored after reloading.`
            : errMsg(e),
      });
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    if (!meta) return;
    if (dirty && !window.confirm("The download contains the last saved version. Download without your unsaved changes?")) return;
    setBusy("export");
    try {
      await exportTracker(
        scope,
        enrollmentId,
        {
          from: exportFilter.from || undefined,
          to: exportFilter.to || undefined,
          status: exportFilter.status.trim() || undefined,
        },
        `tracker ${meta.student.name} ${meta.courseTitle}`,
      );
    } catch (e) {
      setMessage({ tone: "error", text: errMsg(e) });
    } finally {
      setBusy(null);
    }
  };

  /* ── Sheet tabs ────────────────────────────────────────────────── */

  const switchSheet = (id: string) => {
    endEdit(true);
    showSheet(id);
    setSelection(ORIGIN);
    setPainter(null);
  };
  const editSheets = (edit: (list: Sheet[]) => Sheet[], nextId?: string) => {
    const b = bookRef.current;
    if (!b) return;
    commitBook({ sheets: edit(b.sheets) }, nextId);
  };

  if (!sheet || !book || !meta) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-sm text-slate-500">
        {busy === "load" ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-[#217346]" /> Opening tracker…
          </>
        ) : (
          <>
            <p role="alert" className="font-semibold text-rose-600">{message?.text}</p>
            <button type="button" onClick={load} className={BTN}>Try again</button>
          </>
        )}
      </div>
    );
  }

  const focusAt = anchorOf(sel.focus);
  const activeCell = cellAt(sheet, focusAt.r, focusAt.c);
  const address = isSingle(range) || mergeAt(sheet, range.r1, range.c1)?.r2 === range.r2 && mergeAt(sheet, range.r1, range.c1)?.c2 === range.c2
    ? `${columnLetter(focusAt.c)}${focusAt.r + 1}`
    : `${columnLetter(range.c1)}${range.r1 + 1}:${columnLetter(range.c2)}${range.r2 + 1}`;

  const stats = (() => {
    if (isSingle(range)) return null;
    let count = 0;
    const nums: number[] = [];
    for (const [k, cell] of Object.entries(sheet.cells)) {
      const [r, c] = parseKey(k);
      if (!cell.v || r < range.r1 || r > range.r2 || c < range.c1 || c > range.c2 || hiddenRows.has(r)) continue;
      count++;
      const v = evaluate(r, c);
      const n = typeof v === "number" ? v : typeof v === "string" ? toNumber(v) : null;
      if (n !== null) nums.push(n);
    }
    const sum = nums.reduce((s, n) => s + n, 0);
    return { count, sum: nums.length ? sum : null, average: nums.length ? sum / nums.length : null };
  })();
  const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

  const goTo = (text: string) => {
    const m = /^([A-Z]{1,2})(\d+)(?::([A-Z]{1,2})(\d+))?$/i.exec(text.trim());
    if (!m) return warn("Type a cell such as B4 or a range such as A1:C5.");
    const col = (s: string) => [...s.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const a = clampPos({ r: Number(m[2]) - 1, c: col(m[1]) });
    const b = m[3] ? clampPos({ r: Number(m[4]) - 1, c: col(m[3]) }) : a;
    setSelection({ anchor: b, focus: a });
    grab();
  };

  const filterValues = filterMenu && activeFilter
    ? Array.from(
        new Set(
          Array.from({ length: Math.max(0, lastFilledRow(sheet) - activeFilter.row) }, (_, i) => textOf(activeFilter.row + 1 + i, filterMenu.col)),
        ),
      ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    : [];
  const unchecked = (filterMenu && activeFilter?.hidden[filterMenu.col]) || [];
  const setUnchecked = (values: string[]) =>
    filterMenu && activeFilter && setFilter({ ...activeFilter, hidden: { ...activeFilter.hidden, [filterMenu.col]: values } });
  const sort = (ascending: boolean) => {
    if (!filterMenu || !activeFilter) return;
    const next = sortRows(sheet, activeFilter.row, filterMenu.col, ascending);
    setFilterMenu(null);
    if (!next) return warn("Unmerge the cells below the headings before sorting.");
    change(() => next);
  };

  const popupAt = (x: number, y: number, w: number, h: number) => ({
    left: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
    top: Math.max(8, Math.min(y, window.innerHeight - h - 8)),
  });

  const contextItem = (label: string, run: () => void, danger = false) => (
    <MenuItem danger={danger} onClick={() => { setContext(null); run(); grab(); }}>{label}</MenuItem>
  );

  return (
    <div
      className={`flex flex-col overflow-hidden border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900 ${
        full ? "fixed inset-0 z-[100]" : "h-[calc(100dvh-9rem)] min-h-[34rem] rounded-xl shadow-sm"
      }`}
    >
      {/* Title bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0f9d58] text-white"><Table2 className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900 dark:text-white">Student Tracker · {meta.courseTitle}</p>
          <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
            <Cloud className="h-3 w-3 shrink-0" />
            {meta.student.name}
            {dirty
              ? " · unsaved changes"
              : meta.updatedAt
                ? ` · saved ${new Date(meta.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} by ${meta.updatedByName ?? "—"}`
                : " · not saved yet"}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ToolButton label="Reload the saved version" onClick={() => (!dirty || window.confirm("Reload and discard unsaved changes?")) && void load()}>
            <RefreshCw className="h-4 w-4" />
          </ToolButton>
          <ToolButton label={full ? "Exit full screen" : "Full screen"} onClick={() => setFull(!full)}>
            {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </ToolButton>
          <Menu label="Download as Excel" className={BTN} trigger={<>{busy === "export" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download</>}>
            {(close) => (
              <div className="w-60 space-y-2 p-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <p className="font-normal text-slate-500">Optional: show only matching rows. Uses your “Date” and “Status” headings.</p>
                <label className="block">From<input type="date" value={exportFilter.from} onChange={(e) => setExportFilter((f) => ({ ...f, from: e.target.value }))} className={`${TPL_INPUT} mt-1`} /></label>
                <label className="block">To<input type="date" value={exportFilter.to} onChange={(e) => setExportFilter((f) => ({ ...f, to: e.target.value }))} className={`${TPL_INPUT} mt-1`} /></label>
                <label className="block">Status<input value={exportFilter.status} maxLength={60} placeholder="e.g. Completed" onChange={(e) => setExportFilter((f) => ({ ...f, status: e.target.value }))} className={`${TPL_INPUT} mt-1`} /></label>
                <button type="button" disabled={busy !== null} onClick={() => { close(); void download(); }} className={`${TPL_BTN} w-full justify-center`}>Download .xlsx</button>
              </div>
            )}
          </Menu>
          {/* Never disabled for "no changes": a cell may still be open and uncommitted. */}
          <button type="button" onClick={save} disabled={busy !== null} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#217346] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1a5c38] disabled:cursor-not-allowed disabled:opacity-60">
            {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save Changes
          </button>
        </div>
      </div>

      <SheetToolbar
        actions={actions}
        style={activeCell?.s ?? {}}
        zoom={zoom}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        painting={!!painter}
        merged={sheet.merges.some((m) => m.r1 <= range.r2 && m.r2 >= range.r1 && m.c1 <= range.c2 && m.c2 >= range.c1)}
        filtering={!!activeFilter}
        frozen={{ rows: sheet.frozenRows, cols: sheet.frozenCols }}
        active={{ r: range.r2 + 1, c: range.c2 + 1 }}
      />

      {recovery && !dirty && (
        <div className="flex flex-wrap items-center gap-2 border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <span>
            Unsaved changes from {new Date(recovery.savedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} were found in this browser.
            {recovery.revision !== meta.revision && " The saved tracker has changed since then; restoring will replace it when you save."}
          </span>
          <button type="button" className={BTN} onClick={() => { commitBook(recovery.workbook, recovery.workbook.sheets[0].id); setRecovery(null); }}>Restore</button>
          <button type="button" className={BTN} onClick={() => { localStorage.removeItem(draftKey); setRecovery(null); }}>Discard</button>
        </div>
      )}

      {message && (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={`flex items-center gap-1.5 border-t px-3 py-1.5 text-xs font-semibold ${
            message.tone === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : message.tone === "warn"
                ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          }`}
        >
          {message.tone === "ok" && <CheckCircle2 className="h-3.5 w-3.5" />} {message.text}
        </p>
      )}

      {/* Name box and formula bar */}
      <div className="flex items-center gap-2 border-y border-slate-200 px-3 py-1 text-xs dark:border-slate-700">
        <input
          aria-label="Name box"
          value={nameBox ?? address}
          onFocus={(e) => { setNameBox(address); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
          onChange={(e) => setNameBox(e.target.value)}
          onBlur={() => setNameBox(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { goTo(e.currentTarget.value); setNameBox(null); }
            if (e.key === "Escape") { setNameBox(null); grab(); }
          }}
          className="w-24 shrink-0 rounded border border-transparent bg-transparent px-1.5 py-1 font-semibold text-slate-700 outline-none hover:border-slate-300 focus:border-[#0b57d0] dark:text-slate-200 dark:hover:border-slate-600"
        />
        <span aria-hidden className="border-x border-slate-200 px-2 font-serif text-sm italic text-slate-400 dark:border-slate-700">fx</span>
        <textarea
          aria-label="Formula bar"
          // A text area keeps the line breaks of a box with several lines.
          rows={Math.min(4, (editing ? editing.value : (activeCell?.v ?? "")).split("\n").length)}
          value={editing ? editing.value : (activeCell?.v ?? "")}
          maxLength={4000}
          onFocus={() => !editingRef.current && startEdit(sel.focus, undefined, "bar")}
          onChange={(e) => {
            const edit = editingRef.current;
            if (edit) setEditing({ ...edit, value: e.target.value });
          }}
          onBlur={() => editingRef.current?.source === "bar" && endEdit(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !(e.shiftKey || e.altKey)) { e.preventDefault(); endEdit(true, [1, 0]); }
            if (e.key === "Escape") { e.preventDefault(); endEdit(false); }
          }}
          className="min-w-0 flex-1 resize-none bg-transparent py-1 leading-4 text-slate-800 outline-none dark:text-slate-100"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className={`min-h-0 min-w-0 flex-1 ${painter ? "[&_td]:!cursor-copy" : ""}`}>
          <SpreadsheetGrid
            sheet={sheet}
            selection={sel}
            range={range}
            hiddenRows={hiddenRows}
            valueAt={evaluate}
            zoom={zoom}
            editing={editing}
            filterRow={activeFilter?.row ?? null}
            filteredCols={new Set(Object.entries(activeFilter?.hidden ?? {}).filter(([, v]) => v.length).map(([c]) => Number(c)))}
            gridRef={gridRef}
            onSelect={setSelection}
            onSelectEnd={finishPaint}
            onEditStart={(p) => startEdit(p)}
            onEditChange={(value) => editingRef.current && setEditing({ ...editingRef.current, value })}
            onEditEnd={endEdit}
            onResize={(axis, index, size) =>
              change((s) =>
                axis === "col" ? { ...s, colWidths: { ...s.colWidths, [index]: size } } : { ...s, rowHeights: { ...s.rowHeights, [index]: size } },
              )
            }
            onFilterMenu={(col, x, y) => setFilterMenu({ col, x, y })}
            onContextMenu={(x, y) => setContext({ x, y })}
            onKeyDown={onKeyDown}
            onCopy={(e) => {
              if (editingRef.current) return;
              e.preventDefault();
              e.clipboardData.setData("text/plain", copy(false));
            }}
            onCut={(e) => {
              if (editingRef.current) return;
              e.preventDefault();
              e.clipboardData.setData("text/plain", copy(true));
            }}
            onPaste={(e) => {
              if (editingRef.current) return;
              e.preventDefault();
              paste(e.clipboardData.getData("text/plain"), e.clipboardData.getData("text/html"));
            }}
          />
        </div>
        {sheet.charts.length > 0 && (
          <SheetCharts
            sheet={sheet}
            valueAt={evaluate}
            onRemove={(id) => change((s) => ({ ...s, charts: s.charts.filter((g) => g.id !== id) }))}
            onRename={(id, title) => change((s) => ({ ...s, charts: s.charts.map((g) => (g.id === id ? { ...g, title } : g)) }))}
          />
        )}
      </div>

      {/* Bottom bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#f9fbfd] px-2 py-1 dark:border-slate-700 dark:bg-slate-900">
        <SheetTabs
          sheets={book.sheets}
          activeId={sheet.id}
          onSelect={switchSheet}
          onAdd={() => {
            if (book.sheets.length >= MAX_SHEETS) return warn(`A tracker can have at most ${MAX_SHEETS} sheets.`);
            endEdit(true);
            const added = blankSheet(uniqueName(bookRef.current!, `Sheet${book.sheets.length + 1}`));
            editSheets((list) => [...list, added], added.id);
            setSelection(ORIGIN);
          }}
          onRename={(id, name) => {
            const others = { sheets: bookRef.current!.sheets.filter((s) => s.id !== id) };
            editSheets((list) => list.map((s) => (s.id === id ? { ...s, name: uniqueName(others, name) } : s)));
          }}
          onDuplicate={(id) => {
            const source = bookRef.current!.sheets.find((s) => s.id === id)!;
            if (book.sheets.length >= MAX_SHEETS) return warn(`A tracker can have at most ${MAX_SHEETS} sheets.`);
            const made = { ...source, id: newId("s"), name: uniqueName(bookRef.current!, `Copy of ${source.name}`) };
            editSheets((list) => list.flatMap((s) => (s.id === id ? [s, made] : [s])), made.id);
          }}
          onMove={(id, by) =>
            editSheets((list) => {
              const next = [...list];
              const i = next.findIndex((s) => s.id === id);
              [next[i], next[i + by]] = [next[i + by], next[i]];
              return next;
            })
          }
          onDelete={(id) => {
            const list = bookRef.current!.sheets;
            const i = list.findIndex((s) => s.id === id);
            if (!window.confirm(`Delete the sheet "${list[i].name}"? You can undo this before saving.`)) return;
            editSheets((all) => all.filter((s) => s.id !== id), list[i === 0 ? 1 : i - 1].id);
            setSelection(ORIGIN);
          }}
        />
        <p className="ml-auto text-[11px] font-semibold text-slate-500" aria-live="polite">
          {hiddenRows.size > 0 && `${hiddenRows.size} row(s) filtered out · `}
          {stats
            ? `${stats.sum !== null ? `Sum: ${fmt(stats.sum)} · Avg: ${fmt(stats.average!)} · ` : ""}Count: ${stats.count}`
            : "Type to add to a box · Delete to clear it · Shift+Enter new line · Ctrl+S save"}
        </p>
      </div>

      {context && (
        <div data-popup role="menu" style={popupAt(context.x, context.y, 220, 420)} className="fixed z-[110] max-h-[26rem] w-56 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
          {contextItem("Cut", () => menuCopy(true))}
          {contextItem("Copy", () => menuCopy(false))}
          {contextItem("Paste", () => void menuPaste(false))}
          {contextItem("Paste values only", () => void menuPaste(true))}
          <hr className="my-1 border-slate-200 dark:border-slate-700" />
          {contextItem("Insert row above", () => insert("rowAbove"))}
          {contextItem("Insert row below", () => insert("rowBelow"))}
          {contextItem("Insert column left", () => insert("colLeft"))}
          {contextItem("Insert column right", () => insert("colRight"))}
          {contextItem("Delete rows", () => remove("rows"), true)}
          {contextItem("Delete columns", () => remove("cols"), true)}
          <hr className="my-1 border-slate-200 dark:border-slate-700" />
          {!isSingle(range) && contextItem("Merge cells", () => merge("all"))}
          {contextItem("Unmerge cells", actions.unmerge)}
          {contextItem("Clear contents", () => change((s) => clearValues(s, rangeRef.current)))}
          {contextItem("Insert link", actions.link)}
          {contextItem("Add or edit comment", actions.note)}
        </div>
      )}

      {filterMenu && activeFilter && (
        <div data-popup style={popupAt(filterMenu.x, filterMenu.y, 240, 360)} className="fixed z-[110] w-60 rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-800">
          <MenuItem onClick={() => sort(true)}><ArrowDownAZ className="h-3.5 w-3.5" /> Sort A → Z</MenuItem>
          <MenuItem onClick={() => sort(false)}><ArrowUpAZ className="h-3.5 w-3.5" /> Sort Z → A</MenuItem>
          <div className="mt-1 flex gap-3 border-t border-slate-200 px-2 pt-2 font-semibold text-[#0b57d0] dark:border-slate-700 dark:text-blue-300">
            <button type="button" className="cursor-pointer" onClick={() => setUnchecked([])}>Select all</button>
            <button type="button" className="cursor-pointer" onClick={() => setUnchecked(filterValues)}>Clear</button>
          </div>
          <ul className="mt-1 max-h-48 overflow-auto">
            {filterValues.map((v) => (
              <li key={v}>
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700">
                  <input type="checkbox" checked={!unchecked.includes(v)} onChange={(e) => setUnchecked(e.target.checked ? unchecked.filter((x) => x !== v) : [...unchecked, v])} />
                  <span className="truncate">{v || "(Blank)"}</span>
                </label>
              </li>
            ))}
            {!filterValues.length && <li className="px-2 py-1 text-slate-500">No values below the heading.</li>}
          </ul>
        </div>
      )}

      {dialog && (
        <ModalShell
          title={dialog.kind === "link" ? "Insert link" : "Comment"}
          subtitle={`Cell ${columnLetter(range.c1)}${range.r1 + 1}`}
          onClose={() => setDialog(null)}
          width="max-w-md"
          footer={
            <>
              <button type="button" onClick={() => setDialog(null)} className={TPL_BTN_GHOST}>Cancel</button>
              <button type="button" onClick={applyDialog} className={TPL_BTN}>{dialog.value.trim() ? "Apply" : "Remove"}</button>
            </>
          }
        >
          {dialog.kind === "link" ? (
            <input autoFocus value={dialog.value} maxLength={2000} placeholder="https://example.com" aria-label="Link address" onChange={(e) => setDialog({ ...dialog, value: e.target.value })} onKeyDown={(e) => e.key === "Enter" && applyDialog()} className={TPL_INPUT} />
          ) : (
            <textarea autoFocus rows={4} value={dialog.value} maxLength={1000} aria-label="Comment" onChange={(e) => setDialog({ ...dialog, value: e.target.value })} className={TPL_INPUT} />
          )}
          {message?.tone === "warn" && <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">{message.text}</p>}
        </ModalShell>
      )}
    </div>
  );
}
