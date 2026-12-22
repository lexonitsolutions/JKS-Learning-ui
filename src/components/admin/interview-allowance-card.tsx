"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { INTERVIEW_ATTEMPTS_API, type AttemptsApi } from "@/lib/data/attempts-api";
import { TPL_BTN, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

type Overview = Awaited<ReturnType<AttemptsApi["fetchStudentAttempts"]>>;

/** One student's attempt limit: current numbers, editing and change history. */
export function InterviewAllowanceCard({
  studentId,
  onChanged,
  api = INTERVIEW_ATTEMPTS_API,
}: {
  studentId: string;
  onChanged?: () => void;
  api?: AttemptsApi;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [total, setTotal] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.fetchStudentAttempts(studentId);
      setData(d);
      setTotal(String(d.allowance.total));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the attempt limit.");
    }
  }, [studentId, api]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    const n = Number(total);
    if (total.trim() === "" || !Number.isInteger(n) || n < 0 || n > 1000) {
      setError("Enter a whole number from 0 to 1000.");
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await api.setStudentAttempts(studentId, n, reason.trim() || undefined);
      setReason("");
      setSaved(true);
      await load();
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return error ? (
      <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>
    ) : (
      <p className="flex items-center gap-2 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading attempts…
      </p>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-surface-secondary">
      <p className="text-sm font-bold capitalize text-slate-900 dark:text-white">{api.noun} attempts</p>
      <dl className="grid grid-cols-3 gap-2">
        {[
          ["Total allowed", data.allowance.total],
          ["Used", data.allowance.used],
          ["Remaining", data.allowance.remaining],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-slate-50 p-2.5 dark:bg-surface-elevated">
            <dt className="text-[10.5px] font-semibold text-slate-500">{k}</dt>
            <dd className="text-lg font-black text-slate-900 dark:text-white">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          New total
          <input type="number" min={0} max={1000} value={total} onChange={(e) => setTotal(e.target.value)} className={`${TPL_INPUT} mt-1 !w-28`} />
        </label>
        <label className="min-w-[160px] flex-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Reason (optional)
          <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className={`${TPL_INPUT} mt-1`} />
        </label>
        <button type="button" onClick={save} disabled={busy} className={TPL_BTN}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Update limit
        </button>
      </div>
      <p className="text-[11px] text-slate-500">Changing the total never resets attempts already used.</p>
      {saved && <p role="status" className="text-xs font-semibold text-emerald-600">Attempt limit updated.</p>}
      {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
      {data.changes.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-slate-500">Change history ({data.changes.length})</summary>
          <ul className="mt-2 space-y-1.5 text-slate-600 dark:text-slate-300">
            {data.changes.map((c) => (
              <li key={c.id}>
                <b>{c.previousTotal} → {c.newTotal}</b> by {c.actorName ?? "Administrator"} on {new Date(c.createdAt).toLocaleString("en-IN")}
                {c.reason ? ` · ${c.reason}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
