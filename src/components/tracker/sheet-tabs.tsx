"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import type { Sheet } from "@/lib/sheet/model";
import { Menu, MenuItem, ToolButton } from "./menu";

interface Props {
  sheets: Sheet[];
  activeId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onMove: (id: string, by: -1 | 1) => void;
  onDelete: (id: string) => void;
}

/** The sheet tabs along the bottom edge. */
export function SheetTabs({ sheets, activeId, onSelect, onAdd, onRename, onDuplicate, onMove, onDelete }: Props) {
  const [renaming, setRenaming] = useState<string | null>(null);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <ToolButton label="Add sheet" onClick={onAdd}><Plus className="h-4 w-4" /></ToolButton>
      <Menu label="All sheets" up caret={false} trigger={<span aria-hidden className="text-base leading-none">≡</span>}>
        {(close) =>
          sheets.map((s) => (
            <MenuItem key={s.id} checked={s.id === activeId} onClick={() => { close(); onSelect(s.id); }}>{s.name}</MenuItem>
          ))
        }
      </Menu>
      <div role="tablist" aria-label="Sheets" className="flex min-w-0 flex-wrap items-stretch">
        {/* Tabs wrap rather than scroll, so their upward menus are never clipped. */}
        {sheets.map((s, i) => {
          const active = s.id === activeId;
          return (
            <div key={s.id} className={`flex shrink-0 items-center border-r border-slate-200 px-1 dark:border-slate-700 ${active ? "bg-[#e1e9f7] dark:bg-blue-950/60" : ""}`}>
              {renaming === s.id ? (
                <input
                  autoFocus
                  defaultValue={s.name}
                  maxLength={60}
                  aria-label="Sheet name"
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => {
                    setRenaming(null);
                    const name = e.target.value.trim();
                    if (name && name !== s.name) onRename(s.id, name);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") {
                      e.currentTarget.value = s.name;
                      e.currentTarget.blur();
                    }
                  }}
                  className="my-0.5 w-32 rounded border border-[#0b57d0] bg-white px-1.5 py-0.5 text-xs text-black outline-none"
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title="Double-click to rename"
                  onClick={() => onSelect(s.id)}
                  onDoubleClick={() => setRenaming(s.id)}
                  className={`max-w-40 cursor-pointer truncate px-2 py-1.5 text-xs font-semibold ${active ? "text-[#0b57d0] dark:text-blue-300" : "text-slate-600 dark:text-slate-300"}`}
                >
                  {s.name}
                </button>
              )}
              {active && (
                <Menu label={`Options for ${s.name}`} up caret={false} trigger={<ChevronDown className="h-3.5 w-3.5" />}>
                  {(close) => {
                    const run = (f: () => void) => () => { close(); f(); };
                    return (
                      <>
                        <MenuItem onClick={run(() => setRenaming(s.id))}>Rename</MenuItem>
                        <MenuItem onClick={run(() => onDuplicate(s.id))}>Duplicate</MenuItem>
                        <MenuItem disabled={i === 0} onClick={run(() => onMove(s.id, -1))}>Move left</MenuItem>
                        <MenuItem disabled={i === sheets.length - 1} onClick={run(() => onMove(s.id, 1))}>Move right</MenuItem>
                        <MenuItem danger disabled={sheets.length === 1} onClick={run(() => onDelete(s.id))}>Delete</MenuItem>
                      </>
                    );
                  }}
                </Menu>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
