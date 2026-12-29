/**
 * Speech-to-text on the student's own device, for when the server's free daily
 * limit is used up. Nothing to install and no cost: the browser fetches the
 * open-source Whisper model once and keeps it.
 */

/** What the first use downloads, in MB, for the messages students see. */
export const SPEECH_MODEL_MB = 85;

const FRAME_URL = "/voice/whisper-frame.html";
const MODEL_BYTES = 79_600_000;
const SAVED_KEY = "jks-voice-model";
/** Set while the model works. Still there afterwards means the page crashed. */
const BUSY_KEY = "jks-voice-busy";
const CRASH_REST_MS = 24 * 60 * 60 * 1000;
const SAMPLE_RATE = 16_000;
/** The model uses a few hundred MB of memory, so it is let go when unused. */
const IDLE_MS = 5 * 60 * 1000;

export class SpeechCancelledError extends Error {}

type FrameReply =
  | { type: "open" }
  | { type: "progress"; loaded: number }
  | { type: "ready" }
  | { type: "heard"; percent: number }
  | { type: "text"; text: string }
  | { type: "error"; message: string };

export const store = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* private mode: it simply is not remembered */
    }
  },
};

let frame: HTMLIFrameElement | null = null;
let loading: Promise<void> | null = null;
let stopWaiting: ((reason: Error) => void) | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
const progressListeners = new Set<(percent: number) => void>();
let tellHeard: ((percent: number) => void) | null = null;
let percent = 0;
let transcribing = false;

if (typeof window !== "undefined") {
  // Leaving the page is not a crash.
  window.addEventListener("pagehide", () => {
    if (frame) store.set(BUSY_KEY, null);
  });
}

/** False on browsers that cannot do it, and for a day after it crashed the page. */
export function canTranscribeInBrowser(): boolean {
  if (typeof Worker === "undefined" || typeof WebAssembly === "undefined" || typeof OfflineAudioContext === "undefined") return false;
  const busySince = Number(store.get(BUSY_KEY));
  if (frame || !busySince) return true;
  if (Date.now() - busySince < CRASH_REST_MS) return false;
  store.set(BUSY_KEY, null);
  return true;
}

export const isSpeechModelSaved = () => store.get(SAVED_KEY) === "1";

/** Phones, data saver and slow connections are asked before the download. */
export function shouldAskBeforeDownload(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string; downlink?: number } }).connection;
  return (
    window.matchMedia("(pointer: coarse)").matches ||
    !!connection?.saveData ||
    connection?.type === "cellular" ||
    (connection?.downlink ?? 10) < 3
  );
}

/** Stops the download or the work in progress and frees the memory. */
export function stopBrowserSpeech() {
  clearTimeout(idle);
  frame?.remove();
  frame = null;
  loading = null;
  percent = 0;
  transcribing = false;
  store.set(BUSY_KEY, null);
  stopWaiting?.(new SpeechCancelledError("Stopped."));
  stopWaiting = null;
}

/** Sends one message to the frame and waits for the answer it leads to. */
function request(target: HTMLIFrameElement, message: object | null, transfer: Transferable[], until: "open" | "ready" | "text") {
  return new Promise<string>((resolve, reject) => {
    const finish = (act: () => void) => {
      window.removeEventListener("message", listen);
      act();
    };
    const listen = ({ data, origin, source }: MessageEvent<FrameReply>) => {
      if (origin !== location.origin || source !== target.contentWindow) return;
      if (data.type === "progress") {
        percent = Math.min(99, Math.round((data.loaded / MODEL_BYTES) * 100));
        // Everything has arrived; starting the model is the part that can run out of memory.
        if (percent === 99) store.set(BUSY_KEY, String(Date.now()));
        progressListeners.forEach((tell) => tell(percent));
      } else if (data.type === "heard") tellHeard?.(data.percent);
      else if (data.type === "error") finish(() => reject(new Error(data.message)));
      else if (data.type === until) finish(() => resolve(data.type === "text" ? data.text : ""));
    };
    stopWaiting = (reason) => finish(() => reject(reason));
    window.addEventListener("message", listen);
    if (message) target.contentWindow?.postMessage(message, location.origin, transfer);
  });
}

function load(): Promise<void> {
  loading ??= (async () => {
    const opened = document.createElement("iframe");
    opened.src = FRAME_URL;
    opened.hidden = true;
    opened.title = "Voice answers";
    const open = request(opened, null, [], "open");
    document.body.append(opened);
    frame = opened;
    await open;
    await request(opened, { type: "load" }, [], "ready");
    store.set(SAVED_KEY, "1");
    store.set(BUSY_KEY, null);
  })();
  return loading;
}

async function toSamples(recording: Blob): Promise<Float32Array<ArrayBuffer>> {
  // Decoding in a 16 kHz context also converts the recording to the rate Whisper needs.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await recording.arrayBuffer());
  const samples = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const channel = audio.getChannelData(c);
    for (let i = 0; i < samples.length; i++) samples[i] += channel[i] / audio.numberOfChannels;
  }
  return samples;
}

/** Whisper writes "[BLANK_AUDIO]" or "(music)" when nobody speaks. */
const withoutSoundNotes = (text: string) => text.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();

/** One recording at a time. `onProgress` runs while the model is fetched, `onListening` while it works. */
export async function transcribeInBrowser(
  recording: Blob,
  onProgress: (percent: number) => void,
  onListening: (percent: number) => void,
): Promise<string> {
  // Left over from a question the student has already moved on from.
  if (transcribing) stopBrowserSpeech();
  clearTimeout(idle);
  progressListeners.add(onProgress);
  try {
    const samples = await toSamples(recording);
    if (percent) onProgress(percent);
    await load();
    onListening(0);
    tellHeard = onListening;
    transcribing = true;
    store.set(BUSY_KEY, String(Date.now()));
    const text = await request(frame!, { type: "transcribe", audio: samples }, [samples.buffer], "text");
    transcribing = false;
    store.set(BUSY_KEY, null);
    idle = setTimeout(stopBrowserSpeech, IDLE_MS);
    return withoutSoundNotes(text);
  } catch (error) {
    // A failed worker is not reusable; the next recording starts a new one.
    if (!(error instanceof SpeechCancelledError)) stopBrowserSpeech();
    throw error;
  } finally {
    progressListeners.delete(onProgress);
  }
}
