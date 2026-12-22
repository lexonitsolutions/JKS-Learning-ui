"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, IndianRupee, Loader2, PhoneCall, Search, Users } from "lucide-react";
import {
  getStaffSummary,
  listOverdue,
  type OverdueRow,
  type StaffSummary,
} from "@/lib/api/staff-api";
import { TableScroll } from "@/components/common/table-scroll";
import { FeeUpdateModal } from "@/components/staff/fee-update-modal";
import { FeeFollowUpModal, OUTCOME_LABEL } from "@/components/staff/fee-follow-up-modal";

const CARD = "rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-surface-secondary sm:p-5";
const INPUT =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

function Kpi({ icon: Icon, label, value, hint }: { icon: typeof Users; label: string; value: string; hint?: string }) {
  return (
    <div className={CARD}>
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <Icon className="h-4 w-4 text-[#2563EB]" /> {label}
      </div>
      <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  );
}

export default function StaffDashboardPage() {
  const [summary, setSummary] = useState<StaffSummary | null>(null);
  const [rows, setRows] = useState<OverdueRow[]>([]);
  const [queue, setQueue] = useState<"all" | "today">("today");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<OverdueRow | null>(null);
  const [paying, setPaying] = useState<OverdueRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, r] = await Promise.all([getStaffSummary(), listOverdue({ queue, search: search.trim() || undefined })]);
      setSummary(s);
      setRows(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, [queue, search]);

  useEffect(() => {
    const t = setTimeout(() => void load(), search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
      <header>
        <h1 className="text-xl font-black text-slate-900 dark:text-white">Fee follow-ups</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Students past their installment due date, who to call today, and what was said last time.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={AlertTriangle} label="Total overdue" value={summary ? inr(summary.totalOverdueRupees) : "—"} hint={summary ? `${summary.overdueStudents} student(s)` : undefined} />
        <Kpi icon={PhoneCall} label="Today's call queue" value={summary ? String(summary.todaysCallQueue) : "—"} hint="Never contacted, or follow-up due" />
        <Kpi icon={Users} label="Assigned leads" value={summary ? String(summary.assignedLeads) : "—"} hint="Open leads assigned to you" />
        <Kpi icon={IndianRupee} label="Monthly collections" value={summary ? inr(summary.monthlyCollectionsRupees) : "—"} hint="Received this month" />
      </div>

      <section className={CARD}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-xl border border-slate-200 p-0.5 text-xs font-bold dark:border-slate-700">
            {(["today", "all"] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQueue(q)}
                className={`rounded-lg px-3 py-1.5 ${queue === q ? "bg-[#2563EB] text-white" : "text-slate-600 dark:text-slate-300"}`}
              >
                {q === "today" ? "Today's queue" : "All overdue"}
              </button>
            ))}
          </div>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input className={`${INPUT} pl-8`} placeholder="Search name, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {error ? <p className="mt-4 text-xs font-semibold text-rose-600">{error}</p> : null}

        <TableScroll className="mt-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                <th className="sticky-l sticky-edge min-w-[200px] py-2.5 pl-3 pr-3">Student</th>
                <th className="py-2.5 pl-3 pr-3">Course / batch</th>
                <th className="py-2 pr-3 text-right">Overdue</th>
                <th className="py-2 pr-3">Due date</th>
                <th className="py-2 pr-3">Last call</th>
                <th className="py-2 pr-3">Next follow-up</th>
                <th className="sticky-r py-2.5 pl-3 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    {queue === "today" ? "Nobody is waiting for a call today." : "No overdue installments."}
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.installmentItemId} className="align-top [&>td]:border-b [&>td]:border-slate-100 dark:[&>td]:border-slate-800/70">
                    <td className="sticky-l sticky-edge min-w-[200px] py-3 pl-3 pr-3">
                      <p className="font-bold text-slate-900 dark:text-white">{r.studentName}</p>
                      <p className="text-slate-500">{r.studentPhone ?? r.studentEmail}</p>
                    </td>
                    <td className="py-3 pl-3 pr-3">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{r.courseTitle}</p>
                      <p className="text-slate-500">{r.batch ?? "—"}</p>
                    </td>
                    <td className="py-3 pr-3 text-right">
                      <p className="font-black text-rose-600">{inr(r.overdueBalanceRupees)}</p>
                      <p className="text-slate-500">Instalment {r.installmentNumber}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <p>{day(r.dueDate)}</p>
                      <p className="text-rose-600">{r.daysOverdue} day(s) late</p>
                    </td>
                    <td className="max-w-[220px] py-3 pr-3">
                      {r.lastOutcome ? (
                        <>
                          <p className="font-semibold">{OUTCOME_LABEL[r.lastOutcome]}</p>
                          <p className="truncate text-slate-500" title={r.lastNotes ?? ""}>
                            {r.lastNotes || "No notes"}
                          </p>
                          <p className="text-slate-400">{day(r.lastContactedAt)}</p>
                        </>
                      ) : (
                        <span className="text-slate-400">Not contacted yet</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`inline-flex items-center gap-1 ${r.inTodaysQueue ? "font-bold text-amber-600" : ""}`}>
                        <CalendarClock className="h-3.5 w-3.5" />
                        {r.nextFollowUpAt ? day(r.nextFollowUpAt) : "Call today"}
                      </span>
                    </td>
                    <td className="sticky-r py-3 pl-3 pr-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setPaying(r)} className="whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                          Update fees
                        </button>
                        <button type="button" onClick={() => setActive(r)} className="whitespace-nowrap rounded-lg bg-[#1E5EFF] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#164ad1]">
                          Log follow-up
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableScroll>
      </section>

      {active ? <FeeFollowUpModal row={active} onClose={() => setActive(null)} onSaved={() => void load()} /> : null}
      {paying ? (
        <FeeUpdateModal
          enrollmentId={paying.enrollmentId}
          studentName={paying.studentName}
          onClose={() => setPaying(null)}
          onSaved={() => void load()}
        />
      ) : null}
    </div>
  );
}
