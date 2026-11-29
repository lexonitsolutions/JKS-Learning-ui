"use client";

import { ArrowRight, Loader2, Table2 } from "lucide-react";
import type { TrackerSummary } from "@/lib/data/tracker-api";

interface Props {
  list: TrackerSummary[] | null;
  action: string;
  emptyText: string;
  onOpen: (t: TrackerSummary) => void;
}

const day = (v: string | null) =>
  v ? new Date(`${v}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

/** One card per course with its tracker progress. */
export function TrackerOverview({ list, action, emptyText, onOpen }: Props) {
  if (list === null) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading trackers…
      </p>
    );
  }
  if (list.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">{emptyText}</p>;
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {list.map((t) => (
        <li key={t.enrollmentId} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-surface-secondary">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#217346] dark:bg-emerald-950/50 dark:text-emerald-400">
                <Table2 className="h-4 w-4" />
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t.courseTitle}</h3>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                ["Entries", t.entries],
                ["Completed", t.completed],
                ["Hours", t.hours],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-2 dark:bg-surface-elevated">
                  <dt className="text-[10.5px] font-semibold text-slate-500">{k}</dt>
                  <dd className="text-base font-black text-slate-900 dark:text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[11px] text-slate-500">Latest entry: {day(t.lastEntryDate)}</p>
          </div>
          <button type="button" onClick={() => onOpen(t)} className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#217346] px-4 py-2 text-xs font-bold text-white hover:bg-[#1a5c38]">
            {action} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
