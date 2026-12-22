"use client";

import { useState } from "react";
import { MessageCircle, Smartphone, X } from "lucide-react";
import { logFollowUp, type FollowUpOutcome, type OverdueRow, type PaymentLinks } from "@/lib/api/staff-api";
import { INPUT } from "@/components/staff/ui";

const OUTCOMES: { value: FollowUpOutcome; label: string }[] = [
  { value: "PROMISED_TO_PAY", label: "Promised to Pay" },
  { value: "CALL_LATER", label: "Call Later" },
  { value: "UNREACHABLE", label: "Unreachable" },
];

export const OUTCOME_LABEL: Record<FollowUpOutcome, string> = {
  PROMISED_TO_PAY: "Promised to Pay",
  CALL_LATER: "Call Later",
  UNREACHABLE: "Unreachable",
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dateInput = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

/** What the form needs to know about one overdue instalment. */
export type FeeFollowUpRow = Pick<OverdueRow, "installmentItemId" | "studentName" | "courseTitle" | "overdueBalanceRupees">;

/** Log the result of a fee call, and send the payment link by WhatsApp or SMS. */
export function FeeFollowUpModal({ row, onClose, onSaved }: { row: FeeFollowUpRow; onClose: () => void; onSaved: (outcome: FollowUpOutcome) => void }) {
  const [outcome, setOutcome] = useState<FollowUpOutcome>("PROMISED_TO_PAY");
  const [promisedDate, setPromisedDate] = useState(dateInput(2));
  const [nextDate, setNextDate] = useState(dateInput(1));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<PaymentLinks | null>(null);

  const save = async (channel: "CALL" | "WHATSAPP" | "SMS") => {
    setSaving(true);
    setError(null);
    try {
      const res = await logFollowUp({
        installmentItemId: row.installmentItemId,
        outcome,
        promisedDate: outcome === "PROMISED_TO_PAY" ? promisedDate : undefined,
        nextFollowUpAt: outcome === "CALL_LATER" ? nextDate : undefined,
        notes: notes.trim() || undefined,
        channel,
      });
      setLinks(res.links);
      onSaved(outcome);
      const url = channel === "WHATSAPP" ? res.links.whatsappUrl : channel === "SMS" ? res.links.smsUrl : null;
      if (channel !== "CALL" && !url) {
        setError("Saved, but this student has no valid phone number to message.");
      } else if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      if (channel === "CALL") onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the follow-up.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-surface-secondary">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">Log follow-up</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {row.studentName} · {row.courseTitle} · {inr(row.overdueBalanceRupees)} overdue
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Call result</label>
            <div className="grid grid-cols-3 gap-2">
              {OUTCOMES.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setOutcome(o.value)}
                  className={`rounded-xl border px-2 py-2 text-[11px] font-bold ${
                    outcome === o.value
                      ? "border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]"
                      : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {outcome === "PROMISED_TO_PAY" ? (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Promised payment date</label>
              <input type="date" className={INPUT} value={promisedDate} min={dateInput(0)} onChange={(e) => setPromisedDate(e.target.value)} />
              <p className="mt-1 text-[11px] text-slate-500">The next alert is scheduled for this date.</p>
            </div>
          ) : null}
          {outcome === "CALL_LATER" ? (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Call again on</label>
              <input type="date" className={INPUT} value={nextDate} min={dateInput(0)} onChange={(e) => setNextDate(e.target.value)} />
            </div>
          ) : null}
          {outcome === "UNREACHABLE" ? (
            <p className="text-[11px] text-slate-500">The student returns to your call queue tomorrow.</p>
          ) : null}

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Notes</label>
            <textarea rows={3} className={INPUT} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="What did the student say?" />
          </div>

          {error ? <p className="rounded-lg bg-rose-50 p-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p> : null}
          {links ? (
            <p className="rounded-lg bg-emerald-50 p-2 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Follow-up saved.</p>
          ) : null}

          <div className="grid gap-2 pt-1 sm:grid-cols-3">
            <button type="button" disabled={saving} onClick={() => save("CALL")} className="rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60">
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" disabled={saving} onClick={() => save("WHATSAPP")} className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
              <MessageCircle className="h-3.5 w-3.5" /> Save + WhatsApp
            </button>
            <button type="button" disabled={saving} onClick={() => save("SMS")} className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-900 disabled:opacity-60">
              <Smartphone className="h-3.5 w-3.5" /> Save + SMS
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">WhatsApp and SMS open with the payment link filled in; you press send.</p>
        </div>
      </div>
    </div>
  );
}
