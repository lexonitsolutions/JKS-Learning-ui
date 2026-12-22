import Link from "next/link";
import { ArrowUpRight, Clock, Layers, Star, Users } from "lucide-react";
import { TiltCard } from "@/components/interactions/tilt-card";
import { CourseThumbnail } from "@/components/common/course-thumbnail";
import type { Course } from "@/lib/data/courses";

export function CourseCard({ course }: { course: Course }) {
  const modules = (course.syllabus?.modules?.length ? course.syllabus.modules : course.modules) ?? [];
  const chips = modules.map((m) => m.title).filter(Boolean).slice(0, 3);
  const more = Math.max(0, modules.length - chips.length);

  return (
    <TiltCard className="h-full" rounded="rounded-3xl">
      <Link
        href={`/courses/${course.slug}`}
        className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_40px_-24px_rgba(11,31,58,0.35)] transition-shadow duration-300 hover:shadow-[0_24px_60px_-28px_rgba(30,94,255,0.45)] dark:border-slate-800/80 dark:bg-surface-secondary"
      >
        <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
          <div className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.06]">
            <CourseThumbnail src={course.thumbnail} title={course.title} track={course.track} className="h-full w-full" aspectRatio="16/9" />
          </div>
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/0 to-transparent" />
          <div className="absolute left-3 top-3 flex gap-1.5">
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10.5px] font-bold text-slate-800 shadow-sm backdrop-blur dark:bg-slate-900/85 dark:text-slate-100">
              {course.level}
            </span>
            <span className="rounded-full bg-[#1E5EFF]/90 px-2.5 py-1 text-[10.5px] font-bold text-white shadow-sm backdrop-blur">
              {course.track}
            </span>
          </div>
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {course.rating > 0 ? course.rating.toFixed(1) : "New"}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <h3 className="line-clamp-2 text-base font-black leading-snug tracking-tight text-slate-900 transition-colors group-hover:text-[#1E5EFF] dark:text-white dark:group-hover:text-blue-400 sm:text-lg">
            {course.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{course.summary}</p>

          {chips.length > 0 ? (
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {chips.map((t) => (
                <span key={t} className="max-w-full truncate rounded-lg border border-blue-100 bg-blue-50/70 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300">
                  {t}
                </span>
              ))}
              {more > 0 ? (
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">+{more} more</span>
              ) : null}
            </div>
          ) : null}

          <div className="mb-4 mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {course.durationWeeks} weeks</span>
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {course.studentsEnrolled.toLocaleString("en-IN")} learners</span>
            {modules.length > 0 ? (
              <span className="inline-flex items-center gap-1"><Layers className="h-3.5 w-3.5" /> {modules.length} modules</span>
            ) : null}
          </div>

          <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
              &#8377;{course.price.toLocaleString("en-IN")}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#1E5EFF]/10 px-3 py-1.5 text-xs font-bold text-[#1E5EFF] transition-colors group-hover:bg-[#1E5EFF] group-hover:text-white dark:text-blue-300">
              View course <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}
