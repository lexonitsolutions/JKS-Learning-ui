"use client";

import { useEffect, useRef } from "react";
import { FileCheck2, Loader2, LogOut, Pause } from "lucide-react";

interface Props {
  answered: number;
  timeLeft: string | null;
  /** Something is typed or recorded that was not sent yet. */
  hasDraft: boolean;
  /** Admins have no attempts to give back. */
  usesAttempt: boolean;
  busy: "pause" | "end" | null;
  /** An answer is on its way, so nothing can be chosen for a moment. */
  waiting: boolean;
  error: string | null;
  onPause: () => void;
  onEnd: () => void;
  onStay: () => void;
}

const CHOICE =
  "group flex w-full cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

/** Shown when the student tries to leave: pause, end, or carry on. */
export function LeaveInterviewDialog({ answered, timeLeft, hasDraft, usesAttempt, busy, waiting, error, onPause, onEnd, onStay }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);
  const locked = !!busy || waiting;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="leave-title"
      aria-describedby="leave-text"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onStay();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && !busy) onStay();
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-[28px] border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm dark:border-slate-700 dark:bg-surface-secondary dark:text-white sm:inset-0 sm:m-auto sm:h-fit sm:max-w-md sm:rounded-[28px]"
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
        <h2 id="leave-title" className="text-xl font-bold leading-tight">Leave this interview?</h2>
        <p id="leave-text" className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          You can pause and come back later, or end it now.
        </p>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={onPause}
            disabled={locked}
            className={`${CHOICE} border-blue-200 bg-blue-50 hover:border-[#2563EB] focus-visible:outline-[#2563EB] dark:border-blue-900 dark:bg-blue-950/40 dark:hover:border-blue-500`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
              {busy === "pause" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Pause className="h-5 w-5 fill-current" />}
            </span>
            <span>
              <span className="block text-[15px] font-bold">Pause interview</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-slate-600 dark:text-slate-300">
                The clock stops{timeLeft ? ` with ${timeLeft} left` : ""}. Your answers are kept.
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onEnd}
            disabled={locked}
            className={`${CHOICE} border-slate-200 bg-white hover:border-rose-400 focus-visible:outline-rose-500 dark:border-slate-700 dark:bg-surface-elevated dark:hover:border-rose-500`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
              {busy === "end" ? <Loader2 className="h-5 w-5 animate-spin" /> : answered ? <FileCheck2 className="h-5 w-5" /> : <LogOut className="h-5 w-5" />}
            </span>
            <span>
              <span className="block text-[15px] font-bold">{answered ? "End and get my report" : "End interview"}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-slate-600 dark:text-slate-300">
                {answered
                  ? `Your report covers the ${answered === 1 ? "1 answer" : `${answered} answers`} you sent. You can't continue afterwards.`
                  : `You haven't answered anything yet, so there is no report${usesAttempt ? " and your attempt is given back" : ""}.`}
              </span>
            </span>
          </button>
        </div>

        {hasDraft && answered > 0 && (
          <p className="mt-3 text-[13px] text-amber-700 dark:text-amber-400">
            The answer you haven&apos;t sent is kept if you pause, but it isn&apos;t in the report if you end now.
          </p>
        )}
        {waiting && !busy && (
          <p role="status" className="mt-3 text-[13px] text-slate-600 dark:text-slate-300">Your last answer is being sent. One moment…</p>
        )}
        {error && <p role="alert" className="mt-3 text-[13px] font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

        <button
          type="button"
          autoFocus
          onClick={onStay}
          disabled={!!busy}
          className="mt-4 min-h-11 w-full cursor-pointer rounded-xl text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#2563EB] disabled:opacity-50 dark:text-slate-200 dark:hover:bg-surface-hover"
        >
          Continue the interview
        </button>
      </div>
    </dialog>
  );
}
