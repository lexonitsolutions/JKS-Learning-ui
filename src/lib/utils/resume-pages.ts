/** A4 at 96 DPI, the width the resume sheet is always drawn at. */
export const SHEET_WIDTH = 794;
export const PAGE_HEIGHT = 1123;
/** White space at the page edges where a resume continues on another page. */
export const PAGE_MARGIN = 40;
/** A resume this little over one page is made slightly smaller instead of leaving a few lines on page two. */
const SHRINK_LIMIT = PAGE_HEIGHT * 1.12;

export interface PageSlice {
  /** Top and bottom of this page's part of the sheet, in sheet pixels. */
  start: number;
  end: number;
}

type Span = [number, number];

function merge(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a < last[1] - 0.5) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** The lowest place to end the page that cuts through none of the spans. */
function lastGap(spans: Span[], limit: number): number {
  const cut = spans.find(([a, b]) => a < limit && b > limit);
  return cut ? cut[0] : limit;
}

/**
 * Splits a resume into A4 pages without cutting through a line, a bullet point,
 * or a heading and the first thing under it. One slice means it fits one page.
 */
export function planPages(sheet: HTMLElement): PageSlice[] {
  const box = sheet.getBoundingClientRect();
  if (!box.width) return [{ start: 0, end: PAGE_HEIGHT }];
  const scale = box.width / SHEET_WIDTH;
  const span = (r: { top: number; bottom: number }): Span => [(r.top - box.top) / scale, (r.bottom - box.top) / scale];

  const doc = sheet.ownerDocument;
  const lines: Span[] = [];
  const walker = doc.createTreeWalker(sheet, 4 /* text */);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    const range = doc.createRange();
    range.selectNodeContents(node);
    for (const r of Array.from(range.getClientRects())) if (r.width && r.height) lines.push(span(r));
  }
  if (!lines.length) return [{ start: 0, end: PAGE_HEIGHT }];
  lines.sort((a, b) => a[0] - b[0]);

  const contentEnd = Math.max(...lines.map((l) => l[1])) + 8;
  if (contentEnd <= SHRINK_LIMIT) return [{ start: 0, end: Math.max(PAGE_HEIGHT, contentEnd + 24) }];

  const blocks = Array.from(sheet.querySelectorAll("li")).map((li) => span(li.getBoundingClientRect()));
  for (const h of Array.from(sheet.querySelectorAll("h2, h3"))) {
    const [top, bottom] = span(h.getBoundingClientRect());
    const next = lines.find((l) => l[0] >= bottom - 2);
    blocks.push([top, next ? next[1] : bottom]);
  }
  for (const list of Array.from(sheet.querySelectorAll("ul"))) {
    // A job or project title stays with its first point.
    const first = list.querySelector("li");
    if (list.parentElement && first) {
      blocks.push([span(list.parentElement.getBoundingClientRect())[0], span(first.getBoundingClientRect())[1]]);
    }
  }
  const lineSpans = merge(lines);
  const keep = merge([...lines, ...blocks]);

  const pages: PageSlice[] = [];
  let start = 0;
  while (pages.length < 12) {
    const room = PAGE_HEIGHT - PAGE_MARGIN * (pages.length ? 2 : 1);
    if (contentEnd - start <= room) {
      pages.push({ start, end: contentEnd });
      break;
    }
    const limit = start + room;
    // Side-by-side columns can leave no good gap; then only whole lines are kept.
    const end = [lastGap(keep, limit), lastGap(lineSpans, limit)].find((y) => y > start + room * 0.6) ?? limit;
    pages.push({ start, end });
    // The next page begins at its first line, not at the empty space before it.
    start = Math.max(end, Math.min(...keep.filter(([a]) => a >= end - 1).map(([a]) => a), contentEnd) - 2);
  }
  return pages;
}
