/**
 * The interviewer's backup voice ("Marlowe"), made on the student's own device
 * for when the server's free daily voice is used up. Free and without a limit:
 * the browser fetches the open-source Phonon model once and keeps it.
 */
import { store } from "./browser-speech";
import { openSound, queue, type NaturalClip, type PlayOptions } from "./natural-voice";
import { toSpokenText } from "./question-speech";

/** What the first use downloads, in MB, for the messages students see. */
export const DEVICE_VOICE_MB = 70;

const FRAME_URL = "/voice/phonon-frame.html";
/** Where phonon-tts keeps its files, and the largest of them. */
const CACHE_NAME = "phonon-tts-v1";
const MODEL_FILE = "/a924866d9e6e2ad91fc3c797d3ef28587f021026/model.q8.gguf";
const MODEL_BYTES = 64_500_000;
/** Set while the model works. Still there afterwards means the page crashed. */
const BUSY_KEY = "jks-device-voice-busy";
const CRASH_REST_MS = 24 * 60 * 60 * 1000;
/** A saved voice opens in about two seconds. Beyond this, another voice reads the question. */
const OPEN_TIMEOUT_MS = 6_000;
const START_TIMEOUT_MS = 10_000;
/** Phonon is quieter than the server's voice; this makes both equally loud. */
const VOLUME = 2;
/** Usual speaking speed, to guess how long a text will be. */
const CHARACTERS_PER_SECOND = 14;

type FrameReply =
  | { type: "progress"; loaded: number }
  | { type: "ready"; rate: number }
  | { type: "sound"; id: number; samples: Float32Array<ArrayBuffer> }
  | { type: "end"; id: number }
  | { type: "error"; id?: number; message: string };

let frame: HTMLIFrameElement | null = null;
let loading: Promise<number> | null = null;
let ready = false;
let unused = false;
let lastId = 0;
let percent = 0;
let tellProgress: ((percent: number) => void) | null = null;

if (typeof window !== "undefined") {
  // Leaving the page is not a crash.
  window.addEventListener("pagehide", () => {
    if (frame) store.set(BUSY_KEY, null);
  });
}

/** False on browsers that cannot do it, and for a day after it crashed the page. */
export function deviceVoiceSupported(): boolean {
  if (typeof Worker === "undefined" || typeof WebAssembly === "undefined" || !("AudioContext" in window)) return false;
  const busySince = Number(store.get(BUSY_KEY));
  if (frame || !busySince) return true;
  if (Date.now() - busySince < CRASH_REST_MS) return false;
  store.set(BUSY_KEY, null);
  return true;
}

/** Only students who asked their browser to save data are asked first. */
export const isSavingData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** True when it can speak without a download. The browser may have cleared it, so look. */
export async function isDeviceVoiceSaved(): Promise<boolean> {
  if (ready) return true;
  try {
    if (!(await caches.has(CACHE_NAME))) return false;
    const saved = await (await caches.open(CACHE_NAME)).keys();
    return saved.some((request) => request.url.endsWith(MODEL_FILE));
  } catch {
    return false;
  }
}

/** Still being fetched or started, so a later question can use it. */
export const isDeviceVoiceOpening = () => !!loading && !ready;

function listen(target: HTMLIFrameElement, onReply: (reply: FrameReply) => void) {
  const handle = ({ data, origin, source }: MessageEvent<FrameReply>) => {
    if (origin === location.origin && source === target.contentWindow) onReply(data);
  };
  window.addEventListener("message", handle);
  return () => window.removeEventListener("message", handle);
}

function close() {
  frame?.remove();
  frame = null;
  loading = null;
  ready = false;
  percent = 0;
  tellProgress = null;
  store.set(BUSY_KEY, null);
}

/** Opens the voice, downloading it the first time. Resolves with its sample rate. */
export function loadDeviceVoice(onProgress?: (percent: number) => void): Promise<number> {
  unused = false;
  if (onProgress) {
    tellProgress = onProgress;
    onProgress(percent);
  }
  loading ??= new Promise<number>((resolve, reject) => {
    const opened = document.createElement("iframe");
    opened.src = FRAME_URL;
    opened.hidden = true;
    opened.title = "Interview voice";
    const stop = listen(opened, (reply) => {
      if (reply.type === "progress") {
        percent = Math.min(99, Math.round((reply.loaded / MODEL_BYTES) * 100));
        // Everything has arrived; starting the model is the part that can run out of memory.
        if (percent === 99) store.set(BUSY_KEY, String(Date.now()));
        tellProgress?.(percent);
      } else if (reply.type === "ready") {
        stop();
        ready = true;
        store.set(BUSY_KEY, null);
        resolve(reply.rate);
        if (unused) close();
      } else if (reply.type === "error") {
        stop();
        close();
        reject(new Error(reply.message));
      }
    });
    frame = opened;
    document.body.append(opened);
  });
  return loading;
}

/** Frees the memory. A download in progress is finished first, so it is not lost. */
export function releaseDeviceVoice() {
  unused = true;
  if (ready) close();
}

/** Words the model misreads, written the way they are said. Only the voice gets these. */
const SAID_AS: [RegExp, string][] = [
  [/\bABAP\b/g, "Ah-bap"],
  [/\bBAPI(s?)\b/g, "bappy$1"],
  [/\bIDoc(s?)\b/gi, "eye-dock$1"],
  [/\bBADI(s?)\b/gi, "baddy$1"],
  [/\bS\/4\s?HANA\b/gi, "S four Hana"],
  [/\bGUI(s?)\b/g, "gooey$1"],
  [/\bnginx\b/gi, "engine X"],
  [/\bkubectl\b/gi, "cube control"],
  [/\bscikit\b/gi, "sigh-kit"],
  [/\bLINQ\b/g, "link"],
];

export const toDeviceSpeech = (text: string) =>
  SAID_AS.reduce((words, [written, said]) => words.replace(written, said), toSpokenText(text));

const within = <T>(work: Promise<T>, ms: number, message: string) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });

/**
 * Speaks a text. Returns the clip for replays, or null when it was stopped.
 * Throws when nothing was played, so the caller can use another voice.
 */
export async function playOnDevice(text: string, { signal, onStart }: PlayOptions): Promise<NaturalClip | null> {
  const ctx = await openSound();
  const rate = await within(loadDeviceVoice(), OPEN_TIMEOUT_MS, "The voice took too long to open.");
  if (signal.aborted || !frame) return null;
  const target = frame;
  const words = toDeviceSpeech(text);
  const guess = words.length / CHARACTERS_PER_SECOND;
  const id = ++lastId;
  const send = (message: object) => target.contentWindow?.postMessage(message, location.origin);

  const parts: Float32Array<ArrayBuffer>[] = [];
  let line: ReturnType<typeof queue> | null = null;
  let made = 0;
  let firstMade = 0;
  let firstAt = 0;

  /** A slow device starts later, so that it never has to pause in the middle. */
  const farEnough = () => {
    if (made < 0.4) return false;
    const speed = (made - firstMade) / ((performance.now() - firstAt) / 1000);
    return Math.max(0, guess - made) / speed < guess - 0.3;
  };
  const start = () => {
    line = queue(ctx, rate, signal);
    onStart();
    parts.forEach(line.add);
  };

  const complete = await new Promise<boolean>((resolve, reject) => {
    const finish = (act: () => void) => {
      clearTimeout(timer);
      stop();
      signal.removeEventListener("abort", cancel);
      act();
    };
    const cancel = () => {
      send({ type: "stop", id });
      finish(() => resolve(false));
    };
    const timer = setTimeout(() => {
      send({ type: "stop", id });
      finish(() => reject(new Error("This device is too slow for the voice.")));
    }, START_TIMEOUT_MS);
    const stop = listen(target, (reply) => {
      if (!("id" in reply) || reply.id !== id) return;
      if (reply.type === "sound") {
        const samples = reply.samples.map((s) => Math.max(-1, Math.min(1, s * VOLUME)));
        parts.push(samples);
        made += samples.length / rate;
        if (!firstAt) {
          firstAt = performance.now();
          firstMade = made;
        }
        if (line) line.add(samples);
        else if (farEnough()) start();
        if (line) clearTimeout(timer);
      } else if (reply.type === "end") {
        if (!line && parts.length) start();
        finish(() => (parts.length ? resolve(true) : reject(new Error("The voice made no sound."))));
      } else if (reply.type === "error") {
        // Broke off in the middle: let the student hear what was made.
        finish(() => (line ? resolve(false) : reject(new Error(reply.message))));
      }
    });
    signal.addEventListener("abort", cancel, { once: true });
    send({ type: "speak", id, text: words });
  });

  await (line as ReturnType<typeof queue> | null)?.finished();
  return complete && !signal.aborted ? { rate, parts } : null;
}
