"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, ChevronLeft, ChevronRight, Clock, Crown, Sparkles, Star, Volume2 } from "lucide-react";
import type { CatalogCourse } from "@/app/(student)/dashboard/courses/page";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type Filter = "all" | "premium" | "free";

/**
 * "Latest courses" as a scrolling shelf: swipe on phones, arrows and a
 * progress bar on larger screens, so any number of courses fits in one row
 * instead of stacking down the page.
 */
export function LatestCoursesRail({
  courses,
  isBookmarked,
  onToggleBookmark,
  onHold,
  onHoldClick,
}: {
  courses: CatalogCourse[];
  isBookmarked: (slug: string) => boolean;
  onToggleBookmark: (course: CatalogCourse) => void;
  onHold: boolean;
  onHoldClick: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const railRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [scroll, setScroll] = useState({ progress: 0, canPrev: false, canNext: false, visible: 1 });

  const counts = useMemo(
    () => ({
      all: courses.length,
      premium: courses.filter((c) => c.isPremium).length,
      free: courses.filter((c) => !c.isPremium).length,
    }),
    [courses],
  );
  const shown = useMemo(
    () => courses.filter((c) => filter === "all" || (filter === "premium" ? c.isPremium : !c.isPremium)),
    [courses, filter],
  );

  const measure = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScroll({
      progress: max > 0 ? el.scrollLeft / max : 1,
      canPrev: el.scrollLeft > 4,
      canNext: el.scrollLeft < max - 4,
      visible: max > 0 ? el.clientWidth / el.scrollWidth : 1,
    });
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    // The observer reports the first size too, so no direct call is needed.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, shown.length]);

  const page = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: reducedMotion ? "auto" : "smooth" });
  };

  if (courses.length === 0) return null;

  const chip = (key: Filter, label: string) =>
    counts[key] > 0 && (
      <button
        key={key}
        type="button"
        onClick={() => {
          setFilter(key);
          railRef.current?.scrollTo({ left: 0 });
        }}
        aria-pressed={filter === key}
        className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
          filter === key
            ? "border-[#2563EB] bg-[#2563EB] text-white shadow-sm shadow-blue-500/30"
            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-surface-secondary dark:text-slate-300"
        }`}
      >
        {label} <span className="opacity-70">{counts[key]}</span>
      </button>
    );

  const arrow = (dir: 1 | -1, enabled: boolean) => (
    <button
      type="button"
      onClick={() => page(dir)}
      disabled={!enabled}
      aria-label={dir === 1 ? "Next courses" : "Previous courses"}
      className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-default disabled:opacity-35 disabled:hover:border-slate-200 disabled:hover:text-slate-700 dark:border-slate-700 dark:bg-surface-secondary dark:text-slate-200 sm:flex"
    >
      {dir === 1 ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
    </button>
  );

  const showFilters = counts.premium > 0 && counts.free > 0;

  return (
    <section aria-labelledby="latest-courses-heading" className="min-w-0">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 id="latest-courses-heading" className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-[#2563EB]" /> Latest courses
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-300">
              {courses.length} new
            </span>
          </h3>
          <p className="mt-0.5 hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
            Newly added tracks you have not joined yet.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {arrow(-1, scroll.canPrev)}
          {arrow(1, scroll.canNext)}
          <Link
            href="/dashboard/courses"
            className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-[#2563EB] hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {showFilters && (
        <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {chip("all", "All")}
          {chip("premium", "Premium")}
          {chip("free", "Free")}
        </div>
      )}

      <div className="relative">
        <div
          ref={railRef}
          onScroll={measure}
          style={{
            scrollbarWidth: "none",
            // Soft edges show there is more to scroll, on any background.
            maskImage: `linear-gradient(to right, ${scroll.canPrev ? "transparent" : "#000"} 0, #000 28px, #000 calc(100% - 36px), ${scroll.canNext ? "transparent" : "#000"} 100%)`,
            WebkitMaskImage: `linear-gradient(to right, ${scroll.canPrev ? "transparent" : "#000"} 0, #000 28px, #000 calc(100% - 36px), ${scroll.canNext ? "transparent" : "#000"} 100%)`,
          }}
          role="list"
          aria-label="Latest courses"
          className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-px-4 px-4 pb-3 pt-1 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:gap-4 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {shown.map((course) => (
            <div
              key={course.id}
              role="listitem"
              className="w-[78%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] 2xl:w-[calc((100%-3rem)/4)]"
            >
              <CourseCard
                course={course}
                bookmarked={isBookmarked(course.slug)}
                onToggleBookmark={() => onToggleBookmark(course)}
                onHold={onHold}
                onHoldClick={onHoldClick}
              />
            </div>
          ))}

          {/* Last stop: the full catalogue */}
          <div role="listitem" className="w-[60%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2.6)] lg:w-[calc((100%-2rem)/4)] 2xl:w-[calc((100%-3rem)/5)]">
            <Link
              href="/dashboard/courses"
              className="group flex h-full min-h-[280px] flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-slate-200 bg-white/60 p-5 text-center transition hover:border-[#2563EB] hover:bg-blue-50/60 dark:border-slate-700 dark:bg-surface-secondary/60 dark:hover:bg-blue-950/30"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-lg shadow-blue-500/30 transition-transform group-hover:scale-110">
                <ArrowRight className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white">See all courses</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Browse the full catalogue, bundles and free tracks.</span>
            </Link>
          </div>
        </div>

        {/* Where you are in the row */}
        {scroll.visible < 0.999 && (
          <div className="mx-auto mt-1 h-1 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" aria-hidden>
            <div
              className="h-full rounded-full bg-[#2563EB] transition-[margin] duration-150"
              style={{
                width: `${Math.max(18, scroll.visible * 100)}%`,
                marginLeft: `${scroll.progress * (100 - Math.max(18, scroll.visible * 100))}%`,
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}

function CourseCard({
  course,
  bookmarked,
  onToggleBookmark,
  onHold,
  onHoldClick,
}: {
  course: CatalogCourse;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  onHold: boolean;
  onHoldClick: () => void;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[20px] border border-slate-200/80 bg-white shadow-[0_4px_20px_rgb(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_18px_40px_-18px_rgba(37,99,235,0.45)] dark:border-slate-800/80 dark:bg-surface-secondary dark:hover:border-blue-500/40">
      <div className={`relative flex aspect-[16/9] w-full flex-col items-center justify-center overflow-hidden p-4 text-center ${course.thumbnailBg}`}>
        {course.thumbnail ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded URLs from any host */}
            <img
              src={course.thumbnail}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
          </>
        ) : (
          <>
            <div
              className="absolute inset-0 opacity-15"
              style={{ backgroundImage: "radial-gradient(circle at 50% 50%, white 1px, transparent 1px)", backgroundSize: "14px 14px" }}
            />
            <div className="relative z-10 space-y-1">
              <div className="text-[12px] font-black uppercase tracking-widest text-slate-200">{course.bannerTitle}</div>
              <div
                className={`bg-gradient-to-r ${course.gradientText || "from-blue-400 to-cyan-400"} bg-clip-text text-xl font-black uppercase tracking-wider text-transparent`}
              >
                {course.bannerSubtitle || course.title}
              </div>
            </div>
          </>
        )}

        <span
          className={`absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase backdrop-blur-md ${
            course.isPremium ? "bg-white/90 text-[#2563EB]" : "bg-emerald-500/90 text-white"
          }`}
        >
          {course.isPremium ? (
            <>
              <Crown className="h-3 w-3 fill-[#2563EB]" /> Premium
            </>
          ) : (
            "Free"
          )}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleBookmark();
          }}
          aria-label={bookmarked ? `Remove ${course.title} from bookmarks` : `Bookmark ${course.title}`}
          aria-pressed={bookmarked}
          className={`absolute right-2.5 top-2.5 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-md backdrop-blur-md transition-all duration-200 ${
            bookmarked ? "scale-105 bg-amber-500 text-white" : "bg-slate-900/60 text-white/85 hover:bg-slate-900/90 hover:text-white"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${bookmarked ? "fill-white" : ""}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h4 className="line-clamp-2 min-h-[2.5rem] text-[14px] font-extrabold leading-snug text-slate-900 dark:text-white">{course.title}</h4>
        <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {course.rating}
          </span>
          <span className="inline-flex items-center gap-1">
            <Volume2 className="h-3 w-3" /> {course.language}
          </span>
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{course.tagline}</p>

        <div className="mt-auto pt-3">
          {onHold ? (
            <button
              type="button"
              onClick={onHoldClick}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" /> Account on hold
            </button>
          ) : (
            <Link
              href={`/dashboard/courses/${course.slug}`}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition-colors hover:bg-blue-700"
            >
              Enroll now <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
