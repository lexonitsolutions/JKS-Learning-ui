"use client";

import { useEffect } from "react";

/**
 * On phones, every table in the workspaces reads as a list of cards.
 *
 * The cards themselves are CSS (`table[data-cards]` in globals.css, below
 * 768px). They need to know which heading belongs to which cell, so this copies
 * the headings onto the cells and keeps doing so as rows load. Add
 * `data-table="keep"` to a table that must stay a grid.
 */
const text = (el: Element) => (el.textContent || "").replace(/\s+/g, " ").trim();
const set = (el: Element, name: string, value: string) => {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
};

function label(table: HTMLTableElement) {
  const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!headRow || table.dataset.table === "keep") return;
  const heads = [...headRow.cells].flatMap((th) => Array<string>(th.colSpan).fill(text(th)));

  // Changing `display` removes a table's meaning for screen readers; say it again.
  set(table, "role", "table");
  set(table, "data-cards", "");
  for (const section of [...table.tBodies, ...(table.tFoot ? [table.tFoot] : [])]) {
    set(section, "role", "rowgroup");
    for (const row of section.rows) {
      set(row, "role", "row");
      let column = 0;
      let titled = false;
      for (const cell of row.cells) {
        const head = heads[column] ?? "";
        const content = text(cell);
        let kind = "value";
        if (cell.colSpan > 1) kind = "wide";
        else if (!content && cell.querySelector('input[type="checkbox"]')) kind = "check";
        else if (/^(#|no\.?|s\.? ?no\.?|sr\.?.*)$/i.test(head)) kind = "index";
        else if (!titled) {
          kind = "title";
          titled = true;
        } else if (!head || /action|^(manage|inspect|options?)$|receipt$|^certificate$/i.test(head)) kind = "actions";
        else if (cell.querySelector("button, select, textarea, input, a.inline-flex") || content.length > 34) kind = "long";
        if (kind !== "check" && !content && !cell.querySelector("img, svg, button, input, select, a")) kind = "empty";
        set(cell, "role", "cell");
        set(cell, "data-cell", kind);
        set(cell, "data-label", head);
        column += cell.colSpan;
      }
    }
  }
}

export function TableCards() {
  useEffect(() => {
    let frame = 0;
    const run = () => {
      frame = 0;
      document.querySelectorAll<HTMLTableElement>("table").forEach(label);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(run);
    };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
