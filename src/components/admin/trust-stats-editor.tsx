"use client";

import { useEffect, useState } from "react";
import { ChartNoAxesColumn, ExternalLink, Loader2, RotateCcw } from "lucide-react";
import {
  adminGetTrustStats,
  adminResetTrustStats,
  adminSaveTrustStats,
  DEFAULT_TRUST_STATS,
  type TrustStat,
} from "@/lib/data/success-stories-api";

const INPUT =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E5EFF] focus:ring-2 focus:ring-[#1E5EFF]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

const format = (s: TrustStat) => `${s.prefix}${s.value.toLocaleString("en-US")}${s.suffix}`;
const same = (a: TrustStat[], b: TrustStat[]) => JSON.stringify(a) === JSON.stringify(b);

/** The four numbers under the homepage hero, edited by an administrator. */
export function TrustStatsEditor() {
  const [saved, setSaved] = useState<TrustStat[] | null>(null);
  const [draft, setDraft] = useState<TrustStat[]>(DEFAULT_TRUST_STATS);
  const [busy, setBusy] = useState<"save" | "reset" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    adminGetTrustStats()
      .then((res) => {
        if (!alive) return;
        setSaved(res.stats);
        setDraft(res.stats);
      })
      .catch((e) => alive && setMessage({ ok: false, text: errMsg(e) }));
    return () => {
      alive = false;
    };
  }, []);

  const change = (i: number, patch: Partial<TrustStat>) =>
    setDraft((rows) => rows.map((r, at) => (at === i ? { ...r, ...patch } : r)));

  const complete = draft.every((s) => s.label.trim().length >= 2);
  const dirty = saved !== null && !same(draft, saved);

  async function run(kind: "save" | "reset") {
    setBusy(kind);
    setMessage(null);
    try {
      const res = kind === "save" ? await adminSaveTrustStats(draft) : await adminResetTrustStats();
      setSaved(res.stats);
      setDraft(res.stats);
      setMessage({ ok: true, text: kind === "save" ? "Saved. The homepage now shows these numbers." : "Back to the original numbers." });
    } catch (e) {
      setMessage({ ok: false, text: errMsg(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="trust-stats-title"
      className="rounded-[20px] border border-white/70 bg-white/80 p-4 shadow-[0_8px_30px_rgb(20,50,100,0.06)] sm:p-5 dark:border-slate-800/80 dark:bg-surface-secondary/90 dark:shadow-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="trust-stats-title" className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ChartNoAxesColumn className="h-4 w-4 text-[#1E5EFF]" aria-hidden="true" />
            Homepage numbers
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            The four figures under the hero on the home page. Only publish numbers you can back up.
          </p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A52E0] hover:underline dark:text-blue-300"
        >
          View home page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {draft.map((stat, i) => (
          <fieldset key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700/80">
            <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Number {i + 1}
            </legend>
            <div className="text-center text-xl font-extrabold text-[#1E5EFF] dark:text-blue-400" aria-hidden="true">
              {format(stat)}
            </div>
            <div className="mt-3 space-y-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Label
                <input
                  value={stat.label}
                  maxLength={40}
                  onChange={(e) => change(i, { label: e.target.value })}
                  className={`mt-1 ${INPUT}`}
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Before
                  <input
                    value={stat.prefix}
                    maxLength={3}
                    placeholder="+"
                    onChange={(e) => change(i, { prefix: e.target.value })}
                    className={`mt-1 ${INPUT}`}
                  />
                </label>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Number
                  <input
                    value={String(stat.value)}
                    inputMode="numeric"
                    onChange={(e) => change(i, { value: Math.min(Number(e.target.value.replace(/\D/g, "")) || 0, 999_999_999) })}
                    className={`mt-1 ${INPUT}`}
                  />
                </label>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  After
                  <input
                    value={stat.suffix}
                    maxLength={3}
                    placeholder="%"
                    onChange={(e) => change(i, { suffix: e.target.value })}
                    className={`mt-1 ${INPUT}`}
                  />
                </label>
              </div>
            </div>
          </fieldset>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => run("save")}
          disabled={busy !== null || !dirty || !complete}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5EFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1649CC] disabled:cursor-default disabled:opacity-50"
        >
          {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save numbers
        </button>
        <button
          type="button"
          onClick={() => run("reset")}
          disabled={busy !== null || saved === null || same(saved, DEFAULT_TRUST_STATS)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-default disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {busy === "reset" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
          Use original numbers
        </button>
        {message && (
          <p role="status" className={`text-xs font-semibold ${message.ok ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
