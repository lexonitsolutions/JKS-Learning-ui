"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, Filter } from "lucide-react";
import {
  cellAt,
  contains,
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  expandToMerges,
  key,
  mergeAt,
  rangeOf,
  type Range,
  type Sheet,
} from "@/lib/sheet/model";
import { cellCss, defaultAlign, displayText, textCss } from "@/lib/sheet/view";
import type { Value } from "@/lib/sheet/formula";
import { columnLetter } from "@/lib/utils/grid";

export interface CellPos {
  r: number;
  c: number;
}
export interface Selection {
  anchor: CellPos;
  focus: CellPos;
}
export interface Editing {
  r: number;
  c: number;
  value: string;
  /** Whether typing happens in the cell or in the formula bar. */
  source: "cell" | "bar";
}

interface Props {
  sheet: Sheet;
  selection: Selection;
  /** The selection after growing it around merged cells. */
  range: Range;
  hiddenRows: Set<number>;
  valueAt: (r: number, c: number) => Value;
  zoom: number;
  editing: Editing | null;
  filterRow: number | null;
  filteredCols: Set<number>;
  gridRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (s: Selection) => void;
  /** Fired when a mouse selection is finished. */
  onSelectEnd: () => void;
  onEditStart: (pos: CellPos) => void;
  onEditChange: (value: string) => void;
  onEditEnd: (commit: boolean, move?: [number, number]) => void;
  onResize: (axis: "col" | "row", index: number, size: number) => void;
  onFilterMenu: (col: number, x: number, y: number) => void;
  onContextMenu: (x: number, y: number) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onCopy: (e: React.ClipboardEvent) => void;
  onCut: (e: React.ClipboardEvent) => void;
  onPaste: (e: React.ClipboardEvent) => void;
}

const ROW_HEAD = 46;
const COL_HEAD = 22;
const GRID_LINE = "1px solid #e2e3e3";
const HEAD = "select-none border-b border-r border-[#c7c7c7] text-center text-[11px] font-medium text-[#444746]";

/** The cell area: headers, merged cells, selection, editing and resizing. */
export function SpreadsheetGrid(props: Props) {
  const { sheet, selection, range, hiddenRows, zoom, editing, gridRef } = props;
  const [sizing, setSizing] = useState<{ axis: "col" | "row"; index: number; size: number } | null>(null);
  const [tops, setTops] = useState<number[]>([]);
  const dragging = useRef<"cell" | "row" | "col" | null>(null);
  const { onSelectEnd } = props;

  useEffect(() => {
    const stop = () => {
      if (dragging.current) onSelectEnd();
      dragging.current = null;
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, [onSelectEnd]);

  const { r: fr, c: fc } = selection.focus;
  useEffect(() => {
    // The cell may be part of a merge, whose element carries the anchor position.
    const m = mergeAt(sheet, fr, fc);
    gridRef.current
      ?.querySelector(`[data-cell="${m ? `${m.r1}:${m.c1}` : `${fr}:${fc}`}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    // Scrolling follows the cursor only, not every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fr, fc]);

  const widthOf = (c: number) =>
    sizing?.axis === "col" && sizing.index === c ? sizing.size : (sheet.colWidths[c] ?? DEFAULT_WIDTH);
  const heightOf = (r: number) =>
    sizing?.axis === "row" && sizing.index === r ? sizing.size : (sheet.rowHeights[r] ?? DEFAULT_HEIGHT);

  // Wrapped text makes rows taller than declared, so frozen offsets are measured.
  useLayoutEffect(() => {
    if (!sheet.frozenRows) return;
    const rows = gridRef.current?.querySelectorAll<HTMLTableRowElement>("tbody tr");
    const next = Array.from({ length: sheet.frozenRows }, (_, i) => rows?.[i]?.offsetTop ?? 0);
    setTops((old) => (old.join() === next.join() ? old : next));
  });

  /** Merge anchors (with their visible size) and the cells they cover. */
  const spans = useMemo(() => {
    const anchors = new Map<string, { rowSpan: number; colSpan: number; r: number; c: number }>();
    const covered = new Set<string>();
    for (const m of sheet.merges) {
      const rows: number[] = [];
      for (let r = m.r1; r <= m.r2; r++) if (!hiddenRows.has(r)) rows.push(r);
      for (let r = m.r1; r <= m.r2; r++) for (let c = m.c1; c <= m.c2; c++) covered.add(key(r, c));
      if (!rows.length) continue;
      const at = key(rows[0], m.c1);
      covered.delete(at);
      anchors.set(at, { rowSpan: rows.length, colSpan: m.c2 - m.c1 + 1, r: m.r1, c: m.c1 });
    }
    return { anchors, covered };
  }, [sheet.merges, hiddenRows]);

  const lefts = useMemo(() => {
    const out: number[] = [];
    for (let c = 0, x = ROW_HEAD; c < sheet.cols; c++) {
      out.push(x);
      x += sheet.colWidths[c] ?? DEFAULT_WIDTH;
    }
    return out;
  }, [sheet.cols, sheet.colWidths]);

  const grab = () => gridRef.current?.focus({ preventScroll: true });
  const select = (anchor: CellPos, focus: CellPos) => props.onSelect({ anchor, focus });

  const startResize = (e: React.PointerEvent, axis: "col" | "row", index: number, from: number) => {
    e.preventDefault();
    e.stopPropagation();
    const origin = axis === "col" ? e.clientX : e.clientY;
    let size = from;
    const onMove = (ev: PointerEvent) => {
      const delta = ((axis === "col" ? ev.clientX : ev.clientY) - origin) / (zoom / 100);
      size = Math.round(Math.min(800, Math.max(axis === "col" ? 32 : 20, from + delta)));
      setSizing({ axis, index, size });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setSizing(null);
      if (size !== from) props.onResize(axis, index, size);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const openContext = (e: React.MouseEvent, pos: CellPos, whole?: "row" | "col") => {
    e.preventDefault();
    if (!contains(range, pos.r, pos.c)) {
      if (whole === "row") select({ r: pos.r, c: 0 }, { r: pos.r, c: sheet.cols - 1 });
      else if (whole === "col") select({ r: 0, c: pos.c }, { r: sheet.rows - 1, c: pos.c });
      else select(pos, pos);
    }
    props.onContextMenu(e.clientX, e.clientY);
  };

  const editorKeys = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      props.onEditEnd(false);
    } else if (e.key === "Enter" && (e.altKey || e.shiftKey || e.ctrlKey || e.metaKey)) {
      // A new line inside this box; plain Enter finishes the box.
      e.preventDefault();
      const el = e.currentTarget;
      const at = el.selectionStart;
      props.onEditChange(`${el.value.slice(0, at)}\n${el.value.slice(el.selectionEnd)}`);
      requestAnimationFrame(() => el.setSelectionRange(at + 1, at + 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      props.onEditEnd(true, [1, 0]);
    } else if (e.key === "Tab") {
      e.preventDefault();
      props.onEditEnd(true, [0, e.shiftKey ? -1 : 1]);
    }
  };

  const totalWidth = ROW_HEAD + Array.from({ length: sheet.cols }, (_, c) => widthOf(c)).reduce((s, w) => s + w, 0);
  const wholeRows = range.c1 === 0 && range.c2 === sheet.cols - 1;
  const wholeCols = range.r1 === 0 && range.r2 === sheet.rows - 1;

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={`Spreadsheet ${sheet.name}`}
      aria-rowcount={sheet.rows}
      aria-colcount={sheet.cols}
      tabIndex={0}
      onKeyDown={props.onKeyDown}
      onCopy={props.onCopy}
      onCut={props.onCut}
      onPaste={props.onPaste}
      // The sheet stays light in dark mode, like paper, so chosen colours read the same.
      className="h-full overflow-auto bg-[#f8f9fa] text-black outline-none [color-scheme:light]"
    >
      <table data-table="keep" className="border-separate border-spacing-0 bg-white" style={{ width: totalWidth, tableLayout: "fixed", zoom: zoom / 100 }}>
        <colgroup>
          <col style={{ width: ROW_HEAD }} />
          {Array.from({ length: sheet.cols }, (_, c) => (
            <col key={c} style={{ width: widthOf(c) }} />
          ))}
        </colgroup>
        <thead>
          <tr style={{ height: COL_HEAD }}>
            <th className={`${HEAD} sticky left-0 top-0 z-40 bg-[#f8f9fa]`}>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Select all cells"
                onClick={() => {
                  select({ r: 0, c: 0 }, { r: sheet.rows - 1, c: sheet.cols - 1 });
                  grab();
                }}
                className="h-full w-full cursor-pointer"
              />
            </th>
            {Array.from({ length: sheet.cols }, (_, c) => {
              const inside = c >= range.c1 && c <= range.c2;
              const frozen = c < sheet.frozenCols;
              return (
                <th
                  key={c}
                  scope="col"
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    props.onEditEnd(true);
                    dragging.current = e.pointerType === "mouse" ? "col" : null;
                    select({ r: 0, c: e.shiftKey ? selection.anchor.c : c }, { r: sheet.rows - 1, c });
                    setTimeout(grab);
                  }}
                  onPointerEnter={() => dragging.current === "col" && select({ r: 0, c: selection.anchor.c }, { r: sheet.rows - 1, c })}
                  onContextMenu={(e) => openContext(e, { r: 0, c }, "col")}
                  className={`${HEAD} sticky top-0 cursor-pointer ${frozen ? "z-40" : "z-30"} ${
                    inside ? (wholeCols ? "bg-[#0b57d0] !text-white" : "bg-[#d3e3fd]") : "bg-white"
                  }`}
                  style={frozen ? { left: lefts[c] } : undefined}
                >
                  {columnLetter(c)}
                  <span
                    aria-hidden
                    onPointerDown={(e) => startResize(e, "col", c, widthOf(c))}
                    className="absolute -right-1 top-0 z-10 h-full w-2.5 cursor-col-resize touch-none hover:bg-[#0b57d0]/50"
                  />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: sheet.rows }, (_, r) => {
            if (hiddenRows.has(r)) return null;
            const frozenRow = r < sheet.frozenRows;
            const top = COL_HEAD + (tops[r] !== undefined ? tops[r] - COL_HEAD : r * DEFAULT_HEIGHT);
            const lastFrozenRow = r === sheet.frozenRows - 1;
            const insideRow = r >= range.r1 && r <= range.r2;
            return (
              <tr key={r} style={{ height: heightOf(r) }}>
                <th
                  scope="row"
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    props.onEditEnd(true);
                    dragging.current = e.pointerType === "mouse" ? "row" : null;
                    select({ r: e.shiftKey ? selection.anchor.r : r, c: 0 }, { r, c: sheet.cols - 1 });
                    setTimeout(grab);
                  }}
                  onPointerEnter={() => dragging.current === "row" && select({ r: selection.anchor.r, c: 0 }, { r, c: sheet.cols - 1 })}
                  onContextMenu={(e) => openContext(e, { r, c: 0 }, "row")}
                  className={`${HEAD} sticky left-0 cursor-pointer ${frozenRow ? "z-40" : "z-20"} ${
                    insideRow ? (wholeRows ? "bg-[#0b57d0] !text-white" : "bg-[#d3e3fd]") : "bg-white"
                  } ${lastFrozenRow ? "!border-b-[3px] !border-b-[#b7b7b7]" : ""}`}
                  style={frozenRow ? { top } : undefined}
                >
                  {r + 1}
                  <span
                    aria-hidden
                    onPointerDown={(e) => startResize(e, "row", r, heightOf(r))}
                    className="absolute -bottom-1 left-0 z-10 h-2.5 w-full cursor-row-resize touch-none hover:bg-[#0b57d0]/50"
                  />
                </th>
                {Array.from({ length: sheet.cols }, (_, c) => {
                  if (spans.covered.has(key(r, c))) return null;
                  const span = spans.anchors.get(key(r, c));
                  // A merged area is addressed by its top-left cell, even if that row is filtered out.
                  const pos = span ? { r: span.r, c: span.c } : { r, c };
                  const area: Range = span
                    ? expandToMerges(sheet, rangeOf(pos, pos))
                    : { r1: r, c1: c, r2: r, c2: c };
                  const cell = cellAt(sheet, pos.r, pos.c);
                  const value = props.valueAt(pos.r, pos.c);
                  const inRange =
                    area.r1 >= range.r1 && area.r2 <= range.r2 && area.c1 >= range.c1 && area.c2 <= range.c2;
                  const isFocus = contains(area, fr, fc);
                  const isEditing = editing?.source === "cell" && editing.r === pos.r && editing.c === pos.c;
                  const frozenCol = c < sheet.frozenCols;
                  const css = cellCss(cell?.s);
                  const style: CSSProperties = {
                    ...css,
                    textAlign: css.textAlign ?? defaultAlign(value, cell?.s),
                    borderTop: css.borderTop,
                    borderLeft: css.borderLeft,
                    borderRight: css.borderRight ?? (c + (span?.colSpan ?? 1) === sheet.frozenCols ? "3px solid #b7b7b7" : GRID_LINE),
                    borderBottom: css.borderBottom ?? (lastFrozenRow ? "3px solid #b7b7b7" : GRID_LINE),
                    backgroundColor: css.backgroundColor ?? "#ffffff",
                    ...(frozenRow || frozenCol
                      ? {
                          position: "sticky",
                          top: frozenRow ? top : undefined,
                          left: frozenCol ? lefts[c] : undefined,
                          zIndex: frozenRow && frozenCol ? 25 : frozenRow ? 15 : 10,
                        }
                      : { position: "relative" }),
                  };
                  const filterHere = props.filterRow === pos.r;
                  const typing = editing && editing.r === pos.r && editing.c === pos.c ? editing.value : null;
                  return (
                    <Fragment key={c}>
                      <td
                        data-cell={`${pos.r}:${pos.c}`}
                        role="gridcell"
                        aria-selected={inRange}
                        rowSpan={span?.rowSpan}
                        colSpan={span?.colSpan}
                        title={[cell?.note && `Comment: ${cell.note}`, cell?.link && `Link: ${cell.link}`].filter(Boolean).join("\n") || undefined}
                        onPointerDown={(e) => {
                          if (e.button !== 0 || isEditing) return;
                          props.onEditEnd(true);
                          // A second tap on the selected cell edits it, which also works on touch screens.
                          if (isFocus && !e.shiftKey && e.pointerType !== "mouse") {
                            e.preventDefault();
                            props.onEditStart(pos);
                            return;
                          }
                          dragging.current = e.pointerType === "mouse" ? "cell" : null;
                          select(e.shiftKey ? selection.anchor : pos, pos);
                          if (e.pointerType !== "mouse") setTimeout(props.onSelectEnd);
                          setTimeout(grab);
                        }}
                        onPointerEnter={() => dragging.current === "cell" && select(selection.anchor, pos)}
                        onDoubleClick={() => props.onEditStart(pos)}
                        onContextMenu={(e) => openContext(e, pos)}
                        className="cursor-cell px-[3px] py-0 leading-[1.25]"
                        style={style}
                      >
                        <div
                          className={cell?.link ? "text-[#1155cc] underline" : undefined}
                          style={
                            typing !== null
                              ? // While typing, the text being entered sizes the row, so the box grows with it.
                                { whiteSpace: "pre-wrap", overflowWrap: "anywhere", paddingTop: 2, paddingBottom: 2, paddingRight: 0, visibility: isEditing ? "hidden" : undefined }
                              : { ...textCss(cell?.s), overflow: "hidden", paddingRight: filterHere ? 16 : undefined }
                          }
                        >
                          {typing !== null ? (
                            `${typing}\u200b`
                          ) : cell?.link ? (
                            <a href={cell.link} target="_blank" rel="noopener noreferrer" onPointerDown={(e) => e.stopPropagation()} style={{ color: cell.s?.fc }}>
                              {displayText(cell, value) || cell.link}
                            </a>
                          ) : (
                            displayText(cell, value)
                          )}
                        </div>
                        {cell?.note && (
                          <span aria-label="Has a comment" className="absolute right-0 top-0 h-0 w-0 border-l-[7px] border-t-[7px] border-l-transparent border-t-[#f9ab00]" />
                        )}
                        {filterHere && (
                          <button
                            type="button"
                            aria-label={`Filter column ${columnLetter(c)}`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => props.onFilterMenu(c, e.clientX, e.clientY)}
                            className={`absolute bottom-0.5 right-0.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded border ${
                              props.filteredCols.has(c) ? "border-[#137333] bg-[#137333] text-white" : "border-slate-300 bg-white text-slate-600"
                            }`}
                          >
                            {props.filteredCols.has(c) ? <Filter className="h-2.5 w-2.5" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                        )}
                        {inRange && !isFocus && <span aria-hidden className="pointer-events-none absolute inset-0 bg-[#0b57d0]/10" />}
                        {isFocus && <span aria-hidden className="pointer-events-none absolute -inset-px border-2 border-[#0b57d0]" />}
                        {isEditing && (
                          <textarea
                            autoFocus
                            aria-label={`Editing ${columnLetter(pos.c)}${pos.r + 1}`}
                            value={editing.value}
                            maxLength={4000}
                            onChange={(e) => props.onEditChange(e.target.value)}
                            onKeyDown={editorKeys}
                            onBlur={() => props.onEditEnd(true)}
                            onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
                            onPointerDown={(e) => e.stopPropagation()}
                            className="absolute inset-0 z-30 h-full w-full resize-none overflow-hidden border-2 border-[#0b57d0] bg-white px-[1px] py-0 text-left leading-[1.25] text-black outline-none [overflow-wrap:anywhere]"
                          />
                        )}
                      </td>
                    </Fragment>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
