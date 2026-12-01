"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import { isSampleStory, type PublicStory } from "@/lib/data/success-stories-api";
import { fetchRepuReviews, type GoogleReview } from "@/lib/data/repu-reviews";
import { RepuCredit } from "@/components/common/repu-credit";
import { Marquee } from "@/components/ui/marquee";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { Avatar } from "./story-parts";
import { useReveal } from "./use-reveal";
import { dateLabel, roleLine } from "./story-utils";

/** "From → Now": every story that has both a starting point and an outcome, as a swipeable rail. */
export function TransitionRail({ stories }: { stories: PublicStory[] }) {
  const [revealRef, revealCls] = useReveal<HTMLDivElement>();
  const scroller = useRef<HTMLUListElement>(null);
  const items = stories.filter((s) => s.previousBackground && roleLine(s));
  if (items.length < 2) return null;

  const scrollBy = (dir: -1 | 1) =>
    scroller.current?.scrollBy({ left: dir * 320, behavior: "smooth" });

  return (
    <section aria-labelledby="ss-rail-title" className="bg-white py-16 dark:bg-surface lg:py-24">
      <div ref={revealRef} className={`${revealCls} mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12`}>
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="ss-bar mb-5" aria-hidden="true" />
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary-ink">Career transitions</p>
            <h2
              id="ss-rail-title"
              className="mt-3 text-balance text-[clamp(1.75rem,3.6vw,2.9rem)] font-semibold leading-[1.08] tracking-tight text-text-heading"
            >
              Where they started. Where they are now.
            </h2>
          </div>
          <div className="hidden gap-2 sm:flex">
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => scrollBy(d)}
                aria-label={d === -1 ? "Scroll transitions left" : "Scroll transitions right"}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border text-text-heading transition hover:bg-bg-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
              >
                {d === -1 ? <ChevronLeft className="h-5 w-5" aria-hidden="true" /> : <ChevronRight className="h-5 w-5" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ul
        ref={scroller}
        tabIndex={0}
        aria-label="Career transitions, scroll horizontally"
        className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-4 [scrollbar-width:none] sm:gap-5 sm:px-8 lg:px-[max(3rem,calc((100vw-1320px)/2+3rem))] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((s) => (
          <li
            key={s.id}
            className="group/t w-[84%] shrink-0 snap-start rounded-3xl border border-border bg-bg-light p-5 transition-[translate,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-xl sm:w-[320px] dark:bg-surface-secondary"
          >
            <div className="flex items-center gap-3">
              <Avatar story={s} size={44} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-heading">{s.studentName}</p>
                <p className="truncate text-xs text-text-body">{[s.course, dateLabel(s)].filter(Boolean).join(" · ")}</p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-white p-4 dark:bg-surface">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-body">Before</p>
              <p className="mt-1 text-sm font-medium text-text-heading">{s.previousBackground}</p>
            </div>
            <div className="relative z-10 -my-3 flex justify-center" aria-hidden="true">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E5EFF] text-white shadow-md transition-transform duration-500 group-hover/t:translate-y-1">
                <ArrowDown className="h-4 w-4" />
              </span>
            </div>
            <div className="rounded-2xl bg-[#0B1F3A] p-4 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7CB0FF]">Now</p>
              <p className="mt-1 text-sm font-medium">{roleLine(s)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface Voice {
  id: string;
  name: string;
  detail: string;
  quote: string;
  avatar: ReactNode;
  /** Set on Google reviews. */
  rating?: number;
}

function ReviewAvatar({ review }: { review: GoogleReview }) {
  const [failed, setFailed] = useState(false);
  return review.photo && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={review.photo} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)} className="h-10 w-10 shrink-0 rounded-full object-cover" />
  ) : (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-fill text-sm font-bold text-white">
      {review.author.charAt(0).toUpperCase()}
    </span>
  );
}

function VoiceCard({ voice, full = false }: { voice: Voice; full?: boolean }) {
  return (
    <figure
      className={`${full ? "w-full" : "w-[300px] shrink-0 sm:w-[360px]"} flex flex-col justify-between rounded-3xl border border-border bg-white p-6 text-text-heading shadow-sm dark:border-white/10 dark:bg-white/[0.05] dark:text-white`}
    >
      <div className="flex items-center justify-between gap-3">
        <Quote className="h-6 w-6 text-primary-blue" aria-hidden="true" />
        {voice.rating ? (
          <span className="inline-flex gap-0.5" role="img" aria-label={`${voice.rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} aria-hidden="true" className={`h-4 w-4 ${i <= voice.rating! ? "fill-[#FBBC05] text-[#FBBC05]" : "text-slate-300 dark:text-slate-600"}`} />
            ))}
          </span>
        ) : null}
      </div>
      {voice.quote ? (
        <blockquote className={`mt-4 break-words text-[0.95rem] leading-relaxed text-text-body ${full ? "whitespace-pre-line" : "line-clamp-5"}`}>
          {voice.quote}
        </blockquote>
      ) : (
        <p className="mt-4 text-[0.95rem] italic text-text-body">Rated {voice.rating} out of 5 on Google.</p>
      )}
      <figcaption className="mt-5 flex items-center gap-3">
        {voice.avatar}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{voice.name}</span>
          <span className="block truncate text-xs text-text-body">{voice.detail}</span>
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * Google reviews and learners' written words, drifting in two opposing rows
 * (static grid under reduced motion), with every one readable in full.
 */
export function VoicesWall({ stories }: { stories: PublicStory[] }) {
  const reduced = useReducedMotion();
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    void fetchRepuReviews(ctrl.signal).then((rows) => {
      if (!ctrl.signal.aborted) setReviews(rows);
    });
    return () => ctrl.abort();
  }, []);

  const items: Voice[] = [
    ...reviews.map((r) => ({
      id: r.id,
      name: r.author,
      detail: [r.ago, "Google"].filter(Boolean).join(" · "),
      quote: r.text,
      rating: r.rating,
      avatar: <ReviewAvatar review={r} />,
    })),
    ...stories
      .filter((s) => (s.testimonial || s.summary) && !isSampleStory(s))
      .map((s) => ({
        id: s.id,
        name: s.studentName,
        detail: roleLine(s) ?? s.course ?? "",
        quote: s.testimonial || s.summary || "",
        avatar: <Avatar story={s} size={40} />,
      })),
  ];
  if (items.length < 3) return null;
  const half = Math.ceil(items.length / 2);
  const rows = [items.slice(0, half), items.slice(half)];
  // Each card adds time to the loop, so a long row does not scroll faster.
  const duration = { "--duration": `${Math.max(60, half * 7)}s` } as CSSProperties;

  return (
    <section aria-labelledby="ss-voices-title" className="overflow-hidden bg-bg-light py-16 dark:bg-[#0B1F3A] lg:py-24">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <span className="ss-bar mb-5" aria-hidden="true" />
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary-ink">Voices</p>
        <h2
          id="ss-voices-title"
          className="mt-3 max-w-2xl text-balance text-[clamp(1.75rem,3.6vw,2.9rem)] font-semibold leading-[1.08] tracking-tight text-text-heading"
        >
          What learners say about the journey
        </h2>
      </div>

      {showAll || reduced ? (
        <div id="ss-voices-all" className="mx-auto mt-10 grid max-w-[1320px] items-start gap-4 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3 lg:px-12">
          {(showAll ? items : items.slice(0, 6)).map((v) => (
            <VoiceCard key={v.id} voice={v} full />
          ))}
        </div>
      ) : null}
      {!reduced && (
        // Kept mounted but hidden while the full list is open.
        <div className={`mt-10 space-y-4 ${showAll ? "hidden" : ""}`}>
          {rows.map((row, i) => (
            <Marquee key={i} pauseOnHover reverse={i === 1} repeat={3} style={duration}>
              {row.map((v) => (
                <VoiceCard key={v.id} voice={v} />
              ))}
            </Marquee>
          ))}
        </div>
      )}

      <div className="mt-8 flex flex-col items-center gap-2 px-5">
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="min-h-11 cursor-pointer rounded-full border border-border bg-white px-6 text-sm font-semibold text-primary-ink hover:bg-bg-light focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-blue/40 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
        >
          {showAll ? "Show fewer" : `Read all ${items.length} in full`}
        </button>
        {reviews.length > 0 && <RepuCredit />}
      </div>
    </section>
  );
}
