"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock, PlayCircle, RotateCcw, Sparkles } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { CourseCheckoutModal } from "@/components/dashboard/course-checkout-modal";
import { InAppVideoPlayer } from "@/components/ui/in-app-video-player";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { ENROLLMENT_STATUS, EnrollmentStatusPanel, isClosedAccess } from "@/components/common/enrollment-status";
import { fetchLiveCourseBySlug, useStudentCourseAccess, useStudentOwnedCourses, type FullCourse, type VideoItem } from "@/lib/data/courses-store";
import { lessonName, lessonsInOrder, trialLessons } from "@/lib/data/course-trial";
import { getClientSessionEmail } from "@/lib/data/enrollments-api";

const hasLength = (v: VideoItem) => v.durationFormatted && v.durationFormatted !== "0:00" && v.durationFormatted !== "0";

export default function CourseTrialPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeURIComponent(use(params).slug);
  const session = useMockSession();
  const { user } = useUser();
  const email = (user?.primaryEmailAddress?.emailAddress || session?.email || getClientSessionEmail() || "").toLowerCase().trim();
  useStudentOwnedCourses(email); // keeps the enrollment status below up to date
  const access = useStudentCourseAccess(email)[slug] ?? "none";
  const isOwned = access === "active";

  const [course, setCourse] = useState<FullCourse | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [watched, setWatched] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [lockedLesson, setLockedLesson] = useState<VideoItem | null>(null);
  const [checkout, setCheckout] = useState(false);

  const load = useCallback(async () => {
    const live = await fetchLiveCourseBySlug(slug);
    setCourse(live);
    setState(live ? "ready" : "failed");
  }, [slug]);

  useEffect(() => {
    let current = true;
    fetchLiveCourseBySlug(slug).then((live) => {
      if (!current) return;
      setCourse(live);
      setState(live ? "ready" : "failed");
    });
    return () => {
      current = false;
    };
  }, [slug]);

  const open = useMemo(() => (course ? trialLessons(course) : []), [course]);
  const lessons = useMemo(() => (course ? lessonsInOrder(course) : []), [course]);
  const active = open.find((v) => v.id === activeId) ?? open[0] ?? null;
  const activeIndex = active ? open.indexOf(active) : -1;
  const nameOf = (video: VideoItem) => lessonName(video, lessons.indexOf(video));
  const lockedCount = lessons.length - open.length;

  const play = (video: VideoItem) => {
    setFinished(false);
    setLockedLesson(null);
    setAutoPlay(true);
    setActiveId(video.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onEnded = () => {
    if (!active) return;
    setWatched((w) => (w.includes(active.id) ? w : [...w, active.id]));
    const next = open[activeIndex + 1];
    if (next) {
      setAutoPlay(true);
      setActiveId(next.id);
    } else {
      setFinished(true);
    }
  };

  const enrol = isOwned ? (
    <Link
      href={`/dashboard/my-courses/${slug}`}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.98]"
    >
      Open your course <ArrowRight className="h-4 w-4" />
    </Link>
  ) : isClosedAccess(access) ? (
    <EnrollmentStatusPanel access={access} slug={slug} />
  ) : (
    <button
      type="button"
      onClick={() => setCheckout(true)}
      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition hover:brightness-110 active:scale-[0.98]"
    >
      Enroll for ₹{(course?.price ?? 0).toLocaleString("en-IN")} <ArrowRight className="h-4 w-4" />
    </button>
  );

  const lessonRow = (video: VideoItem) => {
    const isOpen = open.includes(video);
    const isActive = isOpen && video.id === active?.id;
    return (
      <li key={video.id}>
        <button
          type="button"
          onClick={() => {
            if (isOpen) return play(video);
            setLockedLesson(video);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          aria-current={isActive || undefined}
          className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${
            isActive
              ? "bg-blue-50 font-bold text-[#2563EB] ring-1 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-800"
              : isOpen
                ? "font-semibold text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-white/5"
                : "text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-white/5"
          }`}
        >
          {!isOpen ? (
            <Lock className="h-4 w-4 shrink-0" />
          ) : watched.includes(video.id) ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <PlayCircle className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-blue-400" />
          )}
          <span className="min-w-0 flex-1 break-words">{nameOf(video)}</span>
          {isOpen ? (
            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              Free
            </span>
          ) : (
            hasLength(video) && <span className="shrink-0 text-xs tabular-nums">{video.durationFormatted}</span>
          )}
        </button>
      </li>
    );
  };

  return (
    <>
      <DashboardTopbar title={course?.title || "Free trial"} subtitle="Free trial lessons" userInitials={session?.initials || "ST"} />
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-4 sm:p-6">
        <Link
          href={`/dashboard/courses/${encodeURIComponent(slug)}`}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#2563EB] dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Course details
        </Link>

        {state === "loading" ? (
          <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" /> Opening your free lessons...
          </div>
        ) : state === "failed" || !course ? (
          <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 text-center">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">The free lessons could not be loaded</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">Check your internet connection and try again.</p>
            <button
              type="button"
              onClick={() => {
                setState("loading");
                void load();
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-4">
              <div className="relative">
                {active ? (
                  <InAppVideoPlayer
                    key={active.id}
                    title={nameOf(active)}
                    videoUrl={active.videoUrl}
                    videoType={active.videoType}
                    durationFormatted={active.durationFormatted}
                    autoPlay={autoPlay}
                    isPaused={finished || checkout || Boolean(lockedLesson)}
                    onVideoCompleted={() => setWatched((w) => (w.includes(active.id) ? w : [...w, active.id]))}
                    onVideoEnded={onEnded}
                    className="w-full overflow-hidden rounded-2xl shadow-xl"
                  />
                ) : (
                  <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
                    <PlayCircle className="h-9 w-9 text-slate-400" />
                    <p className="font-bold text-slate-900 dark:text-white">No lesson videos yet</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">The free lessons open here once the first videos are added.</p>
                  </div>
                )}
              </div>

              {active && (
                <div>
                  <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    Free lesson {activeIndex + 1} of {open.length}
                  </p>
                  <h1 className="mt-0.5 break-words text-xl font-black text-slate-900 sm:text-2xl dark:text-white">{nameOf(active)}</h1>
                </div>
              )}

              {(finished || lockedLesson) && !isOwned && (
                <div
                  role="status"
                  className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-4 rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-5 sm:flex-row sm:items-center dark:border-blue-900 dark:from-blue-950/50 dark:to-indigo-950/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold text-slate-900 dark:text-white">
                      {lockedLesson
                        ? `"${nameOf(lockedLesson)}" ${isClosedAccess(access) ? "is not open yet" : "opens when you enroll"}`
                        : "That was your last free lesson"}
                    </p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {isClosedAccess(access)
                        ? access === "pending"
                          ? "The other lessons open as soon as your enrollment is approved."
                          : ENROLLMENT_STATUS[access].text
                        : lockedCount > 0
                        ? `Enroll to watch the other ${lockedCount} ${lockedCount === 1 ? "lesson" : "lessons"}, take the quizzes and earn the certificate.`
                        : "Enroll to take the quizzes and earn the certificate."}
                    </p>
                  </div>
                  <div className="sm:w-56">{enrol}</div>
                </div>
              )}
            </div>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
                <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  {isOwned ? "You are enrolled in this course" : access === "pending" ? "Watch these while you wait" : "You are on the free trial"}
                </p>
                <p className="mb-4 mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {isOwned
                    ? "All your lessons and progress are in the full course."
                    : `Watch ${open.length === 1 ? "1 lesson" : `${open.length} lessons`} free. No payment or approval needed.`}
                </p>
                {enrol}
              </div>

              <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
                <h2 className="px-3 pb-2 pt-1 font-bold text-slate-900 dark:text-white">Course lessons</h2>
                <div className="space-y-3 lg:max-h-[52vh] lg:overflow-y-auto">
                  {course.sections.map((section) => {
                    const videos = [...(section.directVideos || []), ...(section.subsections || []).flatMap((s) => s.videos || [])];
                    return videos.length === 0 ? null : (
                      <div key={section.id}>
                        {section.title && (
                          <h3 className="break-words px-3 py-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{section.title}</h3>
                        )}
                        <ul className="space-y-0.5">{videos.map(lessonRow)}</ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            </aside>
          </div>
        )}
      </div>

      <CourseCheckoutModal
        course={
          course && {
            id: `checkout-${course.slug}`,
            slug: course.slug,
            title: course.title,
            price: course.price,
            originalPrice: Math.round(course.price * 1.5),
            level: course.level,
            durationWeeks: course.durationWeeks,
            summary: course.summary,
            track: course.track,
          }
        }
        isOpen={checkout}
        onClose={() => setCheckout(false)}
        onEnrollSuccess={() => setCheckout(false)}
      />
    </>
  );
}
