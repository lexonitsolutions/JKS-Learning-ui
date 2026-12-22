"use client";

import { useState } from "react";
import { Loader2, Send, ShoppingCart, Ticket } from "lucide-react";
import type { AccessKind } from "@/lib/data/ai-api";
import type { AttemptAllowance, AttemptRequest } from "@/lib/data/interview-api";
import { INTERVIEW_ATTEMPTS_API, type AttemptsApi } from "@/lib/data/attempts-api";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

interface Props {
  overview: { allowance: AttemptAllowance; requests: AttemptRequest[] };
  onChanged: () => void | Promise<void>;
  /** Which attempts these are; mock interviews unless given. */
  api?: AttemptsApi;
  /** What one attempt does, e.g. "take another interview". */
  action?: string;
}

/** Attempts allowed, used and remaining, with a way to ask for more. */
export function AttemptsPanel({ overview, onChanged, api = INTERVIEW_ATTEMPTS_API, action = "take another interview" }: Props) {
  const short = api.noun === "mock interview" ? "interview" : api.noun;
  const { allowance, requests } = overview;
  const pending = requests.find((r) => r.status === "PENDING");
  const lastDecided = requests.find((r) => r.status !== "PENDING");
  /** Which kind of request is being written; null when the dialog is closed. */
  const [open, setOpen] = useState<AccessKind | null>(null);
  const [count, setCount] = useState(2);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (allowance.unlimited) {
    return <p className="text-xs font-semibold text-slate-500">Staff accounts have unlimited practice attempts.</p>;
  }

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.requestAttempts(count, message.trim() || undefined, open ?? "ACCESS");
      setOpen(null);
      setMessage("");
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send your request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-surface-elevated">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="grid grid-cols-3 gap-4 sm:gap-8">
          {[
            ["Total allowed", allowance.total],
            ["Used", allowance.used],
            ["Remaining", allowance.remaining],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] font-semibold text-slate-500">{label}</dt>
              <dd
                className={`text-xl font-black ${
                  label === "Remaining" && value === 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"
                }`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {pending ? (
          <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
            {pending.kind === "PURCHASE" ? "Purchase" : "Request"} of {pending.requestedAttempts} more is waiting for
            review
          </span>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen("ACCESS")} className={TPL_BTN_GHOST}>
              <Ticket className="h-3.5 w-3.5" /> Request more attempts
            </button>
            <button type="button" onClick={() => setOpen("PURCHASE")} className={TPL_BTN}>
              <ShoppingCart className="h-3.5 w-3.5" /> Buy &amp; use it
            </button>
          </div>
        )}
      </div>
      {allowance.remaining === 0 && !pending && (
        <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {allowance.total === 0
            ? `No ${short} attempts have been assigned to you yet. Ask your administrator for them.`
            : `You have used all your attempts. Request more to ${action}.`}
        </p>
      )}
      {lastDecided && !pending && (
        <p className="mt-2 text-[11px] text-slate-500">
          Last request {lastDecided.status === "APPROVED" ? `approved: ${lastDecided.grantedAttempts} attempt(s) added` : "declined"}
          {lastDecided.reviewNote ? ` · ${lastDecided.reviewNote}` : ""}
        </p>
      )}

      {open && (
        <ModalShell
          title={open === "PURCHASE" ? `Buy ${short} attempts` : `Request more ${short} attempts`}
          subtitle={
            open === "PURCHASE"
              ? "No online payment is taken here. An administrator approves your purchase before it can be used."
              : "An administrator reviews every request."
          }
          onClose={() => setOpen(null)}
          width="max-w-md"
          footer={
            <>
              <button type="button" onClick={() => setOpen(null)} className={TPL_BTN_GHOST}>Cancel</button>
              <button type="button" onClick={submit} disabled={busy || count < 1 || count > 20} className={TPL_BTN}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send request
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {open === "PURCHASE" ? "Attempts to buy" : "Additional attempts needed"}
              <input
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(e) => setCount(Math.floor(Number(e.target.value) || 0))}
                className={`${TPL_INPUT} mt-1`}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Message to the administrator (optional)
              <textarea
                rows={3}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={`${TPL_INPUT} mt-1`}
              />
            </label>
            {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
          </div>
        </ModalShell>
      )}
    </div>
  );
}
