"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrainCircuit, Loader2, History, ArrowRight, AlertTriangle, Clock, X } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Reveal } from "@/lib/motion/reveal";
import { FeatureAccessGate, useFeatureAccess } from "@/components/common/feature-access-gate";
import { AttemptsPanel } from "@/components/ai-interview/attempts-panel";
import { ResumeUpload } from "@/components/ai-interview/resume-upload";
import { InterviewChat } from "@/components/ai-interview/interview-chat";
import { fetchMyInterviews, type InterviewSessionSummary, type InterviewType } from "@/lib/data/ai-api";
import { fetchInterviewOverview, startTimedInterview, type InterviewOverview } from "@/lib/data/interview-api";
import { deviceVoiceSupported, isDeviceVoiceSaved, isSavingData, loadDeviceVoice, releaseDeviceVoice } from "@/lib/utils/device-voice";
import { unlockSpeech } from "@/lib/utils/question-speech";
import type { InterviewResume } from "@/lib/utils/interview-resume-store";

const CARD =
  "rounded-[20px] border border-white/70 bg-white/80 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-surface-secondary/90 dark:shadow-none";
// Suggestions only - students may type any technology they know.
const TECH_SUGGESTIONS = [
  "Java",
  "Python",
  "React",
  "React Native",
  "Node.js",
  "JavaScript",
  "TypeScript",
  "Spring Boot",
  "SQL",
  "SAP ABAP",
  "System Design",
];
const MAX_TECHNOLOGIES = 10;
const EXPERIENCE_LEVELS: { value: string; hint: string }[] = [
  { value: "Beginner", hint: "Learning the fundamentals" },
  { value: "Intermediate", hint: "Comfortable building real features" },
  { value: "Advanced", hint: "Deep, production-level experience" },
];
const TYPES: { value: InterviewType; label: string; hint: string }[] = [
  { value: "TECHNICAL", label: "Technical", hint: "Concepts & problem solving" },
  { value: "SCENARIO", label: "Scenario", hint: "Real-world design cases" },
  { value: "HR", label: "HR", hint: "Behavioural & culture fit" },
  { value: "EXPERIENCE", label: "Experience", hint: "Your past projects" },
];
function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

export default function AiInterviewPage() {
  const router = useRouter();
  const access = useFeatureAccess("AI_MOCK_INTERVIEW");
  const [technologies, setTechnologies] = useState<string[]>([]);
  const [techInput, setTechInput] = useState("");
  const [experience, setExperience] = useState(EXPERIENCE_LEVELS[0].value);
  const [type, setType] = useState<InterviewType>("TECHNICAL");
  const [duration, setDuration] = useState(15);
  const [resume, setResume] = useState<InterviewResume | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [overview, setOverview] = useState<InterviewOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<InterviewSessionSummary[] | null>(null);

  const reload = useCallback(async () => {
    const [list, info] = await Promise.all([
      fetchMyInterviews().catch(() => [] as InterviewSessionSummary[]),
      fetchInterviewOverview().catch((e) => {
        setError(errMsg(e));
        return null;
      }),
    ]);
    setHistory(list);
    if (info) {
      setOverview(info);
      setDuration((d) => (info.durations.includes(d) ? d : info.durations[0]));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** How much of the backup voice has arrived, while it is downloading. */
  const [voicePercent, setVoicePercent] = useState<number | null>(null);
  useEffect(() => {
    if (!overview?.prepareBackupVoice || !deviceVoiceSupported()) return;
    let shown = true;
    void (async () => {
      const saved = await isDeviceVoiceSaved();
      if (!shown || (!saved && isSavingData())) return;
      // Without it the interview still works, in the browser's own voice.
      await loadDeviceVoice(saved ? undefined : (percent) => shown && setVoicePercent(percent)).catch(() => {});
      if (shown) setVoicePercent(null);
    })();
    return () => {
      shown = false;
    };
  }, [overview?.prepareBackupVoice]);
  useEffect(() => releaseDeviceVoice, []);

  const noAttempts = !!overview && !overview.allowance.unlimited && overview.allowance.remaining === 0;

  function addTechnologies(raw: string) {
    const parts = raw
      .split(",")
      .map((t) => t.trim().slice(0, 40))
      .filter(Boolean);
    if (parts.length === 0) return;
    setTechnologies((prev) => {
      const next = [...prev];
      for (const p of parts) {
        if (next.length >= MAX_TECHNOLOGIES) break;
        if (!next.some((t) => t.toLowerCase() === p.toLowerCase())) next.push(p);
      }
      return next;
    });
    setTechInput("");
  }

  async function handleStart() {
    // Include text typed but not yet confirmed with Enter.
    const pending = techInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const all = [...technologies];
    for (const p of pending) {
      if (!all.some((t) => t.toLowerCase() === p.toLowerCase())) all.push(p);
    }
    const finalTech = all.slice(0, MAX_TECHNOLOGIES).join(", ");
    if (!finalTech) {
      setError("Add at least one technology you know.");
      return;
    }
    setTechnologies(all.slice(0, MAX_TECHNOLOGIES));
    setTechInput("");
    unlockSpeech();
    setBusy(true);
    setError(null);
    try {
      const res = await startTimedInterview({ technology: finalTech, experience, type, durationMinutes: duration });
      setSessionId(res.sessionId);
    } catch (err) {
      setError(errMsg(err));
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DashboardTopbar
        title="AI Mock Interview"
        subtitle="Practise with an adaptive AI interviewer and get an objective, scored report."
      />

      <div className="flex-1 space-y-6 p-4 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        {!sessionId && (
          <>
            {access.state && !access.state.canUse && (
              <Reveal>
                <FeatureAccessGate
                  feature="AI_MOCK_INTERVIEW"
                  title="AI Mock Interview"
                  state={access.state}
                  onChanged={access.reload}
                />
              </Reveal>
            )}
            {access.error && <ErrorBox message={access.error} />}

            <Reveal>
              <div className={`${CARD} p-5 sm:p-7`}>
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400">
                    <BrainCircuit className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Start a new interview</h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                      A live conversation with an AI interviewer who asks every question aloud, so turn your sound on. It
                      starts with your introduction, adapts to every answer, and gives you a scored report at the end.
                    </p>
                  </div>
                </div>

                {overview && access.state?.canUse && (
                  <div className="mt-5">
                    <AttemptsPanel overview={overview} onChanged={reload} />
                  </div>
                )}

                {overview?.activeSessionId && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900/60 dark:bg-blue-950/40">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {overview.activePaused
                        ? "Your interview is paused. The clock starts again when you resume."
                        : "You have an interview in progress."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        unlockSpeech();
                        setSessionId(overview.activeSessionId);
                      }}
                      disabled={!access.state?.canUse}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      <ArrowRight className="h-4 w-4" /> Resume interview
                    </button>
                  </div>
                )}

                <div className="mt-6">
                  <label htmlFor="tech-input" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Technologies you know
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-700 dark:bg-surface-elevated">
                    {technologies.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-300"
                      >
                        {t}
                        <button
                          type="button"
                          aria-label={`Remove ${t}`}
                          onClick={() => setTechnologies((prev) => prev.filter((x) => x !== t))}
                          className="rounded p-0.5 hover:bg-blue-100 dark:hover:bg-blue-900/60"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <input
                      id="tech-input"
                      value={techInput}
                      onChange={(e) => setTechInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addTechnologies(techInput);
                        } else if (e.key === "Backspace" && !techInput && technologies.length) {
                          setTechnologies((prev) => prev.slice(0, -1));
                        }
                      }}
                      onBlur={() => addTechnologies(techInput)}
                      disabled={technologies.length >= MAX_TECHNOLOGIES}
                      placeholder={technologies.length ? "Add another…" : "e.g. Java, React Native, SAP ABAP"}
                      className="min-w-[10rem] flex-1 bg-transparent px-1.5 py-1 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Type any technology and press Enter or comma. Up to {MAX_TECHNOLOGIES}.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TECH_SUGGESTIONS.filter((t) => !technologies.some((x) => x.toLowerCase() === t.toLowerCase())).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => addTechnologies(t)}
                        className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700 dark:text-slate-300"
                      >
                        + {t}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">Experience level</p>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Experience level">
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <button
                      key={lvl.value}
                      type="button"
                      role="radio"
                      aria-checked={experience === lvl.value}
                      onClick={() => setExperience(lvl.value)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        experience === lvl.value
                          ? "border-[#2563EB] bg-blue-50 dark:border-blue-500 dark:bg-blue-950/40"
                          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-surface-elevated"
                      }`}
                    >
                      <span className="block text-sm font-bold text-slate-900 dark:text-white">{lvl.value}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{lvl.hint}</span>
                    </button>
                  ))}
                </div>

                <p className="mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">Interview type</p>
                <div className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setType(t.value)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        type === t.value
                          ? "border-[#2563EB] bg-blue-50 dark:border-blue-500 dark:bg-blue-950/40"
                          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-surface-elevated"
                      }`}
                    >
                      <span className="block text-sm font-bold text-slate-900 dark:text-white">{t.label}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{t.hint}</span>
                    </button>
                  ))}
                </div>

                <p className="mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">Interview length</p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Interview length">
                  {(overview?.durations ?? [15, 20, 25, 30]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={duration === d}
                      onClick={() => setDuration(d)}
                      className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                        duration === d
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB] dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200"
                      }`}
                    >
                      {d} minutes
                    </button>
                  ))}
                </div>

                <div className="mt-5">
                  {access.state?.canUse && <ResumeUpload resume={resume} onChange={setResume} disabled={busy} />}
                </div>

                {error && <ErrorBox message={error} />}

                {voicePercent !== null && (
                  <div className="mt-5 max-w-md" role="status">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {voicePercent >= 99 ? "Getting your interviewer's voice ready…" : `Downloading your interviewer's voice: ${voicePercent}%. You can start now.`}
                    </p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div className="h-full rounded-full bg-[#2563EB] transition-[width] duration-500" style={{ width: `${voicePercent}%` }} />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleStart}
                  disabled={busy || !access.state?.canUse || noAttempts || Boolean(overview?.activeSessionId)}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  {busy ? "Preparing your interviewer…" : history?.length ? "Take a new interview" : "Start interview"}
                </button>
              </div>
            </Reveal>

            <Reveal>
              <div className={`${CARD} p-5 sm:p-7`}>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <History className="h-4 w-4 text-slate-400" /> Your previous interviews
                </h3>
                {history === null ? (
                  <p className="mt-3 text-sm text-slate-500">Loading…</p>
                ) : history.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    You haven&apos;t taken an interview yet. Your reports will appear here.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                    {history.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {s.technology} · {s.type.charAt(0) + s.type.slice(1).toLowerCase()}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {s.attemptNumber ? `Attempt ${s.attemptNumber} · ` : ""}
                            {s.experience} · {new Date(s.startedAt).toLocaleDateString()}
                            {s.durationMinutes ? ` · ${s.durationMinutes} min` : ""}
                          </p>
                        </div>
                        {s.report ? (
                          <Link
                            href={`/dashboard/ai-interview/report?id=${s.id}`}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-surface-hover"
                          >
                            Score {s.report.overallScore} · View report
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                            <Clock className="h-3.5 w-3.5" />
                            {s.status !== "IN_PROGRESS" ? "Ended early" : s.pausedAt ? "Paused" : "Not finished"}
                            {s.status === "IN_PROGRESS" && s.deadlineAt && access.state?.canUse && (
                              <button
                                type="button"
                                onClick={() => {
                                  unlockSpeech();
                                  setSessionId(s.id);
                                }}
                                className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                              >
                                Open
                              </button>
                            )}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Reveal>
          </>
        )}

        {sessionId && (
          <InterviewChat
            sessionId={sessionId}
            resumeText={resume?.text}
            onFinished={(id) => router.push(`/dashboard/ai-interview/report?id=${id}`)}
            onLeave={() => {
              setSessionId(null);
              void reload();
            }}
          />
        )}
      </div>
    </>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
