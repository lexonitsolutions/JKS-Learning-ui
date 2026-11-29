"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Table2 } from "lucide-react";
import { listTrackers, type TrackerSummary } from "@/lib/data/tracker-api";

/** The Student Tracker panel inside a course's learning page. */
export function CourseTrackerTab({ courseSlug }: { courseSlug: string }) {
  const [state, setState] = useState<{ summary: TrackerSummary | null; error: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listTrackers({ kind: "me" })
      .then((l) => !cancelled && setState({ summary: l.find((t) => t.courseSlug === courseSlug) ?? null, error: null }))
      .catch((e) => !cancelled && setState({ summary: null, error: e instanceof Error ? e.message : "Could not load the tracker." }));
    return () => {
      cancelled = true;
    };
  }, [courseSlug]);

  if (!state) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your tracker…
      </p>
    );
  }
  const { summary, error } = state;

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Table2 className="h-4 w-4 text-[#217346]" /> Student Tracker
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Keep a date-wise record of what you studied, practised and completed.
          </p>
        </div>
        {summary && (
          <Link href={`/dashboard/tracker?course=${encodeURIComponent(summary.courseSlug)}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[#217346] px-4 py-2 text-xs font-bold text-white hover:bg-[#1a5c38]">
            Update <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      {!error && !summary && (
        <p className="text-sm text-slate-500">Your tracker becomes available once your enrollment in this course is active.</p>
      )}
      {summary && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Entries", String(summary.entries)],
            ["Completed", String(summary.completed)],
            ["Hours logged", String(summary.hours)],
            ["Latest entry", summary.lastEntryDate ? new Date(`${summary.lastEntryDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-slate-50 p-3 dark:bg-surface-elevated">
              <dt className="text-[11px] font-semibold text-slate-500">{k}</dt>
              <dd className="text-lg font-black text-slate-900 dark:text-white">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
