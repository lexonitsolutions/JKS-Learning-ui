"use client";

import { useMemo, useState } from "react";
import { Calendar, Loader2 } from "lucide-react";
import {
  createOrUpdateInstallmentPlan,
  type StudentFinancialRecord,
} from "@/lib/data/payments-api";
import { EMI_DURATIONS, previewEmi } from "@/lib/utils/emi";
import { formatINR } from "@/lib/utils/format-money";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

interface Props {
  student: StudentFinancialRecord;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

const LABEL = "block text-xs font-semibold text-slate-700 dark:text-slate-300";
const day = (d: string | Date) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const tomorrowIso = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export function EmiPlanModal({ student, onClose, onSaved }: Props) {
  const plan = student.installmentPlan;
  const paidOnSchedule = (plan?.items ?? []).reduce((s, i) => s + i.paidRupees, 0);

  // An older, longer plan opens on the longest duration now offered.
  const [duration, setDuration] = useState<number>(() =>
    plan?.durationMonths && EMI_DURATIONS.includes(plan.durationMonths) ? plan.durationMonths : 3,
  );
  const [downPayment, setDownPayment] = useState<number>(Math.max(0, +(student.paidRupees - paidOnSchedule).toFixed(2)));
  const [firstDue, setFirstDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      previewEmi({
        agreedRupees: student.agreedFeeRupees,
        paidRupees: student.paidRupees,
        downPaymentRupees: downPayment,
        durationMonths: duration,
        firstDueDate: firstDue || undefined,
        existingItems: plan?.items ?? [],
      }),
    [student, downPayment, duration, firstDue, plan],
  );

  const save = async () => {
    if (preview.error) {
      setError(preview.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createOrUpdateInstallmentPlan({
        enrollmentId: student.enrollmentId,
        durationMonths: duration,
        downPaymentCents: Math.round(downPayment * 100),
        firstDueDate: firstDue ? `${firstDue}T10:00:00.000Z` : undefined,
      });
      await onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to configure the installment plan.");
    } finally {
      setBusy(false);
    }
  };

  const stats: [string, string][] = [
    ["Total course fee", formatINR(student.agreedFeeRupees)],
    ["Amount paid", formatINR(student.paidRupees)],
    ["Remaining balance", formatINR(student.outstandingRupees)],
    ["EMI duration", `${duration} month${duration === 1 ? "" : "s"}`],
    ["New installments", String(preview.items.length)],
    ["Installment amount", preview.items.length ? formatINR(preview.items[preview.items.length - 1].amountRupees) : "—"],
  ];

  return (
    <ModalShell
      title="Configure student EMI plan"
      subtitle={`${student.studentName} · ${student.courseTitle}`}
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <button type="button" onClick={onClose} className={TPL_BTN_GHOST}>Cancel</button>
          <button type="button" onClick={save} disabled={busy || Boolean(preview.error)} className={TPL_BTN}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Calendar className="h-3.5 w-3.5" />} Save EMI plan
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <fieldset>
          <legend className={LABEL}>EMI duration</legend>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {EMI_DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={duration === d}
                onClick={() => setDuration(d)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  duration === d
                    ? "border-[#2563EB] bg-[#2563EB] text-white"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-surface-hover"
                }`}
              >
                {d} {d === 1 ? "Month" : "Months"}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            Down payment (₹)
            <input
              type="number"
              min={0}
              max={student.agreedFeeRupees}
              value={downPayment}
              onChange={(e) => setDownPayment(Math.max(0, Number(e.target.value) || 0))}
              className={`${TPL_INPUT} mt-1`}
            />
          </label>
          <label className={LABEL}>
            First due date
            <input type="date" min={tomorrowIso()} value={firstDue} onChange={(e) => setFirstDue(e.target.value)} className={`${TPL_INPUT} mt-1`} />
          </label>
        </div>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-slate-50 p-2.5 dark:bg-surface-elevated">
              <dt className="text-[10.5px] font-semibold text-slate-500">{k}</dt>
              <dd className="text-sm font-black text-slate-900 dark:text-white">{v}</dd>
            </div>
          ))}
        </dl>

        {preview.keptCount > 0 && (
          <p className="text-[11px] text-slate-500">
            {preview.keptCount} installment(s) that already received money stay as they are. Existing payments and invoices are not changed.
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500 dark:bg-surface-elevated">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Due date</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
              {preview.items.map((i) => (
                <tr key={i.number}>
                  <td className="px-3 py-1.5 font-bold">{i.number}</td>
                  <td className="px-3 py-1.5">{day(i.dueDate)}</td>
                  <td className="px-3 py-1.5 text-right font-bold">{formatINR(i.amountRupees)}</td>
                  <td className="px-3 py-1.5 text-right text-slate-400">New</td>
                </tr>
              ))}
              {preview.items.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-3 text-center text-slate-400">Nothing left to schedule.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {plan && plan.items.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer font-semibold text-slate-500">Current schedule</summary>
            <ul className="mt-2 space-y-1">
              {plan.items.map((i) => (
                <li key={i.id} className="flex flex-wrap justify-between gap-2 text-slate-600 dark:text-slate-300">
                  <span>#{i.number} · {day(i.dueDate)}</span>
                  <span>
                    {formatINR(i.paidRupees)} of {formatINR(i.amountRupees)} · <b>{i.status.replace(/_/g, " ")}</b>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}

        {(error || preview.error) && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error || preview.error}</p>
        )}
      </div>
    </ModalShell>
  );
}
