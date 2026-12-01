"use client";

import { ChevronRight, ClipboardCheck } from "lucide-react";
import type { AssessmentGroup, GroupStatus } from "@/lib/data/assessment-groups";

export const GROUP_STATUS: Record<GroupStatus, { label: string; tone: string }> = {
  NOT_STARTED: { label: "Not started", tone: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  IN_PROGRESS: { label: "In progress", tone: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" },
  NEEDS_REVIEW: { label: "Needs review", tone: "bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400" },
  COMPLETED: { label: "Completed", tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" },
};

const date = (v?: string) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

function Progress({ percent }: { percent: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full min-w-[56px] overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${percent}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right text-[11px] font-black text-slate-900 dark:text-white">{percent}%</span>
    </div>
  );
}

function Badges({ g }: { g: AssessmentGroup }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${GROUP_STATUS[g.status].tone}`}>
        {GROUP_STATUS[g.status].label}
      </span>
      {g.overdue > 0 && (
        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {g.overdue} overdue
        </span>
      )}
    </span>
  );
}

interface Props {
  groups: AssessmentGroup[];
  loading: boolean;
  emptyMessage: string;
  onOpen: (key: string) => void;
}

/** One row per assessment, with how many of its students have completed it. */
export function AssessmentOverview({ groups, loading, emptyMessage, onOpen }: Props) {
  if (loading && groups.length === 0) {
    return <div className="py-10 text-center text-xs text-slate-400">Loading assessments…</div>;
  }
  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center">
        <ClipboardCheck className="h-8 w-8 text-slate-300 dark:text-slate-600" />
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">No assessments found</span>
        <span className="text-xs text-slate-400">{emptyMessage}</span>
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800">
              <th className="pb-3 pr-3">Assessment</th>
              <th className="px-3 pb-3">Type</th>
              <th className="px-3 pb-3 text-center">Assigned</th>
              <th className="px-3 pb-3 text-center">Completed</th>
              <th className="px-3 pb-3 text-center">Pending</th>
              <th className="w-[16%] px-3 pb-3">Completion</th>
              <th className="px-3 pb-3">Created</th>
              <th className="px-3 pb-3">Status</th>
              <th className="pb-3 pl-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {groups.map((g) => (
              <tr
                key={g.key}
                onClick={() => onOpen(g.key)}
                className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-surface-hover"
              >
                <td className="max-w-[240px] py-3.5 pr-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(g.key);
                    }}
                    className="block max-w-full cursor-pointer truncate text-left font-bold text-slate-900 hover:text-[#2563EB] dark:text-white"
                    title={g.title}
                  >
                    {g.title}
                  </button>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{g.courseTitle}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-3.5 text-slate-600 dark:text-slate-300">{g.type}</td>
                <td className="px-3 py-3.5 text-center font-bold text-slate-900 dark:text-white">{g.assigned}</td>
                <td className="px-3 py-3.5 text-center font-bold text-emerald-600 dark:text-emerald-400">{g.completed}</td>
                <td className="px-3 py-3.5 text-center font-bold text-amber-600 dark:text-amber-400">{g.pending}</td>
                <td className="px-3 py-3.5"><Progress percent={g.completionPercent} /></td>
                <td className="whitespace-nowrap px-3 py-3.5 text-slate-600 dark:text-slate-300">{date(g.createdAt)}</td>
                <td className="px-3 py-3.5"><Badges g={g} /></td>
                <td className="py-3.5 pl-3 text-right"><ChevronRight className="inline h-4 w-4 text-slate-400" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
        {groups.map((g) => (
          <li key={g.key}>
            <button type="button" onClick={() => onOpen(g.key)} className="w-full cursor-pointer space-y-2 py-3.5 text-left">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-xs font-bold leading-snug text-slate-900 dark:text-white">{g.title}</h4>
                  <p className="text-[11px] text-slate-500">{g.courseTitle} · {g.type} · {date(g.createdAt)}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>{g.assigned} assigned · {g.completed} completed · {g.pending} pending</span>
                <Badges g={g} />
              </div>
              <Progress percent={g.completionPercent} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
