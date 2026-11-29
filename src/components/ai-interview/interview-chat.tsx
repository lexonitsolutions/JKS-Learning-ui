"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrainCircuit, Clock, FileText, Loader2, RefreshCcw, Send } from "lucide-react";
import { VoiceAnswerButton } from "./voice-answer-button";
import {
  fetchInterviewState,
  finishInterview,
  retryNextQuestion,
  sendInterviewAnswer,
  type InterviewState,
} from "@/lib/data/interview-api";

interface Props {
  sessionId: string;
  resumeText?: string;
  onFinished: (sessionId: string) => void;
  onLeave: () => void;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
const draftKey = (id: string) => `jks_interview_draft_${id}`;
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function InterviewerBubble({ leadIn, question, number }: { leadIn: string | null; question: string; number: number }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
        <BrainCircuit className="h-4 w-4" />
      </div>
      <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-surface-elevated sm:max-w-[80%]">
        <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#2563EB] dark:text-blue-400">
          AI interviewer · Question {number}
        </p>
        {leadIn && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{leadIn}</p>}
        <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">{question}</p>
      </div>
    </div>
  );
}

function StudentBubble({ answer }: { answer: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#2563EB] px-4 py-3 text-white sm:max-w-[80%]">
        <p className="text-[10.5px] font-bold uppercase tracking-wide text-blue-100">You</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{answer}</p>
      </div>
    </div>
  );
}

/** The interview as a conversation: one question at a time, history kept above. */
export function InterviewChat({ sessionId, resumeText, onFinished, onLeave }: Props) {
  const [state, setState] = useState<InterviewState | null>(null);
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** Difference between the server clock and this device's. */
  const [skew, setSkew] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const s = await fetchInterviewState(sessionId);
    setSkew(new Date(s.serverNow).getTime() - Date.now());
    setState(s);
    return s;
  }, [sessionId]);

  useEffect(() => {
    load().catch((e) => setError(errMsg(e)));
    try {
      setAnswer(localStorage.getItem(draftKey(sessionId)) ?? "");
    } catch {
      /* storage blocked */
    }
  }, [load, sessionId]);

  // The draft survives a refresh or a dropped connection.
  useEffect(() => {
    try {
      if (answer) localStorage.setItem(draftKey(sessionId), answer);
      else localStorage.removeItem(draftKey(sessionId));
    } catch {
      /* storage blocked */
    }
  }, [answer, sessionId]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const turnCount = state?.turns.length ?? 0;
  const pendingQuestion = state?.pending?.question;
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
    if (pendingQuestion) field.current?.focus({ preventScroll: true });
  }, [turnCount, pendingQuestion, sending]);

  const finish = async () => {
    setFinishing(true);
    setError(null);
    try {
      await finishInterview(sessionId);
      setAnswer("");
      onFinished(sessionId);
    } catch (e) {
      setError(errMsg(e));
      setFinishing(false);
    }
  };

  const submit = async () => {
    const text = answer.trim();
    if (!text || sending || !state?.pending) return;
    setSending(text);
    setError(null);
    try {
      const res = await sendInterviewAnswer(sessionId, text, resumeText);
      setAnswer("");
      await load();
      if (res.accepted === false) setError("Time was up before this answer arrived, so it was not included.");
      if (res.done) await finish();
    } catch (e) {
      setError(errMsg(e));
      // The answer may already be saved even though the next question failed.
      const fresh = await load().catch(() => null);
      if (fresh && fresh.turns.length > turnCount) setAnswer("");
    } finally {
      setSending(null);
    }
  };

  const retry = async () => {
    setRetrying(true);
    setError(null);
    try {
      const res = await retryNextQuestion(sessionId, resumeText);
      await load();
      if (res.done) await finish();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setRetrying(false);
    }
  };

  if (!state) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-sm text-slate-500">
        {error ? (
          <>
            <p role="alert" className="font-semibold text-rose-600">{error}</p>
            <button type="button" onClick={onLeave} className="text-xs font-semibold underline">Back</button>
          </>
        ) : (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" /> Joining your interview…
          </>
        )}
      </div>
    );
  }

  const total = (state.durationMinutes ?? 0) * 60;
  const remaining = state.deadlineAt ? Math.max(0, (new Date(state.deadlineAt).getTime() - (now + skew)) / 1000) : null;
  const elapsedPercent = total && remaining !== null ? Math.min(100, ((total - remaining) / total) * 100) : 0;
  const timeUp = remaining === 0;
  const questionNumber = state.turns.length + (state.pending ? 1 : 0);
  const isIntro = state.turns.length === 0;
  const needsRetry = !state.pending && !sending && !finishing && state.status === "IN_PROGRESS";

  return (
    <div className="mx-auto flex h-[calc(100dvh-9rem)] min-h-[30rem] w-full max-w-4xl flex-col overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
      <header className="border-b border-slate-100 p-3.5 dark:border-slate-800 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {state.technology} · {state.type.charAt(0) + state.type.slice(1).toLowerCase()} interview
            </p>
            <p className="flex items-center gap-2 text-[11px] text-slate-500">
              {state.attemptNumber ? `Attempt ${state.attemptNumber} · ` : ""}Question {Math.max(1, questionNumber)} · {state.turns.length} answered
              {resumeText && (
                <span className="inline-flex items-center gap-1 text-[#2563EB]"><FileText className="h-3 w-3" /> Resume in use</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {remaining !== null && (
              <span
                role="timer"
                aria-label="Time remaining"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-black tabular-nums ${
                  remaining <= 120 ? "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300" : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                }`}
              >
                <Clock className="h-3.5 w-3.5" /> {clock(remaining)}
              </span>
            )}
            <button
              type="button"
              onClick={finish}
              disabled={isIntro || finishing || !!sending}
              title={isIntro ? "Answer the introduction first" : "Finish now and get your report"}
              className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-surface-hover"
            >
              End interview
            </button>
          </div>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-label="Interview progress" aria-valuenow={Math.round(elapsedPercent)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-[#2563EB] transition-[width] duration-1000" style={{ width: `${elapsedPercent}%` }} />
        </div>
      </header>

      <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto p-3.5 sm:p-5" aria-live="polite">
        {state.turns.map((t, i) => (
          <div key={i} className="space-y-4">
            <InterviewerBubble leadIn={t.leadIn} question={t.question} number={i + 1} />
            <StudentBubble answer={t.answer} />
          </div>
        ))}
        {state.pending && (
          <InterviewerBubble leadIn={state.pending.leadIn} question={state.pending.question} number={questionNumber} />
        )}
        {sending && state.pending && <StudentBubble answer={sending} />}
        {(sending || retrying) && (
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" /> The interviewer is considering your answer…
          </p>
        )}
        {finishing && (
          <p className="flex items-center justify-center gap-2 py-4 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" /> Scoring your interview and writing your report…
          </p>
        )}
      </div>

      <footer className="border-t border-slate-100 p-3 dark:border-slate-800 sm:px-5">
        {error && <p role="alert" className="mb-2 text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        {timeUp && state.pending && (
          <p className="mb-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
            Time is up. Finish this answer and submit it; no further questions will be asked.
          </p>
        )}
        {needsRetry ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              {timeUp ? "The interview time is over." : "Your answer is saved. The next question has not arrived yet."}
            </p>
            <div className="flex gap-2">
              {!timeUp && (
                <button type="button" onClick={retry} disabled={retrying} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                  <RefreshCcw className="h-3.5 w-3.5" /> Get next question
                </button>
              )}
              {!isIntro && (
                <button type="button" onClick={finish} className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  Get my report
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              ref={field}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") void submit();
              }}
              disabled={!!sending || finishing || !state.pending}
              maxLength={6000}
              rows={3}
              aria-label="Your answer"
              placeholder={isIntro ? "Introduce yourself to begin… (this question cannot be skipped)" : "Type your answer… (Ctrl+Enter to send)"}
              className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-surface-elevated dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <VoiceAnswerButton
                disabled={!!sending || finishing || !state.pending}
                onTranscript={(text) => setAnswer((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text).slice(0, 6000))}
              />
              <button
                type="button"
                onClick={submit}
                disabled={!!sending || finishing || !answer.trim() || !state.pending}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send answer
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
