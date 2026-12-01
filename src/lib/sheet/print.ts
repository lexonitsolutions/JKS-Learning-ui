/** Prints one sheet, keeping merged cells and formatting. */
import { cellAt, DEFAULT_WIDTH, key, lastFilledRow, parseKey, type Sheet } from "./model";
import { cellCss, defaultAlign, displayText, textCss } from "./view";
import type { Value } from "./formula";

export function printSheet(sheet: Sheet, title: string, hidden: Set<number>, valueAt: (r: number, c: number) => Value) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) return frame.remove();

  // Only the used area is printed.
  let lastRow = lastFilledRow(sheet);
  let lastCol = 0;
  for (const k of Object.keys(sheet.cells)) {
    const [r, c] = parseKey(k);
    lastRow = Math.max(lastRow, r);
    lastCol = Math.max(lastCol, c);
  }
  for (const m of sheet.merges) {
    lastRow = Math.max(lastRow, m.r2);
    lastCol = Math.max(lastCol, m.c2);
  }

  const style = doc.createElement("style");
  style.textContent =
    "@page{size:landscape;margin:10mm}body{margin:0;font-family:Calibri,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "h1{font-size:14px}table{border-collapse:collapse;table-layout:fixed;width:100%}td{border:1px solid #d0d0d0;padding:1px 3px;line-height:1.25}tr{page-break-inside:avoid}";
  doc.head.appendChild(style);
  doc.title = title;

  // Built with DOM nodes, so cell text is never parsed as markup.
  const heading = doc.createElement("h1");
  heading.textContent = title;
  const table = doc.createElement("table");
  const group = doc.createElement("colgroup");
  for (let c = 0; c <= lastCol; c++) {
    const col = doc.createElement("col");
    col.style.width = `${sheet.colWidths[c] ?? DEFAULT_WIDTH}px`;
    group.appendChild(col);
  }
  table.appendChild(group);
  const covered = new Set<string>();
  for (let r = 0; r <= lastRow; r++) {
    if (hidden.has(r)) continue;
    const tr = table.insertRow();
    for (let c = 0; c <= lastCol; c++) {
      if (covered.has(key(r, c))) continue;
      const merge = sheet.merges.find((m) => c === m.c1 && r >= m.r1 && r <= m.r2);
      const td = tr.insertCell();
      let at = { r, c };
      if (merge) {
        let span = 0;
        for (let y = r; y <= merge.r2; y++) {
          if (!hidden.has(y)) span++;
          for (let x = merge.c1; x <= merge.c2; x++) covered.add(key(y, x));
        }
        td.rowSpan = span;
        td.colSpan = merge.c2 - merge.c1 + 1;
        at = { r: merge.r1, c: merge.c1 };
      }
      const cell = cellAt(sheet, at.r, at.c);
      const value = valueAt(at.r, at.c);
      const css = cellCss(cell?.s);
      Object.assign(td.style, JSON.parse(JSON.stringify({ ...css, textAlign: css.textAlign ?? defaultAlign(value, cell?.s) })));
      const text = doc.createElement("div");
      Object.assign(text.style, JSON.parse(JSON.stringify(textCss(cell?.s))));
      text.textContent = displayText(cell, value);
      td.appendChild(text);
    }
  }
  doc.body.append(heading, table);
  win.addEventListener("afterprint", () => frame.remove());
  win.focus();
  win.print();
  // Some browsers do not fire afterprint for frames.
  setTimeout(() => frame.remove(), 60_000);
}
