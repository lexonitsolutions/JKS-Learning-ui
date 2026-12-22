"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { GraduationCap, Search } from "lucide-react";
import { CourseCard } from "@/components/marketing/course-card";
import { EmptyState } from "@/components/marketing/empty-state";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { Reveal } from "@/lib/motion/reveal";
import { transformBackendCourse } from "@/lib/data/courses-api";
import { apiUrl } from "@/lib/api/base-url";
import type { Course } from "@/lib/data/courses";

interface CourseCatalogGridProps {
  initialCourses: Course[];
  track?: string;
}

export function CourseCatalogGrid({ initialCourses, track }: CourseCatalogGridProps) {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [active, setActive] = useState<string | undefined>(track);
  const [query, setQuery] = useState("");
  const reducedMotion = useReducedMotion();
  const [isLoading, setIsLoading] = useState<boolean>(initialCourses.length === 0);

  useEffect(() => {
    // If we already have courses from SSR, we can quietly re-validate in background
    let isMounted = true;

    async function loadLiveCourses() {
      const urls = [apiUrl("/courses")];
      if (!urls[0].includes("localhost:4000") && window.location.hostname === "localhost") {
        urls.push("http://localhost:4000/courses");
      }

      for (const url of urls) {
        try {
          const res = await fetch(url, {
            cache: "no-store",
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(10000),
          });

          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && isMounted) {
              const live = data.map((item) => transformBackendCourse(item));
              setCourses(live);
              setIsLoading(false);
              return;
            }
          }
        } catch {
          // try next url
        }
      }

      if (isMounted) {
        setIsLoading(false);
      }
    }

    // Always fetch client-side if initial list was empty, or sync on mount
    loadLiveCourses();

    return () => {
      isMounted = false;
    };
  }, []);

  // Only tracks that actually have published courses get a filter.
  const tracks = useMemo(() => Array.from(new Set(courses.map((c) => c.track))).filter(Boolean), [courses]);
  const current = active && tracks.includes(active as Course["track"]) ? active : undefined;
  const q = query.trim().toLowerCase();
  const filtered = courses.filter(
    (c) =>
      (!current || c.track === current) &&
      (!q || `${c.title} ${c.summary} ${c.modules.map((m) => m.title).join(" ")}`.toLowerCase().includes(q)),
  );

  const choose = (t?: string) => {
    setActive(t);
    const url = new URL(window.location.href);
    if (t) url.searchParams.set("track", t);
    else url.searchParams.delete("track");
    window.history.replaceState(null, "", url);
  };

  const filterBar = (
    <div className="sticky top-16 z-20 -mx-6 mt-8 border-b border-slate-200/70 bg-white/75 px-6 py-3 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-950/70 lg:-mx-16 lg:px-16">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Course tracks" className="flex gap-1 overflow-x-auto rounded-2xl bg-slate-100/80 p-1 [scrollbar-width:none] dark:bg-slate-900/80">
          {[undefined, ...tracks].map((t) => {
            const on = current === t;
            return (
              <button
                key={t ?? "all"}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => choose(t)}
                className={`relative shrink-0 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                  on ? "text-white" : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {on ? (
                  <motion.span
                    layoutId="course-track-pill"
                    aria-hidden
                    transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 -z-0 rounded-xl bg-[#1E5EFF] shadow-md shadow-blue-600/30"
                  />
                ) : null}
                <span className="relative">{t ?? "All courses"}</span>
              </button>
            );
          })}
        </div>
        <label className="relative block sm:w-72">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ABAP, CDS, Fiori…"
            aria-label="Search courses"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition-colors focus:border-[#1E5EFF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>
      </div>
    </div>
  );

  if (isLoading && courses.length === 0) {
    return (
      <>
        {filterBar}
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-[26rem] animate-pulse rounded-3xl border border-slate-200/80 bg-slate-100/70 p-4 dark:border-slate-800/80 dark:bg-slate-900/60">
              <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
              <div className="mt-5 h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </>
    );
  }

  if (filtered.length === 0) {
    return (
      <>
        {courses.length > 0 ? filterBar : null}
        <EmptyState
          className="mt-10"
          icon={GraduationCap}
          title={courses.length === 0 ? "New SAP batches are being scheduled" : "No courses match that search"}
          body={
            courses.length === 0
              ? "Our SAP ABAP and S/4HANA programmes open for enrolment here soon. Register your interest and we will tell you as soon as a batch is published."
              : "Try a different word, or clear the filters to see every course."
          }
          primary={courses.length === 0 ? { href: "/register-course", label: "Register interest" } : undefined}
          secondary={courses.length === 0 ? { href: "/ai-mock-interview", label: "Try an AI mock interview" } : undefined}
        />
      </>
    );
  }

  return (
    <>
      {filterBar}
      <Reveal key={`${current ?? "all"}|${q}`} variant="stagger" className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((course) => (
          <div key={course.slug}>
            <CourseCard course={course} />
          </div>
        ))}
      </Reveal>
    </>
  );
}
