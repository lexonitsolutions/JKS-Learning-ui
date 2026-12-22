"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Loader2, Sparkles, TrendingUp, Wand2, X } from "lucide-react";
import { analyzeResume, rescoreResume, type ResumeAnalysis, type ResumeScores } from "@/lib/data/ai-api";
import { FeatureAccessGate, useFeatureAccess } from "@/components/common/feature-access-gate";
import { AttemptsPanel } from "@/components/ai-interview/attempts-panel";
import { RESUME_ATTEMPTS_API, fetchResumeAttemptsOverview, type ResumeAttemptsOverview } from "@/lib/data/attempts-api";

interface Props {
  open: boolean;
  onClose: () => void;
  resumeData: unknown;
  /** Replace a bullet in the resume. Returns true if the text was found and replaced. */
  onApplyBullet: (original: string, enhanced: string) => boolean;
}

function ScoreChip({ label, value, gain = 0, busy = false }: { label: string; value: number; gain?: number; busy?: boolean }) {
  const tone =
    value >= 75
      ? "text-emerald-600 dark:text-emerald-400"
      : value >= 50
        ? "text-amber-500 dark:text-amber-400"
        : "text-rose-600 dark:text-rose-400";
  return (
    <div className={`relative rounded-xl border border-slate-200 bg-white p-3 text-center transition-opacity dark:border-slate-700 dark:bg-surface-elevated ${busy ? "opacity-60" : ""}`}>
      <p className={`text-2xl font-extrabold tabular-nums ${tone}`}>{value}</p>
      <p className="mt-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      {gain > 0 && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          +{gain}
        </span>
      )}
    </div>
  );
}

export function AiResumeAssistant({ open, onClose, resumeData, onApplyBullet }: Props) {
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [applied, setApplied] = useState<Record<string, "done" | "missing">>({});
  // Scores from the last full analysis, the job description it used, and the
  // suggestions applied since, so the scores can be updated after applying.
  const [baseline, setBaseline] = useState<ResumeScores | null>(null);
  const [analysedJd, setAnalysedJd] = useState("");
  const [appliedChanges, setAppliedChanges] = useState<{ original: string; enhanced: string }[]>([]);
  const [rescoring, setRescoring] = useState(false);
  const [rescoreError, setRescoreError] = useState<string | null>(null);
  const resumeRef = useRef(resumeData);
  const rescoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    resumeRef.current = resumeData;
  }, [resumeData]);
  useEffect(() => () => {
    if (rescoreTimer.current) clearTimeout(rescoreTimer.current);
  }, []);
  const access = useFeatureAccess("AI_RESUME_REVIEW");
  const [attempts, setAttempts] = useState<ResumeAttemptsOverview | null>(null);
  const loadAttempts = useCallback(async () => {
    try {
      setAttempts(await fetchResumeAttemptsOverview());
    } catch {
      setAttempts(null); // the server still enforces the limit
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching when the panel opens
    if (open && access.state?.canUse) void loadAttempts();
  }, [open, access.state?.canUse, loadAttempts]);
  const outOfAttempts = !!attempts && !attempts.allowance.unlimited && attempts.allowance.remaining <= 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const jd = jobDescription.trim();
      const result = await analyzeResume(resumeData, jd);
      setAnalysis(result);
      setApplied({});
      setBaseline(pickScores(result));
      setAnalysedJd(jd);
      setAppliedChanges([]);
      setRescoreError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed. Please try again.");
    } finally {
      setLoading(false);
      void loadAttempts();
    }
  }

  // Scores the updated resume against the last analysis. Several quick
  // "Apply" clicks are sent together.
  function scheduleRescore(changes: { original: string; enhanced: string }[]) {
    if (!baseline) return;
    if (rescoreTimer.current) clearTimeout(rescoreTimer.current);
    setRescoring(true);
    setRescoreError(null);
    rescoreTimer.current = setTimeout(async () => {
      try {
        const scores = await rescoreResume({
          // The resume page has saved the applied text by now.
          resumeData: resumeRef.current,
          targetJobDescription: analysedJd,
          previous: baseline,
          appliedChanges: changes,
        });
        setAnalysis((a) => (a ? { ...a, ...scores } : a));
      } catch (err) {
        setRescoreError(err instanceof Error ? err.message : "Could not update the score. Please try again.");
      } finally {
        setRescoring(false);
      }
    }, 1200);
  }

  const gain = (key: keyof ResumeScores) =>
    analysis && baseline ? Math.max(0, (analysis[key] ?? 0) - (baseline[key] ?? 0)) : 0;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <aside
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl dark:bg-surface-secondary"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur dark:border-slate-800 dark:bg-surface-secondary/95">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#2563EB] dark:text-blue-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">AI Resume Review</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-surface-hover"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {access.state && !access.state.canUse && (
          <div className="p-5">
            <FeatureAccessGate
              feature="AI_RESUME_REVIEW"
              title="AI Resume Review"
              state={access.state}
              onChanged={access.reload}
              compact
            />
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              You can keep creating and editing your resume as usual while you wait.
            </p>
          </div>
        )}
        {access.error && !access.state && (
          <p role="alert" className="p-5 text-xs text-rose-600 dark:text-rose-400">
            {access.error}
          </p>
        )}

        {access.state?.canUse && (
        <div className="space-y-5 p-5">
          {attempts ? (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                AI resume attempts <span className="font-normal text-slate-400">· each analysis or AI import uses one</span>
              </p>
              <AttemptsPanel overview={attempts} onChanged={loadAttempts} api={RESUME_ATTEMPTS_API} action="analyse your resume again" />
            </div>
          ) : null}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="ai-jd">
              Target job description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="ai-jd"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={4}
              maxLength={6000}
              placeholder="Paste a job description to get keyword and match scoring against it…"
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-surface-elevated dark:text-white"
            />
            <button
              type="button"
              onClick={run}
              disabled={loading || outOfAttempts}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {loading ? "Analysing your resume…" : analysis ? "Analyse again" : "Analyse my resume"}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {analysis && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <ScoreChip label="ATS score" value={analysis.atsScore} gain={gain("atsScore")} busy={rescoring} />
                <ScoreChip label="Formatting" value={analysis.formattingScore} gain={gain("formattingScore")} busy={rescoring} />
                <ScoreChip label="Impact" value={analysis.impactScore} gain={gain("impactScore")} busy={rescoring} />
                <ScoreChip label="Keywords" value={analysis.keywordScore} gain={gain("keywordScore")} busy={rescoring} />
              </div>
              {(rescoring || rescoreError || appliedChanges.length > 0) && (
                <div
                  role="status"
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    rescoreError
                      ? "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300"
                      : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                  }`}
                >
                  {rescoring ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating your scores with the applied changes…
                    </>
                  ) : rescoreError ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" /> {rescoreError}
                      <button type="button" onClick={() => scheduleRescore(appliedChanges)} className="ml-auto underline">
                        Retry
                      </button>
                    </>
                  ) : (
                    <>
                      <TrendingUp className="h-3.5 w-3.5" /> Scores updated for {appliedChanges.length} applied suggestion
                      {appliedChanges.length === 1 ? "" : "s"}. This did not use an AI attempt.
                    </>
                  )}
                </div>
              )}
              {analysis.jobMatchScore !== undefined && (
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Match with target job: <span className="text-[#2563EB] dark:text-blue-400">{analysis.jobMatchScore}%</span>
                  {gain("jobMatchScore") > 0 && (
                    <span className="ml-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">+{gain("jobMatchScore")}</span>
                  )}
                </p>
              )}

              <Section title="Critical fixes" items={analysis.criticalFixes} />
              <Section title="Strengths" items={analysis.strengths} />

              {analysis.missingKeywords.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Missing keywords</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {analysis.missingKeywords.map((k) => (
                      <span
                        key={k}
                        className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {analysis.bulletEnhancements.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Suggested bullet rewrites</h3>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Replace any <span className="font-mono">[bracketed]</span> placeholder with your real numbers. Never keep
                    figures that are not true.
                  </p>
                  <ul className="mt-3 space-y-3">
                    {analysis.bulletEnhancements.map((b) => (
                      <li key={b.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                        <p className="text-xs text-slate-500 line-through dark:text-slate-400">{b.originalBullet}</p>
                        <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">{b.enhancedBullet}</p>
                        {b.reason && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{b.reason}</p>}
                        <button
                          type="button"
                          disabled={applied[b.id] === "done"}
                          onClick={() => {
                            const ok = onApplyBullet(b.originalBullet, b.enhancedBullet);
                            setApplied((p) => ({ ...p, [b.id]: ok ? "done" : "missing" }));
                            if (ok) {
                              const next = [...appliedChanges, { original: b.originalBullet, enhanced: b.enhancedBullet }];
                              setAppliedChanges(next);
                              scheduleRescore(next);
                            }
                          }}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#1E5EFF] hover:bg-blue-100 disabled:opacity-60 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                        >
                          {applied[b.id] === "done" ? <Check className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />}
                          {applied[b.id] === "done" ? "Applied" : "Apply to resume"}
                        </button>
                        {applied[b.id] === "missing" && (
                          <span className="ml-2 text-[11px] text-amber-600 dark:text-amber-400">
                            That bullet was edited - could not find it.
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
        )}
      </aside>
    </div>,
    document.body,
  );
}

function pickScores(a: ResumeAnalysis): ResumeScores {
  return {
    atsScore: a.atsScore,
    formattingScore: a.formattingScore,
    impactScore: a.impactScore,
    keywordScore: a.keywordScore,
    ...(a.jobMatchScore !== undefined ? { jobMatchScore: a.jobMatchScore } : {}),
  };
}

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
        {items.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}
