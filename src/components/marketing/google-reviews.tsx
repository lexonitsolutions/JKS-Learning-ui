"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { fetchGoogleReviews, type GoogleReviewsPayload } from "@/lib/data/site-videos-api";
import { safeExternalUrl } from "@/lib/utils/safe-url";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type Review = NonNullable<GoogleReviewsPayload["data"]>["reviews"][number];

function GoogleWordmark() {
  const letters: [string, string][] = [
    ["G", "#4285F4"], ["o", "#EA4335"], ["o", "#FBBC05"], ["g", "#4285F4"], ["l", "#34A853"], ["e", "#EA4335"],
  ];
  return (
    <span aria-label="Google" className="font-bold tracking-tight">
      {letters.map(([l, c], i) => (
        <span key={i} aria-hidden="true" style={{ color: c }}>{l}</span>
      ))}
    </span>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden="true" className={`h-4 w-4 ${i <= Math.round(value) ? "fill-[#FBBC05] text-[#FBBC05]" : "text-slate-300 dark:text-slate-600"}`} />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const [expanded, setExpanded] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const profile = safeExternalUrl(review.authorUrl);
  const photo = safeExternalUrl(review.authorPhotoUrl);
  const long = review.text.length > 220;
  return (
    <figure className="flex h-full flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800/80 dark:bg-surface-secondary">
      <figcaption className="flex items-center gap-3">
        {photo && !photoFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setPhotoFailed(true)} className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-fill text-sm font-bold text-white">
            {review.authorName.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="min-w-0">
          {profile ? (
            <a href={profile} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-semibold text-text-heading hover:underline">
              {review.authorName}
            </a>
          ) : (
            <span className="block truncate text-sm font-semibold text-text-heading">{review.authorName}</span>
          )}
          {review.relativeTime && <span className="block text-[11px] text-text-body">{review.relativeTime}</span>}
        </span>
      </figcaption>
      <div className="mt-3"><Stars value={review.rating} /></div>
      {review.text && (
        <>
          <blockquote className={`mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-text-body ${expanded ? "" : "line-clamp-5"}`}>
            {review.text}
          </blockquote>
          {long && (
            <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 cursor-pointer self-start text-xs font-semibold text-primary-blue">
              {expanded ? "Show less" : "Read more"}
            </button>
          )}
        </>
      )}
    </figure>
  );
}

/** Live Google reviews as a carousel. Renders nothing when none are available. */
export function GoogleReviews() {
  const [data, setData] = useState<GoogleReviewsPayload["data"]>(null);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const rail = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchGoogleReviews(ctrl.signal)
      .then((r) => setData(r.available ? r.data : null))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);

  const step = (dir: 1 | -1) => {
    const el = rail.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
    if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: "smooth" });
    else if (dir === -1 && el.scrollLeft < 8) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
    else el.scrollBy({ left: dir * (card.offsetWidth + 16), behavior: "smooth" });
  };

  useEffect(() => {
    if (!data || paused || reduced) return;
    const timer = setInterval(() => !document.hidden && step(1), 6000);
    return () => clearInterval(timer);
  }, [data, paused, reduced]);

  if (!data || data.reviews.length === 0) return null;
  const maps = safeExternalUrl(data.mapsUrl);
  const arrow =
    "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200";

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Google reviews"
      className="mt-12"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-lg"><GoogleWordmark /></span>
          <span className="text-sm font-semibold text-text-heading">Reviews</span>
          {data.rating !== null && (
            <span className="flex items-center gap-2 text-sm text-text-body">
              <b className="text-text-heading">{data.rating.toFixed(1)}</b>
              <Stars value={data.rating} />
              {data.totalRatings !== null && <span>({data.totalRatings.toLocaleString("en-IN")} ratings)</span>}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {maps && (
            <a href={maps} target="_blank" rel="noopener noreferrer" className="mr-1 text-sm font-semibold text-primary-blue hover:underline">
              See all on Google Maps
            </a>
          )}
          <button type="button" onClick={() => step(-1)} aria-label="Previous review" className={arrow}><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => step(1)} aria-label="Next review" className={arrow}><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <ul ref={rail} className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.reviews.map((r, i) => (
          <li key={`${r.authorName}-${i}`} className="w-[86%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)]">
            <ReviewCard review={r} />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-text-body">Reviews are provided by Google and shown as written, in Google&apos;s order of relevance.</p>
    </section>
  );
}
