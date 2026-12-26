import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { PAGE_HEIGHT, PAGE_MARGIN, planPages, type PageSlice } from "./resume-pages";

export interface PdfExportOptions {
  orientation?: "portrait" | "landscape";
  format?: "a4" | "letter";
  marginMm?: number;
  scale?: number;
  filename?: string;
  singlePageFit?: boolean;
  /** Keep the document's own border, e.g. the certificate's blue frame. */
  keepFrame?: boolean;
  /** "resume": continue on more pages, never cutting through a line or a bullet point. */
  pageBreaks?: "resume";
}

interface ExtractedLink {
  url: string;
  relX: number;
  relY: number;
  relW: number;
  relH: number;
}
interface ExtractedText {
  text: string;
  relX: number;
  relY: number;
  fontSizePt: number;
}

/** Positions of the links and text inside an element, as fractions of its size. */
function readLinksAndText(element: HTMLElement): { links: ExtractedLink[]; texts: ExtractedText[] } {
  const doc = element.ownerDocument;
  const view = doc.defaultView ?? window;
  // Extract all clickable hyperlinks from the element for real PDF link annotations
  const extractedLinks: ExtractedLink[] = [];
  const elRect = element.getBoundingClientRect();
  const aTags = Array.from(element.querySelectorAll<HTMLAnchorElement>("a[href]"));

  aTags.forEach((a) => {
    const href = a.getAttribute("href") || a.href;
    if (!href || href === "#" || href.startsWith("javascript:")) return;
    const rect = a.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || elRect.width <= 0 || elRect.height <= 0) return;

    extractedLinks.push({
      url: href,
      relX: (rect.left - elRect.left) / elRect.width,
      relY: (rect.top - elRect.top) / elRect.height,
      relW: rect.width / elRect.width,
      relH: rect.height / elRect.height,
    });
  });

  // Extract text nodes for ATS searchable & selectable text layer
  const extractedTexts: ExtractedText[] = [];
  {
    try {
      const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const text = node.textContent?.trim();
        if (text && node.parentElement) {
          const parent = node.parentElement;
          const computed = view.getComputedStyle(parent);
          if (computed.display !== "none" && computed.visibility !== "hidden") {
            const range = doc.createRange();
            range.selectNode(node);
            const rect = range.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0 && elRect.width > 0 && elRect.height > 0) {
              const fontSizePx = parseFloat(computed.fontSize) || 11;
              const fontSizePt = Math.max(6, Math.min(22, fontSizePx * 0.75));
              extractedTexts.push({
                text,
                relX: (rect.left - elRect.left) / elRect.width,
                relY: (rect.top - elRect.top + rect.height * 0.78) / elRect.height,
                fontSizePt,
              });
            }
          }
        }
        node = walker.nextNode();
      }
    } catch {
      // non-fatal
    }
  }
  return { links: extractedLinks, texts: extractedTexts };
}

/**
 * Directly downloads an HTML element as a crisp, high-resolution PDF file
 * saved straight into the user's Downloads folder.
 *
 * Guarantees:
 * - 100% Light Mode enforcement during capture (no dark-mode wash-out or white-on-white text)
 * - Safe color translation so modern CSS (oklch, color-mix) converts cleanly to sRGB
 * - Proportional single-page fitting for resumes, certificates, and invoices so content
 *   never gets awkwardly sliced in half across pages.
 */
export async function downloadElementAsPdf(
  element: HTMLElement,
  filename: string,
  options?: PdfExportOptions
): Promise<void> {
  const orientation = options?.orientation || "portrait";
  const format = options?.format || "a4";
  const marginMm = options?.marginMm ?? 0;
  const scale = options?.scale ?? 2.5;

  // Pre-capture styling adjustments
  const originalBoxShadow = element.style.boxShadow;
  const originalTransform = element.style.transform;
  const originalTransition = element.style.transition;
  element.style.boxShadow = "none";
  element.style.transform = "none";
  element.style.transition = "none";

  const child = element.firstElementChild as HTMLElement | null;
  const originalChildShadow = child ? child.style.boxShadow : "";
  const originalChildRadius = child ? child.style.borderRadius : "";
  const originalChildTransition = child ? child.style.transition : "";
  if (child) {
    child.style.boxShadow = "none";
    if (!options?.keepFrame) child.style.borderRadius = "0px";
    child.style.transition = "none";
  }

  const originalHostGetComputedStyle = typeof window !== "undefined" ? window.getComputedStyle : null;
  let tempCanvas: HTMLCanvasElement | null = null;
  let tempCtx: CanvasRenderingContext2D | null = null;
  if (typeof document !== "undefined") {
    tempCanvas = document.createElement("canvas");
    tempCanvas.width = 1;
    tempCanvas.height = 1;
    tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
  }

  // html2canvas reads only the older colour formats. Each modern colour is painted
  // and read back, so gradients and shadows keep their other parts.
  const translated = new Map<string, string>();
  const toRgb = (color: string): string => {
    const known = translated.get(color);
    if (known) return known;
    let rgb = "rgb(15, 23, 42)";
    if (tempCtx && CSS.supports("color", color)) {
      tempCtx.clearRect(0, 0, 1, 1);
      tempCtx.fillStyle = color;
      tempCtx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = tempCtx.getImageData(0, 0, 1, 1).data;
      rgb = a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
    }
    translated.set(color, rgb);
    return rgb;
  };
  const safeColor = (str: string): string => {
    if (!str || !/(?:lab|lch|color-mix|color)\(|\bin (?:ok)?(?:lab|lch)\b/i.test(str)) return str;
    return str
      .replace(/\(in (?:ok)?(?:lab|lch)[^,()]*,\s*/gi, "(")
      .replace(/ in (?:ok)?(?:lab|lch)[^,()]*(?=,)/gi, "")
      .replace(/(?:oklab|oklch|lab|lch|color-mix|color)\((?:[^()]|\([^()]*\))*\)/gi, toRgb);
  };

  const createSafeComputedStyleProxy = (style: CSSStyleDeclaration) => {
    return new Proxy(style, {
      get(target, prop: string | symbol) {
        if (prop === "getPropertyValue") {
          return (propertyName: string) => {
            const val = target.getPropertyValue(propertyName);
            return typeof val === "string" ? safeColor(val) : val;
          };
        }
        const val = (target as any)[prop];
        if (typeof val === "string") {
          return safeColor(val);
        }
        if (typeof val === "function") {
          return val.bind(target);
        }
        return val;
      },
    });
  };

  if (typeof window !== "undefined" && originalHostGetComputedStyle) {
    window.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
      const style = originalHostGetComputedStyle(elt, pseudoElt);
      return createSafeComputedStyleProxy(style);
    };
  }

  if (typeof document !== "undefined" && (document as any).fonts) {
    try {
      await (document as any).fonts.ready;
    } catch {}
  }

  // Measured in the copy that is drawn: on a phone the page itself is laid out differently.
  let captured: ReturnType<typeof readLinksAndText> | null = null;
  let pages: PageSlice[] = [];
  // html2canvas finds the text baseline with a small inline image. The site's
  // "img { display: block }" breaks that and every line is drawn too low, away
  // from its bullet and across the page cut.
  const baselineFix = document.createElement("style");
  baselineFix.textContent = 'body > div[style*="visibility: hidden"] > img { display: inline !important; }';
  document.head.appendChild(baselineFix);

  try {
    const canvas = await html2canvas(element, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: 1280,
      imageTimeout: 15000,
      onclone: (clonedDoc, clonedElement) => {
        // 1. Force light theme on cloned document root and body
        clonedDoc.documentElement.classList.remove("dark");
        clonedDoc.documentElement.removeAttribute("data-theme");
        clonedDoc.documentElement.style.colorScheme = "light";
        clonedDoc.documentElement.style.backgroundColor = "#ffffff";
        clonedDoc.documentElement.style.color = "#0f172a";

        clonedDoc.body.classList.remove("dark");
        clonedDoc.body.removeAttribute("data-theme");
        clonedDoc.body.style.colorScheme = "light";
        clonedDoc.body.style.backgroundColor = "#ffffff";
        clonedDoc.body.style.color = "#0f172a";

        // 2. Inject rock-solid light-theme variables, font smoothing, and color definitions
        const styleOverride = clonedDoc.createElement("style");
        styleOverride.id = "jks-pdf-light-theme-override";
        styleOverride.textContent = `
          :root, html, body {
            color-scheme: light !important;
            --background: #ffffff !important;
            --foreground: #0f172a !important;
            --text-primary: #0f172a !important;
            --text-secondary: #334155 !important;
            --text-muted: #64748b !important;
            --color-slate-50: #f8fafc !important;
            --color-slate-100: #f1f5f9 !important;
            --color-slate-200: #e2e8f0 !important;
            --color-slate-300: #cbd5e1 !important;
            --color-slate-400: #94a3b8 !important;
            --color-slate-500: #64748b !important;
            --color-slate-600: #475569 !important;
            --color-slate-700: #334155 !important;
            --color-slate-800: #1e293b !important;
            --color-slate-900: #0f172a !important;
            --color-slate-950: #020617 !important;
            --color-primary-blue: #1e5eff !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
          }
          .dark, [data-theme="dark"] {
            color-scheme: light !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
          }
          #printable-resume-sheet,
          #printable-resume-sheet * {
            color-scheme: light !important;
            box-sizing: border-box !important;
            -webkit-font-smoothing: antialiased !important;
            -moz-osx-font-smoothing: grayscale !important;
            text-rendering: geometricPrecision !important;
          }
          #printable-resume-sheet {
            width: 794px !important;
            min-width: 794px !important;
            max-width: 794px !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
            transform: none !important;
            transition: none !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            margin: 0 auto !important;
            font-family: var(--font-inter), system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
          }
          #printable-resume-sheet .font-sans {
            font-family: var(--font-inter), system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
          }
          #printable-resume-sheet .font-serif {
            font-family: Georgia, Cambria, "Times New Roman", Times, serif !important;
          }
          #printable-resume-sheet .text-slate-900 { color: #0f172a !important; }
          #printable-resume-sheet .text-slate-800 { color: #1e293b !important; }
          #printable-resume-sheet .text-slate-700 { color: #334155 !important; }
          #printable-resume-sheet .text-slate-600 { color: #475569 !important; }
          #printable-resume-sheet .text-slate-500 { color: #64748b !important; }
          #printable-resume-sheet .text-black { color: #000000 !important; }
          #printable-resume-sheet .border-slate-200 { border-color: #e2e8f0 !important; }
          #printable-resume-sheet .border-slate-300 { border-color: #cbd5e1 !important; }
          #printable-resume-sheet .bg-slate-50 { background-color: #f8fafc !important; }
          #printable-resume-sheet .bg-slate-100 { background-color: #f1f5f9 !important; }
          #printable-resume-sheet .bg-white { background-color: #ffffff !important; }
        `;
        clonedDoc.head.appendChild(styleOverride);

        // 3. Reset cloned element attributes to canonical A4 dimensions (794px = 210mm at 96 DPI)
        const A4_WIDTH_PX = 794;
        clonedElement.style.width = `${A4_WIDTH_PX}px`;
        clonedElement.style.minWidth = `${A4_WIDTH_PX}px`;
        clonedElement.style.maxWidth = `${A4_WIDTH_PX}px`;
        clonedElement.style.backgroundColor = "#ffffff";
        clonedElement.style.color = "#0f172a";
        clonedElement.style.boxShadow = "none";
        clonedElement.style.borderRadius = "0px";
        if (!options?.keepFrame) clonedElement.style.border = "none";
        clonedElement.style.transform = "none";
        clonedElement.style.transition = "none";
        clonedElement.style.margin = "0 auto";
        clonedElement.style.boxSizing = "border-box";

        let parent = clonedElement.parentElement;
        while (parent && parent !== clonedDoc.body) {
          parent.style.width = `${A4_WIDTH_PX}px`;
          parent.style.minWidth = `${A4_WIDTH_PX}px`;
          parent.style.maxWidth = `${A4_WIDTH_PX}px`;
          parent.style.padding = "0";
          parent.style.margin = "0 auto";
          parent.style.overflow = "visible";
          parent = parent.parentElement;
        }
        clonedDoc.body.style.width = `${A4_WIDTH_PX}px`;
        clonedDoc.body.style.minWidth = `${A4_WIDTH_PX}px`;
        clonedDoc.body.style.overflow = "visible";

        const clonedChild = clonedElement.firstElementChild as HTMLElement | null;
        if (clonedChild && options?.keepFrame) {
          clonedChild.style.boxShadow = "none";
        } else if (clonedChild) {
          clonedChild.style.borderRadius = "0px";
          clonedChild.style.boxShadow = "none";
          clonedChild.style.transition = "none";
          clonedChild.style.borderLeft = "none";
          clonedChild.style.borderRight = "none";
          clonedChild.style.borderBottom = "none";
          if (!clonedChild.className.includes("border-t-")) {
            clonedChild.style.borderTop = "none";
          }
          // The resume's own bar colour, over the grey rule for ordinary borders.
          const barColor = clonedChild.style.borderTopColor;
          if (options?.pageBreaks && barColor) clonedChild.style.setProperty("border-top-color", barColor, "important");
        }

        // 4. Intercept clonedDoc.defaultView.getComputedStyle to translate any remaining lab/oklch colors
        try {
          const defaultView = clonedDoc.defaultView;
          if (defaultView) {
            const origClonedGetComputedStyle = defaultView.getComputedStyle.bind(defaultView);
            defaultView.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
              const style = origClonedGetComputedStyle(elt, pseudoElt);
              return createSafeComputedStyleProxy(style);
            };
          }
        } catch {
          // ignore
        }

        // 5. Sanitize SVG attributes (fill, stroke) in cloned document
        try {
          const svgNodes = clonedDoc.querySelectorAll("svg, path, circle, rect, line, polyline, polygon");
          svgNodes.forEach((node) => {
            const fill = node.getAttribute("fill");
            if (fill && /(?:lab|lch|oklab|oklch)\(/i.test(fill)) {
              node.setAttribute("fill", safeColor(fill));
            }
            const stroke = node.getAttribute("stroke");
            if (stroke && /(?:lab|lch|oklab|oklch)\(/i.test(stroke)) {
              node.setAttribute("stroke", safeColor(stroke));
            }
          });
        } catch {
          // ignore
        }

        if (options?.pageBreaks === "resume") {
          pages = planPages(clonedElement);
          captured = readLinksAndText(clonedElement);
        }
      },
    });

    const { links: extractedLinks, texts: extractedTexts } = captured ?? readLinksAndText(element);

    let imgData: string;
    try {
      imgData = canvas.toDataURL("image/jpeg", 0.98);
    } catch {
      imgData = canvas.toDataURL("image/png");
    }

    const pdf = new jsPDF({
      orientation,
      unit: "mm",
      format,
      compress: true,
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    // Use full available width with balanced margins
    const printableWidth = pdfWidth - marginMm * 2;
    const printableHeight = pdfHeight - marginMm * 2;

    const naturalImgHeight = (canvas.height * printableWidth) / canvas.width;

    // Single-page fit check: if singlePageFit option is requested (default for resumes) or naturally fits
    const shouldFitSinglePage = options?.singlePageFit ?? true;

    if (pages.length > 1) {
      // One image per page, cut where planPages found a clean gap.
      const px = canvas.width / element.offsetWidth;
      const mm = pdfWidth / element.offsetWidth;
      const sheetHeight = canvas.height / px;
      pages.forEach(({ start, end }, page) => {
        if (page > 0) pdf.addPage();
        const top = page > 0 ? PAGE_MARGIN : 0;
        const height = Math.min(end, sheetHeight) - start;
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = Math.max(1, Math.round(height * px));
        const ctx = slice.getContext("2d");
        if (!ctx) throw new Error("Could not draw the page.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, Math.round(start * px), slice.width, slice.height, 0, 0, slice.width, slice.height);
        pdf.addImage(slice.toDataURL("image/jpeg", 0.95), "JPEG", 0, top * mm, pdfWidth, height * mm, undefined, "FAST");

        const onPage = (relY: number) => relY * sheetHeight >= start && relY * sheetHeight < end;
        const pageY = (relY: number) => (relY * sheetHeight - start + top) * mm;
        extractedLinks.filter((l) => onPage(l.relY)).forEach((l) => {
          pdf.link(l.relX * pdfWidth, pageY(l.relY), l.relW * pdfWidth, l.relH * sheetHeight * mm, { url: l.url });
        });
        pdf.setFont("helvetica", "normal");
        extractedTexts.filter((t) => onPage(t.relY)).forEach((t) => {
          pdf.setFontSize(t.fontSizePt);
          pdf.text(t.text, t.relX * pdfWidth, pageY(t.relY), { renderingMode: "invisible" });
        });
        if (page > 0) {
          pdf.setFontSize(8);
          pdf.setTextColor(120, 130, 145);
          pdf.text(`Page ${page + 1} of ${pages.length}`, pdfWidth / 2, (PAGE_HEIGHT - 14) * mm, { align: "center" });
        }
      });
    } else if (shouldFitSinglePage || options?.pageBreaks === "resume" || naturalImgHeight <= printableHeight * 1.05) {
      // 1-page document: scale proportionally so full content fits on ONE single page
      const fitScale = Math.min(1, printableHeight / naturalImgHeight);
      const renderWidth = printableWidth * fitScale;
      const renderHeight = naturalImgHeight * fitScale;
      const xOffset = marginMm + (printableWidth - renderWidth) / 2;
      const yOffset = marginMm;

      pdf.addImage(
        imgData,
        "JPEG",
        xOffset,
        yOffset,
        renderWidth,
        renderHeight,
        undefined,
        "FAST"
      );

      // Embed clickable hyperlink annotations with exact scaled coordinates
      extractedLinks.forEach((link) => {
        const linkX = xOffset + link.relX * renderWidth;
        const linkY = yOffset + link.relY * renderHeight;
        const linkW = link.relW * renderWidth;
        const linkH = link.relH * renderHeight;
        try {
          pdf.link(linkX, linkY, linkW, linkH, { url: link.url });
        } catch {}
      });

      // Embed ATS selectable & searchable text with exact scaled coordinates
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(255, 255, 255);
      extractedTexts.forEach((t) => {
        const textX = xOffset + t.relX * renderWidth;
        const textY = yOffset + t.relY * renderHeight;
        try {
          pdf.setFontSize(Math.max(5, t.fontSizePt * fitScale));
          pdf.text(t.text, textX, textY, { renderingMode: 3 as any });
        } catch {}
      });
    } else {
      // Multi-page document: slice page-by-page at printableHeight only when multi-page is explicitly allowed
      let heightLeft = naturalImgHeight;
      let page = 0;

      while (heightLeft > 2) {
        if (page > 0) {
          pdf.addPage();
        }
        const pagePosition = marginMm - page * printableHeight;
        pdf.addImage(
          imgData,
          "JPEG",
          marginMm,
          pagePosition,
          printableWidth,
          naturalImgHeight,
          undefined,
          "FAST"
        );

        // Add links that belong to this page
        extractedLinks.forEach((link) => {
          const totalY = marginMm + link.relY * naturalImgHeight;
          const pageStartY = marginMm + page * printableHeight;
          const pageEndY = pageStartY + printableHeight;
          if (totalY >= pageStartY && totalY < pageEndY) {
            const pageY = totalY - pageStartY + marginMm;
            const linkX = marginMm + link.relX * printableWidth;
            const linkW = link.relW * printableWidth;
            const linkH = link.relH * naturalImgHeight;
            try {
              pdf.link(linkX, pageY, linkW, linkH, { url: link.url });
            } catch {}
          }
        });

        // Add ATS selectable text that belongs to this page
        pdf.setFont("helvetica", "normal");
        extractedTexts.forEach((t) => {
          const totalY = marginMm + t.relY * naturalImgHeight;
          const pageStartY = marginMm + page * printableHeight;
          const pageEndY = pageStartY + printableHeight;
          if (totalY >= pageStartY && totalY < pageEndY) {
            const pageY = totalY - pageStartY + marginMm;
            const textX = marginMm + t.relX * printableWidth;
            try {
              pdf.setFontSize(t.fontSizePt);
              pdf.text(t.text, textX, pageY, { renderingMode: "invisible" });
            } catch {}
          }
        });

        heightLeft -= printableHeight;
        page++;
      }
    }

    const safeFilename = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;

    // Direct Device Download: Uses Blob download to ensure file is saved straight to device
    const blob = pdf.output("blob");
    const blobUrl = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.style.display = "none";
    downloadAnchor.href = blobUrl;
    downloadAnchor.download = safeFilename;
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();

    setTimeout(() => {
      document.body.removeChild(downloadAnchor);
      URL.revokeObjectURL(blobUrl);
    }, 2000);
  } finally {
    baselineFix.remove();
    if (typeof window !== "undefined" && originalHostGetComputedStyle) {
      window.getComputedStyle = originalHostGetComputedStyle;
    }
    element.style.boxShadow = originalBoxShadow;
    element.style.transform = originalTransform;
    element.style.transition = originalTransition;
    if (child) {
      child.style.boxShadow = originalChildShadow;
      child.style.borderRadius = originalChildRadius;
      child.style.transition = originalChildTransition;
    }
  }
}
