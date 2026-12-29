"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BrainCircuit, Clock, Download, FileText, Loader2, RefreshCcw, Send, Square, Volume2, VolumeX } from "lucide-react";
import { useQuestionVoice, type VoiceDownload, type VoiceStatus } from "./use-question-voice";
import { LeaveInterviewDialog } from "./leave-interview-dialog";
import { useLeaveGuard } from "./use-leave-guard";
import { VoiceAnswerButton } from "./voice-answer-button";
import { DEVICE_VOICE_MB } from "@/lib/utils/device-voice";
import { unlockSpeech } from "@/lib/utils/question-speech";
import {
  cancelInterview,
  fetchInterviewState,
  finishInterview,
  pauseInterview,
  resumeInterview,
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
/** How long a spoken answer may take to become text after the time is up. */
const VOICE_WAIT_SECONDS = 90;
const draftKey = (id: string) => `jks_interview_draft_${id}`;
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Moving sound bars while the interviewer is talking. */
function SpeakingBars() {
  return (
    <span aria-hidden className="flex h-4 items-center gap-[3px]">
      {[0, 160, 320, 90].map((delay) => (
        <span
          key={delay}
          className="h-full w-[3px] origin-center animate-voice-bar rounded-full bg-current motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

interface BubbleVoice {
  status: VoiceStatus;
  download: VoiceDownload;
  getBackupVoice: () => void;
  play: () => void;
  stop: () => void;
}

function InterviewerBubble({
  leadIn,
  question,
  number,
  voice,
}: {
  leadIn: string | null;
  question: string;
  number: number;
  /** Only the current question can be played. */
  voice?: BubbleVoice;
}) {
  const speaking = voice?.status === "speaking";
  const loading = voice?.status === "loading";
  return (
    <div className="flex items-start gap-2.5">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white transition-shadow duration-300 ${
          speaking ? "shadow-[0_0_0_4px_rgba(37,99,235,0.2),0_0_18px_rgba(37,99,235,0.55)]" : ""
        }`}
      >
        {speaking ? <SpeakingBars /> : <BrainCircuit className="h-4 w-4" />}
      </div>
      <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-surface-elevated sm:max-w-[80%]">
        <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#2563EB] dark:text-blue-400">
          JKS AI Assistant · Question {number}
        </p>
        {leadIn && (
          // The first one is the interviewer introducing itself, so it reads as speech, not as an aside.
          <p className={number === 1 ? "mt-1 mb-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300" : "mt-1 text-sm text-slate-500 dark:text-slate-400"}>
            {leadIn}
          </p>
        )}
        <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">{question}</p>
        {voice && (
          <button
            type="button"
            onClick={speaking || loading ? voice.stop : voice.play}
            className={`mt-2.5 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              voice.status === "blocked"
                ? "bg-[#2563EB] text-white hover:bg-blue-700"
                : "bg-blue-100/70 text-[#1D4ED8] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
            }`}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : speaking ? <Square className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
            {loading ? "Starting the voice…" : speaking ? "Stop voice" : voice.status === "blocked" ? "Tap to hear the question" : "Listen again"}
          </button>
        )}
        {voice?.download === "offer" && (
          <button
            type="button"
            onClick={voice.getBackupVoice}
            className="mt-2 flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-left text-xs text-slate-600 transition-colors hover:border-blue-400 dark:border-blue-900 dark:bg-surface dark:text-slate-300 dark:hover:border-blue-700"
          >
            <Download className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-blue-400" />
            <span>
              <b className="block font-semibold text-slate-900 dark:text-slate-100">Get a more natural voice</b>
              Downloads about {DEVICE_VOICE_MB} MB, once. <span className="whitespace-nowrap">Wi-Fi</span> is best.
            </span>
          </button>
        )}
        {typeof voice?.download === "number" && (
          <div className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            <p>{voice.download >= 99 ? "Getting the natural voice ready…" : `Getting a more natural voice: ${voice.download}%. Please carry on.`}</p>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div className="h-full rounded-full bg-[#2563EB] transition-[width] duration-500" style={{ width: `${voice.download}%` }} />
            </div>
          </div>
        )}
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
  /** The time ran out, so the interview is being closed for the student. */
  const [ended, setEnded] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  /** Difference between the server clock and this device's. */
  const [skew, setSkew] = useState(0);
  /** Set while asking whether to pause or end; `href` is where the student was going. */
  const [leaving, setLeaving] = useState<{ href: string | null } | null>(null);
  const [leaveBusy, setLeaveBusy] = useState<"pause" | "end" | null>(null);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const s = await fetchInterviewState(sessionId);
    setSkew(new Date(s.serverNow).getTime() - Date.now());
    setState(s);
    return s;
  }, [sessionId]);

  useEffect(() => {
    // Opening a paused interview starts its clock again.
    fetchInterviewState(sessionId)
      .then((s) => (s.pausedAt ? resumeInterview(sessionId) : undefined))
      .then(load)
      .catch((e) => setError(errMsg(e)));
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

  const pendingLeadIn = state?.pending?.leadIn;
  const voice = useQuestionVoice(
    sessionId,
    pendingQuestion ? `${sessionId}:${turnCount}` : null,
    pendingQuestion ? [pendingLeadIn, pendingQuestion].filter(Boolean).join("\n") : "",
  );

  const finish = async () => {
    voice.stop();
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
    voice.stop();
    unlockSpeech();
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
    unlockSpeech();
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

  /** Time is up: hand in what the student has so far, then make the report. */
  const endNow = async () => {
    setEnded(true);
    voice.stop();
    setError(null);
    const text = answer.trim();
    let answered = turnCount;
    if (text && state?.pending) {
      setSending(text);
      try {
        await sendInterviewAnswer(sessionId, text, resumeText);
        setAnswer("");
        answered = (await load()).turns.length;
      } catch (e) {
        const fresh = await load().catch(() => null);
        answered = fresh?.turns.length ?? turnCount;
        // Not saved, and more than one answer in: keep the text so "Get my report" can send it again.
        if (!fresh || (fresh.pending && answered > 0)) {
          setError(errMsg(e));
          return;
        }
      } finally {
        setSending(null);
      }
    }
    // Without a single answer there is nothing to score.
    if (answered > 0) await finish();
  };

  const secondsLeft = state?.deadlineAt ? (new Date(state.deadlineAt).getTime() - (now + skew)) / 1000 : null;
  const timeUp = secondsLeft !== null && secondsLeft <= 0;
  const waitingForVoice = timeUp && voiceBusy && secondsLeft > -VOICE_WAIT_SECONDS;
  const shouldEnd = timeUp && !ended && !waitingForVoice && !sending && !finishing && !retrying && state?.status === "IN_PROGRESS";
  const onTimeUp = useEffectEvent(() => void endNow());
  useEffect(() => {
    if (!shouldEnd) return;
    const timer = setTimeout(() => onTimeUp(), 0);
    return () => clearTimeout(timer);
  }, [shouldEnd]);

  const canLeave = state?.status === "IN_PROGRESS" && !timeUp && !ended && !finishing;
  const askToLeave = (href: string | null) => {
    voice.stop();
    setLeaveError(null);
    setLeaving({ href });
  };
  const allowLeaving = useLeaveGuard(canLeave, askToLeave);

  const leave = async (how: "pause" | "end") => {
    if (how === "end" && turnCount > 0) {
      setLeaving(null);
      await finish();
      return;
    }
    setLeaveBusy(how);
    setLeaveError(null);
    try {
      await (how === "pause" ? pauseInterview(sessionId) : cancelInterview(sessionId));
      if (how === "end") setAnswer("");
      const href = leaving?.href;
      allowLeaving(!href);
      onLeave();
      if (href) router.push(href);
    } catch (e) {
      setLeaveError(errMsg(e));
      setLeaveBusy(null);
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
  const remaining = secondsLeft === null ? null : Math.max(0, secondsLeft);
  const elapsedPercent = total && remaining !== null ? Math.min(100, ((total - remaining) / total) * 100) : 0;
  const questionNumber = state.turns.length + (state.pending ? 1 : 0);
  const isIntro = state.turns.length === 0;
  const needsRetry = !state.pending && !sending && !finishing && state.status === "IN_PROGRESS";

  return (
    <div className="mx-auto flex h-[calc(100dvh-9rem)] min-h-[30rem] w-full max-w-4xl flex-col overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
      <header className="border-b border-slate-100 p-3.5 dark:border-slate-800 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => askToLeave(null)}
            disabled={!canLeave}
            aria-label="Leave the interview"
            title="Leave the interview"
            className="-ml-1.5 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-surface-hover dark:hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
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
            {voice.supported && (
              <button
                type="button"
                onClick={voice.toggle}
                aria-pressed={voice.on}
                aria-label="Read questions aloud"
                title={voice.on ? "Turn the interviewer's voice off" : "Turn the interviewer's voice on"}
                className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                  voice.on
                    ? "border-blue-200 bg-blue-50 text-[#2563EB] dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                    : "border-slate-200 text-slate-400 hover:text-slate-600 dark:border-slate-700 dark:hover:text-slate-200"
                }`}
              >
                {voice.on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => askToLeave(null)}
              disabled={!canLeave}
              title="Pause or end this interview"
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
          <InterviewerBubble
            leadIn={state.pending.leadIn}
            question={state.pending.question}
            number={questionNumber}
            voice={voice.supported && !sending && !finishing ? voice : undefined}
          />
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
        {!timeUp && remaining !== null && remaining <= 60 && state.pending && (
          <p role="status" className="mb-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
            Less than a minute left. When the time is up, your answer is sent and the interview ends by itself.
          </p>
        )}
        {timeUp ? (
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {waitingForVoice
                ? "Time is up. Finishing your spoken answer…"
                : ended && !sending && !finishing && isIntro
                  ? "Time is up. No question was answered, so there is no report and your attempt is given back."
                  : ended && !sending && !finishing
                    ? "Time is up. Your answers are saved."
                    : "Time is up. Ending your interview…"}
            </p>
            {ended && !sending && !finishing && (
              <button
                type="button"
                onClick={isIntro ? onLeave : endNow}
                className="min-h-10 cursor-pointer rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                {isIntro ? "Back" : "Get my report"}
              </button>
            )}
          </div>
        ) : null}
        {needsRetry && !timeUp ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Your answer is saved. The next question has not arrived yet.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={retry} disabled={retrying} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                <RefreshCcw className="h-3.5 w-3.5" /> Get next question
              </button>
              {!isIntro && (
                <button type="button" onClick={finish} className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  Get my report
                </button>
              )}
            </div>
          </div>
        ) : (
          // Hidden, not removed, at the end: a recording in progress still has to become text.
          <div className={timeUp ? "hidden" : "space-y-2"}>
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
                key={turnCount}
                stopNow={timeUp}
                onBusyChange={setVoiceBusy}
                disabled={!!sending || finishing || !state.pending}
                onRecordStart={voice.stop}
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

      {leaving && canLeave && (
        <LeaveInterviewDialog
          answered={turnCount}
          timeLeft={remaining === null ? null : clock(remaining)}
          hasDraft={!!answer.trim() || voiceBusy}
          usesAttempt={!!state.attemptNumber}
          busy={leaveBusy}
          waiting={!!sending || retrying}
          error={leaveError}
          onPause={() => void leave("pause")}
          onEnd={() => void leave("end")}
          onStay={() => setLeaving(null)}
        />
      )}
    </div>
  );
}
