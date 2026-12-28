"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, Mic, Square } from "lucide-react";
import { ApiError } from "@/lib/api/base-url";
import { transcribeInterviewAudio } from "@/lib/data/ai-api";
import {
  canTranscribeInBrowser,
  isSpeechModelSaved,
  shouldAskBeforeDownload,
  SPEECH_MODEL_MB,
  SpeechCancelledError,
  stopBrowserSpeech,
  transcribeInBrowser,
} from "@/lib/utils/browser-speech";

/** "asking" and "preparing" only happen when the server's daily limit is used up. */
type RecState = "idle" | "recording" | "transcribing" | "asking" | "preparing" | "listening";

/** After the server says its limit is reached, do not upload every recording just to hear it again. */
const LIMIT_REST_MS = 10 * 60 * 1000;
let serverRestsUntil = 0;

const MAX_SECONDS = 120;
const MIN_BYTES = 1500; // anything smaller is effectively silence / an aborted recording

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
}

interface Props {
  /** Receives the recognised text; the caller puts it in the editable answer field. */
  onTranscript: (text: string) => void;
  /** Called just before the microphone opens, so the question stops being read aloud. */
  onRecordStart?: () => void;
  /** Ends a recording in progress; its text still arrives through onTranscript. */
  stopNow?: boolean;
  /** True while a recording is being made or turned into text. */
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
}

/**
 * Records the microphone and sends the audio to the server for real
 * speech-to-text. The text is only inserted into the answer box - the student
 * reviews/edits it and submits manually. When the server cannot do it, the
 * browser turns the speech into text itself (see browser-speech.ts).
 */
export function VoiceAnswerButton({ onTranscript, onRecordStart, stopNow, onBusyChange, disabled }: Props) {
  const [state, setState] = useState<RecState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [percent, setPercent] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const busyRef = useRef(false); // blocks double-clicks / duplicate uploads
  const waitingRef = useRef<Blob | null>(null); // kept while we ask about the download
  const aliveRef = useRef(true); // a late result must not land in the next question

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        rec.onstop = null;
        rec.stop();
      }
      cleanup();
    };
  }, [cleanup]);

  const busy = state === "recording" || state === "transcribing" || state === "listening";
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  useEffect(() => {
    if (stopNow && recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, [stopNow]);

  const supported = typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

  async function start() {
    if (busyRef.current || disabled) return;
    setMessage(null);

    if (!supported) {
      setMessage("Voice recording is not supported in this browser. Please type your answer.");
      return;
    }

    onRecordStart?.();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setMessage(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Microphone access was blocked. Allow the microphone in your browser's site settings, or type your answer."
          : name === "NotFoundError"
            ? "No microphone was found on this device. Please type your answer."
            : "Could not start the microphone. Please type your answer.",
      );
      return;
    }

    streamRef.current = stream;
    chunksRef.current = [];
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onerror = () => {
      cleanup();
      setState("idle");
      setMessage("Recording failed. Please try again or type your answer.");
    };
    recorder.onstop = () => void finish(recorder.mimeType || mimeType || "audio/webm");

    recorder.start();
    setSeconds(0);
    setState("recording");
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_SECONDS) stop();
        return s + 1;
      });
    }, 1000);
  }

  function stop() {
    const rec = recorderRef.current;
    if (rec && rec.state === "recording") rec.stop();
  }

  async function finish(mime: string) {
    cleanup();
    const blob = new Blob(chunksRef.current, { type: mime });
    chunksRef.current = [];

    if (blob.size < MIN_BYTES) {
      setState("idle");
      setMessage("No speech was recorded. Check your microphone and try again, or type your answer.");
      return;
    }

    busyRef.current = true;
    setState("transcribing");
    const saved = isSpeechModelSaved() && canTranscribeInBrowser();
    if (saved && Date.now() < serverRestsUntil) return transcribeHere(blob);
    try {
      show(await transcribeInterviewAudio(blob));
    } catch (err) {
      if (!aliveRef.current) return;
      const status = err instanceof ApiError ? err.status : null;
      const limitReached = status === 503 || status === 429;
      if (limitReached) serverRestsUntil = Date.now() + LIMIT_REST_MS;
      const serverTrouble = limitReached || status === null || status >= 500;
      // A short outage is no reason to download the model, only to use one already here.
      if (saved && serverTrouble) return transcribeHere(blob);
      if (limitReached && canTranscribeInBrowser()) {
        if (!shouldAskBeforeDownload()) return transcribeHere(blob);
        waitingRef.current = blob;
        setState("asking");
        return;
      }
      end(err instanceof Error ? err.message : "Transcription failed. Please type your answer.");
    }
  }

  /** Whisper in this browser: free and without a limit, but slower than the server. */
  async function transcribeHere(blob: Blob) {
    waitingRef.current = null;
    setPercent(0);
    setState("preparing");
    try {
      const text = await transcribeInBrowser(
        blob,
        (p) => aliveRef.current && setPercent(p),
        (p) => {
          if (!aliveRef.current) return;
          setPercent(p);
          setState("listening");
        },
      );
      show(text);
    } catch (err) {
      if (err instanceof SpeechCancelledError) end(null);
      else end("Your browser could not turn the recording into text. Please type your answer.");
    }
  }

  function show(text: string) {
    if (!aliveRef.current) return;
    if (!text.trim()) return end("We could not hear any words in that recording. Please try again or type your answer.");
    onTranscript(text.trim());
    end("Transcribed. Review and edit the text below before submitting.");
  }

  function end(note: string | null) {
    if (!aliveRef.current) return;
    busyRef.current = false;
    waitingRef.current = null;
    setState("idle");
    setMessage(note);
  }

  function typeInstead() {
    if (state === "asking") end(null);
    else stopBrowserSpeech();
  }

  const working = state === "transcribing" || state === "listening" || state === "preparing";

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        {state === "asking" ? null : state === "recording" ? (
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
          >
            <Square className="h-3.5 w-3.5 fill-current" /> Stop recording
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={disabled || working}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200 dark:hover:bg-surface-hover"
          >
            {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mic className="h-3.5 w-3.5" />}
            {state === "preparing" ? "Preparing voice…" : working ? `Transcribing…${state === "listening" && percent ? ` ${percent}%` : ""}` : "Answer by voice"}
          </button>
        )}

        {state === "recording" && (
          <span role="status" className="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
            Recording {mm}:{ss}
          </span>
        )}
        {(state === "preparing" || state === "listening") && (
          <button type="button" onClick={typeInstead} className="cursor-pointer py-2 text-xs font-semibold text-[#2563EB] hover:underline dark:text-blue-400">
            Type instead
          </button>
        )}
      </div>

      {state === "asking" && (
        <div role="group" aria-label="Voice answers download" className="max-w-md rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-500/30 dark:bg-blue-500/10">
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            To turn your speech into text, this device needs a one-time download of about {SPEECH_MODEL_MB} MB. Wi-Fi is best. Your recording is kept.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => waitingRef.current && void transcribeHere(waitingRef.current)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </button>
            <button
              type="button"
              onClick={typeInstead}
              className="min-h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200 dark:hover:bg-surface-hover"
            >
              Type my answer
            </button>
          </div>
        </div>
      )}

      {state === "preparing" && percent > 0 && (
        <div className="max-w-xs">
          <div
            role="progressbar"
            aria-label="Preparing voice answers"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <div className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-cyan-400 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{percent}% ready. This happens once; your recording is kept.</p>
        </div>
      )}

      {message && state === "idle" && (
        <p role="status" className="text-[11px] text-slate-500 dark:text-slate-400">
          {message}
        </p>
      )}
    </div>
  );
}
