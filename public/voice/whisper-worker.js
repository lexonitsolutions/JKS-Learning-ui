/*
 * Turns recorded speech into text on the student's own device with OpenAI's
 * open-source Whisper model. Used by src/lib/utils/browser-speech.ts.
 *
 * A plain file, not bundled: Transformers.js would add several hundred MB of
 * server-only packages to the project. Versions are fixed on purpose.
 */
import { env, pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";

const MODEL = "onnx-community/whisper-base.en";
const REVISION = "51eefc0af78b103839eda9e7e4f4186acc6517fe";

env.allowLocalModels = false;
// More than four cores made no difference in tests.
if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency || 1);

let transcriber;

/** The browser may have cleared it, so look instead of remembering. */
async function isSaved() {
  try {
    const cache = await caches.open(env.cacheKey);
    const files = (await cache.keys()).map((request) => request.url).filter((url) => url.includes(REVISION));
    return ["encoder_model", "decoder_model"].every((name) => files.some((url) => url.includes(name)));
  } catch {
    return false;
  }
}

const RATE = 16_000;
/** Whisper listens to at most 30 seconds at a time. */
const LONGEST = 28 * RATE;
const LOOK_BACK = 8 * RATE;
const PAUSE = 0.3 * RATE;

/** Cuts a long answer at its quietest moments, so no word is split in two. */
function* pieces(audio) {
  let start = 0;
  while (audio.length - start > LONGEST) {
    let cut = start + LONGEST;
    let quietest = Infinity;
    for (let at = start + LONGEST - LOOK_BACK; at + PAUSE <= start + LONGEST; at += PAUSE / 3) {
      let loudness = 0;
      for (let i = at; i < at + PAUSE; i += 4) loudness += audio[i] * audio[i];
      if (loudness < quietest) {
        quietest = loudness;
        cut = at + PAUSE / 2;
      }
    }
    yield audio.subarray(start, cut);
    start = cut;
  }
  yield audio.subarray(start);
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      const saved = await isSaved();
      transcriber = await pipeline("automatic-speech-recognition", MODEL, {
        revision: REVISION,
        dtype: "q8",
        device: "wasm",
        // Progress needs the file sizes from the internet; a saved model needs nothing.
        ...(!saved && {
          progress_callback: (p) => {
            if (p.status === "progress_total") self.postMessage({ type: "progress", loaded: p.loaded });
          },
        }),
      });
      self.postMessage({ type: "ready" });
      return;
    }
    const texts = [];
    let heard = 0;
    for (const piece of pieces(data.audio)) {
      texts.push((await transcriber(piece)).text.trim());
      heard += piece.length;
      self.postMessage({ type: "heard", percent: Math.round((heard / data.audio.length) * 100) });
    }
    self.postMessage({ type: "text", text: texts.join(" ") });
  } catch (error) {
    self.postMessage({ type: "error", message: String(error?.message ?? error) });
  }
};
