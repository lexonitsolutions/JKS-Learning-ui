"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  GraduationCap,
  PlayCircle,
  Target,
  TrendingUp,
} from "lucide-react";
import { CourseThumbnail } from "@/components/common/course-thumbnail";
import { fetchStudentAssignedTasks, type IndividualTask } from "@/lib/data/tasks-api";
import { courseAccess } from "@/lib/data/courses-store";
import { ENROLLMENT_STATUS, isClosedAccess } from "@/components/common/enrollment-status";
import type { EnrolledCourseItem } from "@/lib/data/enrollments-api";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                       */
/* ------------------------------------------------------------------ */

type TaskState = "assigned" | "in_progress" | "submitted" | "completed" | "failed";

/** Same rules as the Assessments page, so both screens agree. */
export function taskState(t: IndividualTask): TaskState {
  const raw = String(t.status || "").toUpperCase();
  const score = t.submission?.instructorScore ?? t.submission?.score;
  if (raw === "COMPLETED" || (raw === "REVIEWED" && (score ?? 0) >= 60)) return "completed";
  if (raw === "FAILED" || (raw === "REVIEWED" && (score ?? 100) < 50)) return "failed";
  if (raw === "SUBMITTED" || raw === "REVIEWED") return "submitted";
  if (raw === "IN_PROGRESS" || raw === "IN PROGRESS") return "in_progress";
  return "assigned";
}

const STATE_META: Record<TaskState, { label: string; chip: string; action: string }> = {
  assigned: { label: "Not started", chip: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900", action: "Start" },
  in_progress: { label: "In progress", chip: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:ring-violet-900", action: "Continue" },
  submitted: { label: "Under review", chip: "bg-blue-50 text-[#1E5EFF] ring-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:ring-blue-900", action: "View details" },
  completed: { label: "Completed", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900", action: "View results" },
  failed: { label: "Retry available", chip: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900", action: "View results" },
};

const DAY_MS = 86_400_000;
const PENDING = new Set(["PENDING", "PENDING_APPROVAL"]);
const NOT_ACTIVE = new Set(["PENDING", "PENDING_APPROVAL", "REJECTED", "BLOCKED", "REMOVED"]);
const shortDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
function relative(iso: string, now: number) {
  const diff = now - new Date(iso).getTime();
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < DAY_MS) return `${Math.floor(diff / 3_600_000)} h ago`;
  if (diff < 7 * DAY_MS) return `${Math.floor(diff / DAY_MS)} d ago`;
  return shortDate(iso);
}
const scoreOf = (t: IndividualTask) => t.submission?.instructorScore ?? t.submission?.score;

const PANEL =
  "rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(11,31,58,0.04)] dark:border-slate-800 dark:bg-surface-secondary";
const HEADING = "text-[15px] font-black tracking-tight text-[#0B1F3A] dark:text-white";
const SUB = "text-xs text-[#696969] dark:text-slate-400";
const LINK = "inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-[#1E5EFF] hover:underline";

/** Loads the student's assigned assessments once for every section that needs them. */
export function useStudentAssessments(email: string) {
  const [tasks, setTasks] = useState<IndividualTask[] | null>(null);
  useEffect(() => {
    if (!email) return;
    let alive = true;
    fetchStudentAssignedTasks(email)
      .then((rows) => alive && setTasks(rows))
      .catch(() => alive && setTasks([]));
    return () => {
      alive = false;
    };
  }, [email]);
  return tasks;
}

function lessonsOf(c: EnrolledCourseItem) {
  const total = c.totalLessons || 0;
  const done = total
    ? Math.min(total, c.completedVideosCount ?? Math.round((total * (c.progress || 0)) / 100))
    : 0;
  return { total, done, left: Math.max(0, total - done) };
}

/* ------------------------------------------------------------------ */
/* Welcome, learning statistics, course progress, assessments, pending */
/* ------------------------------------------------------------------ */

export function StudentOverview({
  name,
  enrollments,
  tasks,
  loaded,
}: {
  name: string;
  enrollments: EnrolledCourseItem[];
  tasks: IndividualTask[] | null;
  loaded: boolean;
}) {
  const [now] = useState(() => Date.now());
  const active = useMemo(() => enrollments.filter((e) => !NOT_ACTIVE.has(String(e.status ?? "").toUpperCase())), [enrollments]);
  const firstName = name.split(/\s+/)[0] || "there";

  const stats = useMemo(() => {
    const lessons = active.reduce(
      (acc, c) => {
        const l = lessonsOf(c);
        return { done: acc.done + l.done, total: acc.total + l.total };
      },
      { done: 0, total: 0 },
    );
    const completedCourses = active.filter((c) => (c.progress || 0) >= 100 || c.isCompleted).length;
    const avg = active.length ? Math.round(active.reduce((s, c) => s + (c.progress || 0), 0) / active.length) : 0;
    const list = tasks ?? [];
    const finished = list.filter((t) => taskState(t) === "completed");
    const scored = list.map(scoreOf).filter((s): s is number => typeof s === "number");
    const avgScore = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
    return { lessons, completedCourses, avg, finished: finished.length, totalTasks: list.length, avgScore };
  }, [active, tasks]);

  // Most recently opened first; finished courses last.
  const inProgress = useMemo(
    () =>
      [...active].sort((a, b) => {
        const fa = (a.progress || 0) >= 100 ? 1 : 0;
        const fb = (b.progress || 0) >= 100 ? 1 : 0;
        if (fa !== fb) return fa - fb;
        return new Date(b.lastAccessedAt || b.enrolledAt).getTime() - new Date(a.lastAccessedAt || a.enrolledAt).getTime();
      }),
    [active],
  );
  const resume = inProgress.find((c) => (c.progress || 0) < 100) ?? null;

  const assessmentRows = useMemo(() => {
    const order: TaskState[] = ["in_progress", "assigned", "failed", "submitted", "completed"];
    return [...(tasks ?? [])]
      .sort((a, b) => {
        const d = order.indexOf(taskState(a)) - order.indexOf(taskState(b));
        if (d) return d;
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return da - db;
      })
      .slice(0, 5);
  }, [tasks]);

  const pending = useMemo(() => {
    const items: { key: string; tone: "rose" | "amber" | "blue"; title: string; detail: string; href: string }[] = [];
    for (const t of tasks ?? []) {
      const s = taskState(t);
      if (s !== "assigned" && s !== "in_progress" && s !== "failed") continue;
      const due = t.dueDate ? new Date(t.dueDate).getTime() : null;
      const overdue = due !== null && due < now;
      const soon = due !== null && !overdue && due - now < 3 * DAY_MS;
      items.push({
        key: `t-${t.id}`,
        tone: overdue ? "rose" : soon || s === "failed" ? "amber" : "blue",
        title: t.title,
        detail: overdue
          ? `Assessment overdue since ${shortDate(t.dueDate)}`
          : s === "failed"
            ? "Assessment retry available"
            : due
              ? `Assessment due ${shortDate(t.dueDate)}`
              : "Assessment to complete",
        href: "/dashboard/assessments",
      });
    }
    for (const c of active) {
      if ((c.progress || 0) === 0) {
        items.push({ key: `c-${c.enrollmentId}`, tone: "blue", title: c.title, detail: "Course not started yet", href: `/dashboard/my-courses/${c.slug}` });
      } else if ((c.progress || 0) >= 100 && !c.completionApproved && !c.completionPending) {
        items.push({ key: `cc-${c.enrollmentId}`, tone: "amber", title: c.title, detail: "All lessons done. Request your completion certificate", href: `/dashboard/my-courses/${c.slug}` });
      }
    }
    for (const e of enrollments) {
      if (PENDING.has(String(e.status ?? "").toUpperCase())) {
        items.push({ key: `p-${e.enrollmentId}`, tone: "amber", title: e.title, detail: "Enrolment waiting for approval", href: "/dashboard/payments" });
      }
    }
    const rank = { rose: 0, amber: 1, blue: 2 };
    return items.sort((a, b) => rank[a.tone] - rank[b.tone]).slice(0, 6);
  }, [tasks, active, enrollments, now]);

  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-5">
      {/* Welcome and overview */}
      <section className={`${PANEL} flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between`}>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#1E5EFF]">{greeting}, {firstName}</p>
          <h2 className="mt-1 text-xl font-black tracking-tight text-[#0B1F3A] dark:text-white sm:text-2xl">Your learning at a glance</h2>
          <p className={`mt-1 ${SUB}`}>
            {!loaded
              ? "Loading your learning summary…"
              : active.length === 0
                ? "You are not enrolled in a course yet. Browse the latest courses below to begin."
                : `${active.length} active course${active.length === 1 ? "" : "s"} · ${stats.avg}% average progress · ${pending.length} item${pending.length === 1 ? "" : "s"} need${pending.length === 1 ? "s" : ""} your attention`}
          </p>
        </div>
        {resume ? (
          <Link
            href={`/dashboard/my-courses/${resume.slug}`}
            className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F5F8FF] p-2.5 pr-4 transition hover:border-[#1E5EFF]/40 dark:border-slate-700 dark:bg-slate-900 lg:max-w-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E5EFF] text-white"><PlayCircle className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#696969]">Pick up where you left off</span>
              <span className="block truncate text-sm font-bold text-[#0B1F3A] dark:text-white">{resume.title}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#1E5EFF] transition-transform group-hover:translate-x-0.5" />
          </Link>
        ) : null}
      </section>

      {/* Learning statistics */}
      <section aria-label="Learning statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={BookOpen} label="Enrolled courses" value={loaded ? String(active.length) : "–"} hint={`${stats.completedCourses} completed`} />
        <Stat icon={CheckCircle2} label="Lessons completed" value={loaded ? String(stats.lessons.done) : "–"} hint={stats.lessons.total ? `of ${stats.lessons.total} lessons` : "No lessons yet"} />
        <Stat icon={TrendingUp} label="Average progress" value={loaded ? `${stats.avg}%` : "–"} hint="Across active courses" bar={stats.avg} />
        <Stat
          icon={Award}
          label="Assessments passed"
          value={tasks ? String(stats.finished) : "–"}
          hint={tasks ? (stats.avgScore !== null ? `of ${stats.totalTasks} · avg score ${stats.avgScore}%` : `of ${stats.totalTasks} assigned`) : "Loading…"}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-5">
        {/* Course progress tracker */}
        <section className={`${PANEL} xl:col-span-3`}>
          <header className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h3 className={HEADING}>Course progress</h3>
              <p className={SUB}>Lessons done, left and where to continue</p>
            </div>
            <Link href="/dashboard/my-courses" className={LINK}>All courses <ArrowRight className="h-3.5 w-3.5" /></Link>
          </header>
          {!loaded ? (
            <Skeleton rows={3} />
          ) : inProgress.length === 0 ? (
            <Empty icon={GraduationCap} text="Your enrolled courses will appear here with their progress." />
          ) : (
            <ul className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
              {inProgress.slice(0, 4).map((c) => {
                const l = lessonsOf(c);
                const pct = Math.min(100, Math.round(c.progress || 0));
                return (
                  <li key={c.enrollmentId || c.slug} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                        <CourseThumbnail src={c.thumbnail} title={c.title} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#0B1F3A] dark:text-white">{c.title}</p>
                        <p className="truncate text-[11px] text-[#696969] dark:text-slate-400">
                          {c.instructorName ? `${c.instructorName} · ` : ""}
                          {l.total ? `${l.done}/${l.total} lessons · ${l.left} left` : "Lessons coming soon"}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-[width] duration-700 ease-out ${pct >= 100 ? "bg-emerald-500" : "bg-[#1E5EFF]"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-9 text-right text-[11px] font-black tabular-nums text-[#0B1F3A] dark:text-white">{pct}%</span>
                        </div>
                      </div>
                    </div>
                    <Link
                      href={`/dashboard/my-courses/${c.slug}`}
                      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                        pct >= 100
                          ? "border border-[#E5E7EB] text-[#0B1F3A] hover:bg-[#F5F8FF] dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                          : "bg-[#0B1F3A] text-white hover:bg-[#13305a] dark:bg-[#1E5EFF] dark:hover:bg-[#164ad1]"
                      }`}
                    >
                      {pct >= 100 ? "Review" : pct === 0 ? "Start learning" : "Continue learning"}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Pending activities */}
        <section className={`${PANEL} xl:col-span-2`}>
          <header className="mb-4">
            <h3 className={HEADING}>Pending activities</h3>
            <p className={SUB}>What needs doing next</p>
          </header>
          {!loaded || !tasks ? (
            <Skeleton rows={3} />
          ) : pending.length === 0 ? (
            <Empty icon={CheckCircle2} text="You are all caught up. Nothing is waiting on you." />
          ) : (
            <ul className="space-y-2">
              {pending.map((p) => (
                <li key={p.key}>
                  <Link href={p.href} className="group flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition hover:border-[#E5E7EB] hover:bg-[#F5F8FF] dark:hover:border-slate-700 dark:hover:bg-slate-900">
                    <span
                      className={`mt-1 h-2 w-2 shrink-0 rounded-full ${p.tone === "rose" ? "bg-rose-500" : p.tone === "amber" ? "bg-amber-500" : "bg-[#1E5EFF]"}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-[#222222] dark:text-white">{p.title}</span>
                      <span className={`block text-[11px] ${p.tone === "rose" ? "font-semibold text-rose-600" : "text-[#696969] dark:text-slate-400"}`}>{p.detail}</span>
                    </span>
                    <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#1E5EFF]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Assessment tracker */}
      <section className={PANEL}>
        <header className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h3 className={HEADING}>Assessments</h3>
            <p className={SUB}>Status, due dates and scores</p>
          </div>
          <Link href="/dashboard/assessments" className={LINK}>Open assessments <ArrowRight className="h-3.5 w-3.5" /></Link>
        </header>
        {!tasks ? (
          <Skeleton rows={3} />
        ) : assessmentRows.length === 0 ? (
          <Empty icon={ClipboardCheck} text="No assessments have been assigned to you yet." />
        ) : (
          <ul className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-1">
            {assessmentRows.map((t) => {
              const s = taskState(t);
              const meta = STATE_META[s];
              const score = scoreOf(t);
              const overdue = !!t.dueDate && new Date(t.dueDate).getTime() < now && (s === "assigned" || s === "in_progress");
              return (
                <li key={t.id} className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] p-3 transition hover:border-[#1E5EFF]/30 dark:border-slate-800 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F8FF] text-[#1E5EFF] dark:bg-slate-900"><FileCheck2 className="h-4 w-4" /></span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#222222] dark:text-white">{t.title}</p>
                      <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#696969] dark:text-slate-400">
                        {t.courseTitle ? <span className="truncate">{t.courseTitle}</span> : null}
                        {t.dueDate ? (
                          <span className={`inline-flex items-center gap-1 ${overdue ? "font-semibold text-rose-600" : ""}`}>
                            <Clock className="h-3 w-3" /> {overdue ? "Overdue · " : "Due "}{shortDate(t.dueDate)}
                          </span>
                        ) : null}
                        {typeof score === "number" && (s === "completed" || s === "failed") ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#0B1F3A] dark:text-white"><Target className="h-3 w-3" /> {Math.round(score)}%</span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1 ring-inset ${meta.chip}`}>{meta.label}</span>
                    <Link
                      href="/dashboard/assessments"
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                        s === "assigned" || s === "in_progress"
                          ? "bg-[#1E5EFF] text-white hover:bg-[#164ad1]"
                          : "border border-[#E5E7EB] text-[#0B1F3A] hover:bg-[#F5F8FF] dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                      }`}
                    >
                      {meta.action}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recent activity                                                      */
/* ------------------------------------------------------------------ */

export function StudentRecentActivity({ enrollments, tasks }: { enrollments: EnrolledCourseItem[]; tasks: IndividualTask[] | null }) {
  const [now] = useState(() => Date.now());
  const events = useMemo(() => {
    const list: { key: string; at: string; icon: typeof BookOpen; text: string; sub: string }[] = [];
    for (const e of enrollments) {
      const access = courseAccess(e.status);
      const waiting = access === "pending" || access === "rejected";
      if (!waiting && e.lastAccessedAt && e.lastAccessedAt !== e.enrolledAt) {
        list.push({ key: `a-${e.enrollmentId}`, at: e.lastAccessedAt, icon: PlayCircle, text: `Studied ${e.title}`, sub: `${Math.round(e.progress || 0)}% complete` });
      }
      if (e.enrolledAt) list.push({ key: `e-${e.enrollmentId}`, at: e.enrolledAt, icon: BookOpen, text: `${waiting ? "Requested" : "Enrolled in"} ${e.title}`, sub: isClosedAccess(access) ? ENROLLMENT_STATUS[access].label : e.batchTiming || e.track || "" });
    }
    for (const t of tasks ?? []) {
      const sub = t.submission;
      if (sub?.evaluatedAt) {
        const score = scoreOf(t);
        list.push({ key: `g-${t.id}`, at: sub.evaluatedAt, icon: Award, text: `${t.title} was graded`, sub: typeof score === "number" ? `Score ${Math.round(score)}%` : "Feedback available" });
      }
      if (sub?.submittedAt) list.push({ key: `s-${t.id}`, at: sub.submittedAt, icon: FileCheck2, text: `Submitted ${t.title}`, sub: t.courseTitle ?? "Assessment" });
      else if (t.createdAt) list.push({ key: `n-${t.id}`, at: t.createdAt, icon: ClipboardCheck, text: `New assessment: ${t.title}`, sub: t.dueDate ? `Due ${shortDate(t.dueDate)}` : "No due date" });
    }
    return list
      .filter((x) => !Number.isNaN(new Date(x.at).getTime()) && new Date(x.at).getTime() <= now + 60_000)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 8);
  }, [enrollments, tasks, now]);

  return (
    <section className={PANEL}>
      <header className="mb-4">
        <h3 className={HEADING}>Recent activity</h3>
        <p className={SUB}>Your latest lessons, submissions and results</p>
      </header>
      {events.length === 0 ? (
        <Empty icon={AlertCircle} text="Your learning activity will show up here." />
      ) : (
        <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-[#E5E7EB] dark:before:bg-slate-800">
          {events.map((ev) => (
            <li key={ev.key} className="relative flex items-start gap-3">
              <span className="relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#1E5EFF] dark:border-slate-700 dark:bg-slate-900">
                <ev.icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="truncate text-[13px] font-semibold text-[#222222] dark:text-white">{ev.text}</p>
                <p className="truncate text-[11px] text-[#696969] dark:text-slate-400">{ev.sub}</p>
              </div>
              <time dateTime={ev.at} className="shrink-0 pt-1 text-[10.5px] font-semibold text-[#696969] dark:text-slate-500">{relative(ev.at, now)}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Stat({ icon: Icon, label, value, hint, bar }: { icon: typeof BookOpen; label: string; value: string; hint: string; bar?: number }) {
  return (
    <div className={`${PANEL} !p-4`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold text-[#696969] dark:text-slate-400">{label}</p>
        <Icon className="h-4 w-4 text-[#1E5EFF]" />
      </div>
      <p className="mt-2 text-2xl font-black tabular-nums tracking-tight text-[#0B1F3A] dark:text-white">{value}</p>
      {typeof bar === "number" ? (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-slate-800">
          <div className="h-full rounded-full bg-[#1E5EFF] transition-[width] duration-700" style={{ width: `${Math.min(100, bar)}%` }} />
        </div>
      ) : null}
      <p className="mt-1 truncate text-[11px] text-[#696969] dark:text-slate-400">{hint}</p>
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof BookOpen; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E5E7EB] px-4 py-8 text-center dark:border-slate-800">
      <Icon className="h-5 w-5 text-slate-300" />
      <p className="max-w-xs text-xs text-[#696969] dark:text-slate-400">{text}</p>
    </div>
  );
}

function Skeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-3" aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F5F8FF] dark:bg-slate-900" />
      ))}
    </div>
  );
}
