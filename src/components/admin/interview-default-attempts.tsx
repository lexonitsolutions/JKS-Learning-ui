"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { INTERVIEW_ATTEMPTS_API, type AttemptsApi } from "@/lib/data/attempts-api";
import { TPL_BTN, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** The attempt limit for every student who has not been given their own. */
export function InterviewDefaultAttempts({ onSaved, api = INTERVIEW_ATTEMPTS_API }: { onSaved: () => void; api?: AttemptsApi }) {
  const [saved, setSaved] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .fetchSettings()
      .then((s) => {
        setSaved(s.defaultAttempts);
        setValue(String(s.defaultAttempts));
      })
      .catch((e) => setError(msg(e)));
  }, [api]);

  const n = Number(value);
  const valid = value.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 1000;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const s = await api.saveSettings(n);
      setSaved(s.defaultAttempts);
      onSaved();
    } catch (e) {
      setError(msg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[20px] border border-slate-200 bg-white/80 p-4 dark:border-slate-800 dark:bg-surface-secondary/90">
      <form
        className="flex flex-wrap items-end justify-between gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void save();
        }}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Default attempts per student</h3>
          <p className="mt-1 text-xs text-slate-500">
            Applies to every student without their own limit. Limits you set for a student are not changed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={1000}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={saved === null}
            aria-label="Default attempts per student"
            className={`${TPL_INPUT} !w-24`}
          />
          <button type="submit" disabled={busy || !valid || saved === null || n === saved} className={TPL_BTN}>
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save
          </button>
        </div>
      </form>
      {saved === 0 && (
        <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
          The default is 0, so students cannot use {api.noun} attempts until you set a default or give them attempts.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </section>
  );
}
