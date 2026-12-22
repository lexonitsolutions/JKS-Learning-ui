"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, IndianRupee, Loader2, Receipt, X } from "lucide-react";
import { getFeeSummary, PAYMENT_MODES, recordStaffPayment, type FeeSummary, type PaymentMode } from "@/lib/api/staff-work-api";

const inr = (cents: number) => `₹${(cents / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dayTime = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const todayLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
const FIELD =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-[#1E5EFF] focus:ring-2 focus:ring-[#1E5EFF]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const LABEL = "block space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300";

/**
 * Records a fee payment for one enrollment. Each save adds a payment to the
 * history (nothing is overwritten); balances, instalments, the receipt invoice
 * and the admin and student views all update from the same record.
 */
export function FeeUpdateModal({
  enrollmentId,
  studentName,
  onClose,
  onSaved,
}: {
  enrollmentId: string;
  studentName: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const [summary, setSummary] = useState<FeeSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<PaymentMode>("UPI");
  const [paidOn, setPaidOn] = useState(todayLocal());
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [instalment, setInstalment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = () =>
    getFeeSummary(enrollmentId)
      .then((s) => {
        setSummary(s);
        setLoadError(null);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load the fee details."));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrollmentId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const amountCents = Math.round((Number(amount) || 0) * 100);
  const remainingAfter = summary ? Math.max(0, summary.pendingCents - amountCents) : 0;
  const tooMuch = !!summary && amountCents > summary.pendingCents;
  const openInstalments = useMemo(
    () => (summary?.installments ?? []).filter((i) => i.status !== "PAID" && i.amountCents > i.paidAmountCents),
    [summary],
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary || amountCents < 100 || tooMuch) return;
    setSaving(true);
    setError(null);
    try {
      const res = await recordStaffPayment(enrollmentId, {
        amountCents,
        paymentMode: mode,
        paidAt: new Date(`${paidOn}T12:00:00`).toISOString(),
        transactionRef: reference.trim() || undefined,
        notes: notes.trim() || undefined,
        installmentItemId: instalment || undefined,
      });
      setDone(`Saved. Receipt ${res.invoice.invoiceNumber} issued.`);
      setAmount("");
      setReference("");
      setNotes("");
      setInstalment("");
      await load();
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record the payment.");
    } finally {
      setSaving(false);
    }
  };

  const paidPct = summary && summary.agreedFeeCents > 0 ? Math.min(100, Math.round((summary.paidCents / summary.agreedFeeCents) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Update fees for ${studentName}`}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl animate-in slide-in-from-bottom-4 duration-200 dark:border-slate-800 dark:bg-surface-secondary sm:rounded-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-[10.5px] font-black uppercase tracking-wider text-[#1E5EFF]">Update fees</p>
            <h2 className="truncate text-base font-black text-[#0B1F3A] dark:text-white">{studentName}</h2>
            <p className="truncate text-[11px] text-slate-500">{summary?.courseTitle ?? "Loading…"}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {loadError ? (
            <p role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">{loadError}</p>
          ) : !summary ? (
            <p className="flex items-center gap-2 p-5 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading fee details…</p>
          ) : (
            <>
              <section className="grid grid-cols-3 gap-2 px-5 pt-4">
                {[
                  { name: "Total fee", value: inr(summary.agreedFeeCents), tone: "text-[#0B1F3A] dark:text-white" },
                  { name: "Paid", value: inr(summary.paidCents), tone: "text-emerald-600" },
                  { name: "Remaining", value: inr(summary.pendingCents), tone: summary.pendingCents ? "text-rose-600" : "text-emerald-600" },
                ].map((k) => (
                  <div key={k.name} className="rounded-xl border border-slate-100 bg-[#F5F8FF] p-3 dark:border-slate-800 dark:bg-slate-900/50">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{k.name}</p>
                    <p className={`mt-0.5 text-sm font-black sm:text-base ${k.tone}`}>{k.value}</p>
                  </div>
                ))}
              </section>
              <div className="mx-5 mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${paidPct}%` }} />
              </div>
              <p className="mx-5 mt-1 text-[10.5px] text-slate-500">{paidPct}% paid</p>

              {summary.pendingCents > 0 ? (
                <form onSubmit={save} className="grid gap-3 px-5 py-4 sm:grid-cols-2">
                  <label className={LABEL}>
                    Amount paid (₹)
                    <div className="relative">
                      <IndianRupee className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input required type="number" inputMode="decimal" min={1} step="0.01" max={summary.pendingCents / 100} value={amount} onChange={(e) => setAmount(e.target.value)} className={`${FIELD} pl-7`} placeholder="0" />
                    </div>
                    {tooMuch ? <span className="block text-[10.5px] font-semibold text-rose-600">More than the remaining {inr(summary.pendingCents)}.</span> : null}
                  </label>
                  <label className={LABEL}>
                    Payment date
                    <input required type="date" max={todayLocal()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={FIELD} />
                  </label>
                  <label className={LABEL}>
                    Payment method
                    <select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)} className={FIELD}>
                      {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </label>
                  <label className={LABEL}>
                    Transaction reference <span className="font-medium text-slate-400">(optional)</span>
                    <input value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} className={FIELD} placeholder="UPI ref, cheque no., …" />
                  </label>
                  {openInstalments.length ? (
                    <label className={`${LABEL} sm:col-span-2`}>
                      Apply to instalment <span className="font-medium text-slate-400">(optional, oldest first by default)</span>
                      <select value={instalment} onChange={(e) => setInstalment(e.target.value)} className={FIELD}>
                        <option value="">Oldest unpaid first</option>
                        {openInstalments.map((i, n) => (
                          <option key={i.id} value={i.id}>
                            #{n + 1} · due {dayTime(i.dueDate)} · {inr(i.amountCents - i.paidAmountCents)} left
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <label className={`${LABEL} sm:col-span-2`}>
                    Notes <span className="font-medium text-slate-400">(optional)</span>
                    <textarea rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={FIELD} placeholder="Anything the team should know about this payment" />
                  </label>
                  <div className="flex flex-col gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3 text-[11px] dark:border-slate-700 dark:bg-slate-900/40 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-slate-600 dark:text-slate-300">
                      Remaining after this payment: <b className={remainingAfter ? "text-rose-600" : "text-emerald-600"}>{inr(remainingAfter)}</b>
                    </span>
                    <button type="submit" disabled={saving || amountCents < 100 || tooMuch} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E5EFF] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#164ad1] disabled:opacity-50">
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Receipt className="h-3.5 w-3.5" />}
                      Record payment
                    </button>
                  </div>
                  {error ? <p role="alert" className="text-[11px] font-semibold text-rose-600 sm:col-span-2">{error}</p> : null}
                  {done ? <p role="status" className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 sm:col-span-2"><CheckCircle2 className="h-3.5 w-3.5" /> {done}</p> : null}
                </form>
              ) : (
                <p className="m-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> {done ?? "The fee is fully paid."}
                </p>
              )}

              <section className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">Payment history</h3>
                {summary.payments.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No payments recorded yet.</p>
                ) : (
                  <ol className="mt-2 space-y-2">
                    {summary.payments.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-[11px] dark:border-slate-800">
                        <div className="min-w-0">
                          <p className="font-bold text-[#0B1F3A] dark:text-white">{inr(p.amountCents)} <span className="font-medium text-slate-500">· {p.method ?? p.type ?? "Payment"}</span></p>
                          <p className="text-slate-500">
                            {dayTime(p.paidAt)} · by {p.recordedBy}
                            {p.transactionRef ? ` · Ref ${p.transactionRef}` : ""}
                          </p>
                          {p.notes ? <p className="mt-0.5 break-words text-slate-600 dark:text-slate-300">{p.notes}</p> : null}
                        </div>
                        {p.invoiceNumber ? <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{p.invoiceNumber}</span> : null}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
