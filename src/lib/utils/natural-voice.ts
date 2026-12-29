/** Plays the interviewer's natural voice while it is still arriving from the server. */
import { apiFetch } from "@/lib/api/base-url";

/** Sound collected before starting, so a short network pause is not heard. */
const HEAD_START_SECONDS = 0.5;
/** If nothing has arrived by then, the browser's own voice is used instead. */
const START_TIMEOUT_MS = 10_000;

let context: AudioContext | null = null;

export const naturalVoiceSupported = () => typeof window !== "undefined" && "AudioContext" in window;

function audioContext(): AudioContext {
  if (!context || context.state === "closed") context = new AudioContext();
  return context;
}

/** iPhones mute web sound on the silent switch unless the page says it is playing speech. */
function setAudioSession(type: "playback" | "auto") {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  try {
    if (session) session.type = type;
  } catch {
    /* not supported */
  }
}

/** Call inside a tap; phones only allow sound that a tap has unlocked. */
export function unlockNaturalVoice() {
  if (naturalVoiceSupported()) void audioContext().resume().catch(() => {});
}

export class SoundBlockedError extends Error {}

export interface NaturalClip {
  rate: number;
  parts: Float32Array<ArrayBuffer>[];
}

export interface PlayOptions {
  signal: AbortSignal;
  onStart: () => void;
}

/** A browser may keep `resume()` waiting for ever when it wants a tap first. */
export async function openSound(): Promise<AudioContext> {
  const ctx = audioContext();
  if (ctx.state !== "running") {
    await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
  }
  if ((ctx.state as AudioContextState) !== "running") throw new SoundBlockedError("Sound needs a tap first.");
  return ctx;
}

/** Queues parts back to back. */
export function queue(ctx: AudioContext, rate: number, signal: AbortSignal) {
  const playing = new Set<AudioBufferSourceNode>();
  let next = 0;
  let idle: (() => void) | null = null;
  const stop = () => {
    playing.forEach((s) => {
      s.onended = null;
      s.stop();
    });
    playing.clear();
    setAudioSession("auto");
    idle?.();
  };
  signal.addEventListener("abort", stop, { once: true });
  setAudioSession("playback");
  return {
    add(samples: Float32Array<ArrayBuffer>) {
      if (signal.aborted) return;
      const buffer = ctx.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      // Behind schedule means the network paused; leave a small gap and carry on.
      if (next < ctx.currentTime + 0.02) next = ctx.currentTime + 0.08;
      source.start(next);
      next += buffer.duration;
      playing.add(source);
      source.onended = () => {
        playing.delete(source);
        if (!playing.size) idle?.();
      };
    },
    /** Resolves when everything queued has been heard, or the voice was stopped. */
    async finished() {
      if (playing.size && !signal.aborted) await new Promise<void>((resolve) => (idle = resolve));
      signal.removeEventListener("abort", stop);
      if (!signal.aborted) setAudioSession("auto");
    },
  };
}

/** Plays a clip that was already heard, without asking the server again. */
export async function replayClip(clip: NaturalClip, { signal, onStart }: PlayOptions) {
  const ctx = await openSound();
  if (signal.aborted) return;
  const line = queue(ctx, clip.rate, signal);
  onStart();
  clip.parts.forEach(line.add);
  await line.finished();
}

/**
 * Reads the pending question of an interview. Returns the clip for replays, or
 * null when it was stopped or broke off part-way. Throws when nothing could be
 * played, so the caller can use another voice.
 */
export async function playQuestionAudio(sessionId: string, { signal, onStart }: PlayOptions): Promise<NaturalClip | null> {
  const ctx = await openSound();
  const request = new AbortController();
  const cancel = () => request.abort();
  if (signal.aborted) return null;
  signal.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, START_TIMEOUT_MS);

  try {
    const res = await apiFetch(`/ai-interviews/${sessionId}/question-audio`, { signal: request.signal, cache: "no-store" });
    if (!res.ok || !res.body) throw new Error(`No natural voice (${res.status}).`);
    const rate = Number(/rate=(\d+)/.exec(res.headers.get("content-type") ?? "")?.[1]) || 22050;
    const reader = res.body.getReader();
    const parts: Float32Array<ArrayBuffer>[] = [];
    let line: ReturnType<typeof queue> | null = null;
    let waiting: Uint8Array[] = [];
    let waitingBytes = 0;
    let complete = true;

    const release = () => {
      const bytes = new Uint8Array(waitingBytes);
      let at = 0;
      for (const w of waiting) {
        bytes.set(w, at);
        at += w.length;
      }
      const count = bytes.length >> 1;
      const view = new DataView(bytes.buffer);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
      // A network packet can end in the middle of a sample.
      waiting = bytes.length % 2 ? [bytes.slice(-1)] : [];
      waitingBytes = waiting.length;
      if (!count) return;
      if (!line) {
        clearTimeout(timer);
        line = queue(ctx, rate, signal);
        onStart();
      }
      parts.push(samples);
      line.add(samples);
    };

    for (;;) {
      let step: ReadableStreamReadResult<Uint8Array>;
      try {
        step = await reader.read();
      } catch (err) {
        // Broke off in the middle: let the student hear what did arrive.
        if (!line || signal.aborted) throw err;
        complete = false;
        break;
      }
      if (step.done) break;
      waiting.push(step.value);
      waitingBytes += step.value.length;
      if (waitingBytes >= rate * 2 * (line ? 0.25 : HEAD_START_SECONDS)) release();
    }
    release();
    if (!parts.length) throw new Error("The natural voice sent no sound.");
    await (line as ReturnType<typeof queue> | null)?.finished();
    return complete && !signal.aborted ? { rate, parts } : null;
  } catch (err) {
    if (signal.aborted) return null;
    throw err;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}
