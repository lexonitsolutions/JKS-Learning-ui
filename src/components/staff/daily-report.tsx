"use client";

import { useState } from "react";
import { getDailyDraft, listDailyReports, submitDailyReport, type DailyDraft, type DailyReport } from "@/lib/api/staff-ops-api";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { BTN, CARD, Field, INPUT, MUTED, Status, day, errorText, useLoad } from "./ui";

function ReportForm({ draft, onSaved }: { draft: DailyDraft; onSaved: () => void }) {
  const [summary, setSummary] = useState(draft.saved?.summary ?? "");
  const [blockers, setBlockers] = useState(draft.saved?.blockers ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await submitDailyReport(summary.trim(), blockers.trim());
      setMessage({ text: "Closing report submitted." });
      onSaved();
    } catch (err) {
      setMessage({ text: errorText(err), failed: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={`${CARD} space-y-3`}>
      <h2 className="text-sm font-black text-slate-900 dark:text-white">Daily closing report · {day(draft.reportDate)}</h2>
      <p className={`text-xs ${MUTED}`}>
        Calculated for you: {draft.completed.length} task(s) completed, {draft.pending.length} pending, {draft.openLeads} open lead(s),{" "}
        {draft.overdueCallbacks} overdue callback(s).
      </p>
      <Field name="What you did today"><textarea className={INPUT} rows={3} required minLength={5} value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
      <Field name="Blockers or handover notes (optional)"><textarea className={INPUT} rows={2} value={blockers} onChange={(e) => setBlockers(e.target.value)} /></Field>
      {message ? (
        <p role="status" className={`text-xs font-semibold ${message.failed ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{message.text}</p>
      ) : null}
      <button type="submit" className={BTN} disabled={saving}>{draft.saved ? "Update report" : "Submit report"}</button>
    </form>
  );
}

function ReportRow({ r }: { r: DailyReport }) {
  return (
    <li className="py-3">
      <p className="text-xs font-bold text-slate-900 dark:text-white">{r.staffName} · {day(r.reportDate)}</p>
      <p className="mt-1 whitespace-pre-line text-xs text-slate-700 dark:text-slate-300">{r.summary}</p>
      {r.blockers ? <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Blockers: {r.blockers}</p> : null}
      <p className={`mt-1 text-[11px] ${MUTED}`}>
        {r.snapshot?.completed?.length ?? 0} completed · {r.snapshot?.pending?.length ?? 0} pending · {r.snapshot?.metrics?.calls ?? 0} calls ·{" "}
        {r.snapshot?.overdueCallbacks ?? 0} overdue callbacks
      </p>
    </li>
  );
}

export function DailyReportSection() {
  const isStaff = useMockSession()?.role === "staff";
  const draft = useLoad(getDailyDraft);
  const history = useLoad(listDailyReports);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 pb-8 sm:px-6 lg:px-8">
      {isStaff ? (
        <>
          <Status loading={draft.loading && !draft.data} error={draft.error} />
          {draft.data ? <ReportForm key={draft.data.reportDate} draft={draft.data} onSaved={history.reload} /> : null}
        </>
      ) : null}
      <section className={CARD}>
        <h2 className="text-sm font-black text-slate-900 dark:text-white">Submitted reports</h2>
        <Status loading={history.loading && !history.data} error={history.error} empty={!!history.data && history.data.length === 0 && "No reports yet."} />
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {history.data?.map((r) => <ReportRow key={r.id} r={r} />)}
        </ul>
      </section>
    </div>
  );
}
