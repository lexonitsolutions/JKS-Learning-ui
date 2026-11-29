import Script from "next/script";
import { REPU_WIDGET_KEY } from "@/lib/data/repu-reviews";

/**
 * JKS Learning's Google reviews, drawn by RepU. Layout, theme and which star
 * ratings appear are set in the RepU dashboard, not here.
 *
 * The script is loaded once and watches the page, so the carousel also appears
 * when a visitor arrives here through in-site navigation. It leaves the box
 * empty if RepU cannot be reached.
 */
export function RepuReviews({ className = "" }: { className?: string }) {
  return (
    // The widget has a light design, so it keeps a light surface in dark mode too.
    <section aria-label="Google reviews" className={`has-[>div:empty]:hidden rounded-2xl bg-white p-3 sm:p-5 ${className}`}>
      <div data-repu-inline={REPU_WIDGET_KEY} />
      <Script src="https://business.repu.ai/widget/reviews.js" strategy="afterInteractive" />
    </section>
  );
}
