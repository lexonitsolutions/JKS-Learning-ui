"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, TrendingUp, Flame, Clock, CheckCircle2, RefreshCw, ArrowRight, Target } from "lucide-react";
import { fetchTrackerInsights, type TrackerInsights, type TrackerScope } from "@/lib/data/tracker-api";

const GRADE_STYLE: Record<string, string> = {
  Excellent: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30",
  Good: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30",
  Fair: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
  "Needs attention": "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30",
  "Not started": "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const ringColor = (score: number) => (score >= 80 ? "#10b981" : score >= 60 ? "#2563eb" : score >= 40 ? "#f59e0b" : "#f43f5e");

function ScoreRing({ score, size = 112 }: { score: number; size?: number }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-100 dark:stroke-slate-800" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={ringColor(score)}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          style={{ transition: "stroke-dashoffset 600ms ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-black tabular-nums text-slate-900 dark:text-white">{score}</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">/ 100</span>
      </div>
    </div>
  );
}

function PartBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        <span>{label}</span>
        <span className="tabular-nums">{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${value}%`, background: ringColor(value) }} />
      </div>
    </div>
  );
}

/**
 * Progress score from the student's Excel tracker, recalculated from the sheet
 * on every load, with the AI coach's review.
 */
export function TrackerProgressCard({
  scope,
  title = "Tracker progress",
  compact = false,
}: {
  scope: TrackerScope;
  title?: string;
  compact?: boolean;
}) {
  const [data, setData] = useState<TrackerInsights | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    fetchTrackerInsights(scope)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load tracker progress."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope.kind, scope.kind === "admin" ? scope.studentId : ""]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching on mount
    load();
    // The sheet may have been edited in another tab.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  const shell =
    "rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_rgb(20,50,100,0.05)] dark:border-slate-800/80 dark:bg-surface-secondary";

  if (loading && !data) {
    return (
      <div className={shell}>
        <div className="h-4 w-40 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        <div className="mt-4 flex gap-5">
          <div className="h-28 w-28 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
          <div className="flex-1 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className={shell}>
        <p className="text-sm font-semibold text-rose-600">{error}</p>
      </div>
    );
  }
  if (!data || data.courses.length === 0) return null;

  const course = data.courses[Math.min(active, data.courses.length - 1)];
  const m = course.metrics;
  const maxDay = Math.max(1, ...m.activity.map((d) => d.entries));
  const trackerHref = scope.kind === "me" ? `/dashboard/tracker?course=${encodeURIComponent(course.courseSlug)}` : null;

  return (
    <section className={shell} aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <TrendingUp className="h-4 w-4 text-[#2563EB]" /> {title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {scope.kind === "me"
              ? "Calculated from your Excel tracker — updates every time the sheet is saved."
              : "Calculated from the student's Excel tracker — updates every time the sheet is saved."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            aria-label="Refresh progress"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-surface-hover"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          {trackerHref && (
            <Link href={trackerHref} className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-bold text-white hover:bg-blue-700">
              Update tracker <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {data.courses.length > 1 && (
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist">
          {data.courses.map((c, i) => (
            <button
              key={c.enrollmentId}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                i === active
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-surface-hover"
              }`}
            >
              {c.courseTitle} · {c.metrics.score}
            </button>
          ))}
        </div>
      )}

      <div className={`mt-5 grid gap-6 ${compact ? "" : "lg:grid-cols-[auto_1fr_1.2fr]"}`}>
        <div className="flex items-center gap-4">
          <ScoreRing score={m.score} />
          <div className="space-y-2">
            <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${GRADE_STYLE[m.grade]}`}>{m.grade}</span>
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />{m.completed} of {m.entries} tasks done</li>
              <li className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-blue-500" />{m.hours} hours logged</li>
              <li className="flex items-center gap-1.5"><Flame className="h-3.5 w-3.5 text-amber-500" />{m.streak}-day streak</li>
            </ul>
          </div>
        </div>

        <div className="space-y-3">
          <PartBar label="Task completion" value={m.parts.completion} />
          <PartBar label={`Consistency (this week: ${m.activeDays7 ?? 0} of 5 days)`} value={m.parts.consistency} />
          <PartBar label="Recent activity" value={m.parts.recency} />
          <PartBar label="Effort (hours)" value={m.parts.effort} />
          <div>
            <p className="mb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">Last 14 days</p>
            <div className="flex h-10 items-end gap-1" aria-label={`${m.activeDays14} active days in the last 14`}>
              {m.activity.map((d) => (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.entries} entr${d.entries === 1 ? "y" : "ies"}, ${d.hours}h`}
                  className={`flex-1 rounded-sm ${d.entries ? "bg-[#2563EB]" : "bg-slate-100 dark:bg-slate-800"}`}
                  style={{ height: d.entries ? `${30 + (d.entries / maxDay) * 70}%` : "15%" }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-4 dark:border-indigo-500/20 dark:from-indigo-500/10 dark:to-transparent">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" /> AI progress review
          </p>
          {course.insight ? (
            <>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{course.insight.summary}</p>
              {course.insight.strengths.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {course.insight.strengths.map((s) => (
                    <li key={s} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />{s}</li>
                  ))}
                </ul>
              )}
              {course.insight.focus.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {course.insight.focus.map((s) => (
                    <li key={s} className="flex gap-1.5"><Target className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />{s}</li>
                  ))}
                </ul>
              )}
              {course.insightStale && (
                <p className="mt-2 text-[10px] text-slate-400">The review refreshes a few minutes after your latest edit. The score above is already current.</p>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {m.entries
                ? "Your review is being prepared — check back in a moment."
                : "Add your first entries to the tracker to get a score and a personal review."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
