"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  BarChart3,
  Bold,
  Combine,
  Filter,
  Grid2x2,
  Italic,
  Link2,
  MessageSquarePlus,
  Minus,
  PaintBucket,
  Paintbrush,
  PanelTop,
  Plus,
  Printer,
  Redo2,
  RemoveFormatting,
  RotateCw,
  Rows3,
  Sigma,
  Strikethrough,
  TableRowsSplit,
  Underline,
  Undo2,
  WrapText,
} from "lucide-react";
import { DEFAULT_FONT_SIZE, FONT_FAMILIES, type BorderMode, type CellStyle, type Chart, type MergeMode, type NumberFormat } from "@/lib/sheet/model";
import { ColorPicker, Divider, Menu, MenuItem, TOOL_BTN, ToolButton } from "./menu";

export interface ToolbarActions {
  undo: () => void;
  redo: () => void;
  print: () => void;
  paint: () => void;
  zoom: (z: number) => void;
  style: (patch: Partial<CellStyle>) => void;
  clearFormat: () => void;
  borders: (mode: BorderMode, color: string) => void;
  merge: (mode: MergeMode) => void;
  unmerge: () => void;
  link: () => void;
  note: () => void;
  chart: (type: Chart["type"]) => void;
  filter: () => void;
  func: (name: string) => void;
  insert: (what: "rowAbove" | "rowBelow" | "colLeft" | "colRight") => void;
  remove: (what: "rows" | "cols") => void;
  freeze: (rows: number | null, cols: number | null) => void;
}

interface Props {
  actions: ToolbarActions;
  /** Style of the active cell, which drives the pressed states. */
  style: CellStyle;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  painting: boolean;
  merged: boolean;
  filtering: boolean;
  frozen: { rows: number; cols: number };
  /** One-based position of the active cell, for "freeze up to here". */
  active: { r: number; c: number };
}

const NUMBER_FORMATS: { id: NumberFormat | undefined; label: string; sample: string }[] = [
  { id: undefined, label: "Automatic", sample: "" },
  { id: "text", label: "Plain text", sample: "0012" },
  { id: "number", label: "Number", sample: "1,000.12" },
  { id: "percent", label: "Percent", sample: "10%" },
  { id: "currency", label: "Currency", sample: "₹1,000.12" },
  { id: "date", label: "Date", sample: "26-09-2026" },
];

const BORDERS: { id: BorderMode; label: string }[] = [
  { id: "all", label: "All borders" },
  { id: "outer", label: "Outer border" },
  { id: "inner", label: "Inner borders" },
  { id: "top", label: "Top border" },
  { id: "bottom", label: "Bottom border" },
  { id: "left", label: "Left border" },
  { id: "right", label: "Right border" },
  { id: "none", label: "Remove borders" },
];

const SELECT =
  "h-7 shrink-0 cursor-pointer rounded-md border border-transparent bg-transparent px-1 text-xs font-semibold text-slate-700 outline-none hover:bg-slate-200/70 focus:border-[#217346] dark:text-slate-200 dark:hover:bg-slate-700 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-800 dark:[&>option]:text-slate-100";
const ICON = "h-4 w-4";

export function SheetToolbar({ actions: a, style, zoom, canUndo, canRedo, painting, merged, filtering, frozen, active }: Props) {
  const size = style.fs ?? DEFAULT_FONT_SIZE;
  const decimals = style.dp ?? (style.nf === "currency" || style.nf === "number" ? 2 : 0);
  const HIcon = style.ha === "center" ? AlignCenter : style.ha === "right" ? AlignRight : AlignLeft;
  const VIcon =
    style.va === "top" ? AlignVerticalJustifyStart : style.va === "middle" ? AlignVerticalJustifyCenter : AlignVerticalJustifyEnd;
  const done = (close: () => void, run: () => void) => () => {
    close();
    run();
  };

  return (
    <div
      role="toolbar"
      aria-label="Spreadsheet tools"
      className="mx-2 mb-1.5 flex flex-wrap items-center gap-0.5 rounded-2xl bg-[#edf2fa] px-2 py-1 dark:bg-slate-800/80"
    >
      <ToolButton label="Undo (Ctrl+Z)" onClick={a.undo} disabled={!canUndo}><Undo2 className={ICON} /></ToolButton>
      <ToolButton label="Redo (Ctrl+Y)" onClick={a.redo} disabled={!canRedo}><Redo2 className={ICON} /></ToolButton>
      <ToolButton label="Print" onClick={a.print}><Printer className={ICON} /></ToolButton>
      <ToolButton label="Paint format" onClick={a.paint} active={painting}><Paintbrush className={ICON} /></ToolButton>
      <select aria-label="Zoom" title="Zoom" value={zoom} onChange={(e) => a.zoom(Number(e.target.value))} className={SELECT}>
        {[50, 75, 90, 100, 110, 125, 150, 200].map((z) => (
          <option key={z} value={z}>{z}%</option>
        ))}
      </select>
      <Divider />

      <ToolButton label="Format as currency" onClick={() => a.style({ nf: "currency", dp: 2 })} active={style.nf === "currency"}>₹</ToolButton>
      <ToolButton label="Format as percent" onClick={() => a.style({ nf: "percent", dp: 0 })} active={style.nf === "percent"}>%</ToolButton>
      <ToolButton label="Decrease decimal places" onClick={() => a.style({ dp: Math.max(0, decimals - 1) })}>.0←</ToolButton>
      <ToolButton label="Increase decimal places" onClick={() => a.style({ dp: Math.min(10, decimals + 1) })}>.00→</ToolButton>
      <Menu label="Number format" trigger="123">
        {(close) =>
          NUMBER_FORMATS.map((f) => (
            <MenuItem key={f.label} checked={style.nf === f.id} onClick={done(close, () => a.style({ nf: f.id, dp: undefined }))}>
              <span className="flex-1">{f.label}</span>
              <span className="pl-4 text-slate-400">{f.sample}</span>
            </MenuItem>
          ))
        }
      </Menu>
      <Divider />

      <select aria-label="Font" title="Font" value={style.ff ?? "Calibri"} onChange={(e) => a.style({ ff: e.target.value })} className={`${SELECT} w-28`}>
        {FONT_FAMILIES.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
      <Divider />
      <ToolButton label="Decrease font size" onClick={() => a.style({ fs: Math.max(6, size - 1) })}><Minus className="h-3.5 w-3.5" /></ToolButton>
      <input
        // Remounted when the active cell's size changes, so it can be typed in freely.
        key={size}
        type="number"
        min={6}
        max={72}
        defaultValue={size}
        aria-label="Font size"
        title="Font size"
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={(e) => {
          const n = Math.round(Number(e.target.value));
          if (n >= 6 && n <= 72 && n !== size) a.style({ fs: n });
        }}
        className="h-7 w-9 shrink-0 rounded-md border border-slate-400 bg-white text-center text-xs font-semibold text-slate-800 outline-none [appearance:textfield] focus:border-[#217346] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 [&::-webkit-inner-spin-button]:appearance-none"
      />
      <ToolButton label="Increase font size" onClick={() => a.style({ fs: Math.min(72, size + 1) })}><Plus className="h-3.5 w-3.5" /></ToolButton>
      <Divider />

      <ToolButton label="Bold (Ctrl+B)" active={!!style.b} onClick={() => a.style({ b: !style.b })}><Bold className={ICON} /></ToolButton>
      <ToolButton label="Italic (Ctrl+I)" active={!!style.i} onClick={() => a.style({ i: !style.i })}><Italic className={ICON} /></ToolButton>
      <ToolButton label="Underline (Ctrl+U)" active={!!style.u} onClick={() => a.style({ u: !style.u })}><Underline className={ICON} /></ToolButton>
      <ToolButton label="Strikethrough" active={!!style.s} onClick={() => a.style({ s: !style.s })}><Strikethrough className={ICON} /></ToolButton>
      <Menu
        label="Text colour"
        caret={false}
        trigger={
          <span className="flex flex-col items-center leading-none">
            <span className="text-[13px] font-bold">A</span>
            <span className="h-1 w-4 rounded-sm" style={{ backgroundColor: style.fc ?? "#000000" }} />
          </span>
        }
      >
        {(close) => <ColorPicker clearLabel="Default colour" onPick={(fc) => done(close, () => a.style({ fc }))()} />}
      </Menu>
      <Divider />

      <Menu
        label="Fill colour"
        caret={false}
        trigger={
          <span className="flex flex-col items-center">
            <PaintBucket className="h-3.5 w-3.5" />
            <span className="h-1 w-4 rounded-sm border border-slate-300" style={{ backgroundColor: style.bg ?? "#ffffff" }} />
          </span>
        }
      >
        {(close) => <ColorPicker clearLabel="No fill" onPick={(bg) => done(close, () => a.style({ bg }))()} />}
      </Menu>
      <Menu label="Borders" trigger={<Grid2x2 className={ICON} />}>
        {(close) => BORDERS.map((b) => <MenuItem key={b.id} onClick={done(close, () => a.borders(b.id, "#000000"))}>{b.label}</MenuItem>)}
      </Menu>
      <Menu label="Merge cells" active={merged} trigger={<Combine className={ICON} />}>
        {(close) => (
          <>
            <MenuItem onClick={done(close, () => a.merge("all"))}>Merge all</MenuItem>
            <MenuItem onClick={done(close, () => a.merge("vertically"))}>Merge vertically (rows)</MenuItem>
            <MenuItem onClick={done(close, () => a.merge("horizontally"))}>Merge horizontally (columns)</MenuItem>
            <MenuItem disabled={!merged} onClick={done(close, a.unmerge)}>Unmerge</MenuItem>
          </>
        )}
      </Menu>
      <Divider />

      <Menu label="Horizontal align" trigger={<HIcon className={ICON} />}>
        {(close) =>
          ([["left", "Left", AlignLeft], ["center", "Centre", AlignCenter], ["right", "Right", AlignRight]] as const).map(([id, label, Icon]) => (
            <MenuItem key={id} checked={style.ha === id} onClick={done(close, () => a.style({ ha: id }))}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </MenuItem>
          ))
        }
      </Menu>
      <Menu label="Vertical align" trigger={<VIcon className={ICON} />}>
        {(close) =>
          (["top", "middle", "bottom"] as const).map((id) => (
            <MenuItem key={id} checked={(style.va ?? "bottom") === id} onClick={done(close, () => a.style({ va: id }))}>
              <span className="capitalize">{id}</span>
            </MenuItem>
          ))
        }
      </Menu>
      <ToolButton label="Wrap text" active={style.wrap !== "clip"} onClick={() => a.style({ wrap: style.wrap === "clip" ? "wrap" : "clip" })}>
        <WrapText className={ICON} />
      </ToolButton>
      <Menu label="Text rotation" trigger={<RotateCw className={ICON} />}>
        {(close) =>
          ([[undefined, "None"], [45, "Tilt up"], [-45, "Tilt down"], [90, "Rotate up"], [-90, "Rotate down"]] as const).map(([rot, label]) => (
            <MenuItem key={label} checked={style.rot === rot} onClick={done(close, () => a.style({ rot }))}>{label}</MenuItem>
          ))
        }
      </Menu>
      <Divider />

      <ToolButton label="Insert link (Ctrl+K)" onClick={a.link}><Link2 className={ICON} /></ToolButton>
      <ToolButton label="Add comment" onClick={a.note}><MessageSquarePlus className={ICON} /></ToolButton>
      <Menu label="Insert chart" trigger={<BarChart3 className={ICON} />}>
        {(close) =>
          ([["bar", "Column chart"], ["line", "Line chart"], ["pie", "Pie chart"]] as const).map(([id, label]) => (
            <MenuItem key={id} onClick={done(close, () => a.chart(id))}>{label}</MenuItem>
          ))
        }
      </Menu>
      <ToolButton label={filtering ? "Remove filter" : "Create a filter"} active={filtering} onClick={a.filter}><Filter className={ICON} /></ToolButton>
      <Menu label="Functions" trigger={<Sigma className={ICON} />}>
        {(close) => ["SUM", "AVERAGE", "COUNT", "COUNTA", "MAX", "MIN"].map((f) => <MenuItem key={f} onClick={done(close, () => a.func(f))}>{f}</MenuItem>)}
      </Menu>
      <Divider />

      <Menu label="Insert or delete rows and columns" trigger={<><Rows3 className={ICON} /><span className="hidden 2xl:inline">Rows / Columns</span></>}>
        {(close) => (
          <>
            <MenuItem onClick={done(close, () => a.insert("rowAbove"))}>Insert row above</MenuItem>
            <MenuItem onClick={done(close, () => a.insert("rowBelow"))}>Insert row below</MenuItem>
            <MenuItem onClick={done(close, () => a.insert("colLeft"))}>Insert column left</MenuItem>
            <MenuItem onClick={done(close, () => a.insert("colRight"))}>Insert column right</MenuItem>
            <MenuItem danger onClick={done(close, () => a.remove("rows"))}><TableRowsSplit className="h-3.5 w-3.5" /> Delete selected rows</MenuItem>
            <MenuItem danger onClick={done(close, () => a.remove("cols"))}>Delete selected columns</MenuItem>
          </>
        )}
      </Menu>
      <Menu label="Freeze rows and columns" active={frozen.rows > 0 || frozen.cols > 0} trigger={<PanelTop className={ICON} />}>
        {(close) => (
          <>
            <MenuItem checked={frozen.rows === 0} onClick={done(close, () => a.freeze(0, null))}>No frozen rows</MenuItem>
            <MenuItem checked={frozen.rows === 1} onClick={done(close, () => a.freeze(1, null))}>Freeze 1 row (headings)</MenuItem>
            <MenuItem disabled={active.r > 10} onClick={done(close, () => a.freeze(active.r, null))}>Freeze up to row {active.r}</MenuItem>
            <MenuItem checked={frozen.cols === 0} onClick={done(close, () => a.freeze(null, 0))}>No frozen columns</MenuItem>
            <MenuItem checked={frozen.cols === 1} onClick={done(close, () => a.freeze(null, 1))}>Freeze 1 column</MenuItem>
            <MenuItem disabled={active.c > 5} onClick={done(close, () => a.freeze(null, active.c))}>Freeze up to selected column</MenuItem>
          </>
        )}
      </Menu>
      <button type="button" title="Clear formatting" aria-label="Clear formatting" onMouseDown={(e) => e.preventDefault()} onClick={a.clearFormat} className={TOOL_BTN}>
        <RemoveFormatting className={ICON} />
      </button>
    </div>
  );
}
