/**
 * Reading interview questions aloud with the browser's own speech engine. Used
 * only when the natural voice (natural-voice.ts) is not available.
 */
import { unlockNaturalVoice } from "./natural-voice";

const MUTE_KEY = "jks_interview_voice_off";
/** Chrome cuts an utterance off after about 15 seconds, so long text is spoken in parts. */
const MAX_PART = 170;
/** Joke voices that macOS and iOS list next to the real ones. */
const NOVELTY =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|deranged|hysterical|pipe organ|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

export const speechSupported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

export function readVoiceOn(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) !== "1";
  } catch {
    return true;
  }
}

export function saveVoiceOn(on: boolean) {
  try {
    if (on) localStorage.removeItem(MUTE_KEY);
    else localStorage.setItem(MUTE_KEY, "1");
  } catch {
    /* storage blocked */
  }
}

/**
 * Phones only allow sound that starts from a tap. Call this inside a click, so
 * the question that arrives a few seconds later may speak by itself.
 */
export function unlockSpeech() {
  if (!readVoiceOn()) return;
  unlockNaturalVoice();
  if (!speechSupported()) return;
  const silent = new SpeechSynthesisUtterance(" ");
  silent.volume = 0;
  window.speechSynthesis.speak(silent);
}

/** Drops formatting marks that would be read out as "asterisk" or "backtick". */
export function toSpokenText(text: string): string {
  return text
    .replace(/```[a-z]*\n?([\s\S]*?)```/gi, " $1 ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^\s*(?:[-*•#>]+)\s+/gm, "")
    .replace(/\s*(?:=>|->|→)\s*/g, " to ")
    .replace(/([^\s.!?:;,])\s*\n+\s*/g, "$1. ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Splits at sentence ends, then commas, then spaces, keeping every part short. */
export function splitForSpeech(text: string): string[] {
  const parts: string[] = [];
  let rest = toSpokenText(text);
  while (rest.length > MAX_PART) {
    const head = rest.slice(0, MAX_PART);
    const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "));
    const comma = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(": "));
    const space = head.lastIndexOf(" ");
    const cut = sentence > 20 ? sentence + 1 : comma > 40 ? comma + 1 : space > 0 ? space : MAX_PART;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/** The most natural English voice on this device, Indian English first. */
export function pickVoice(voices: SpeechSynthesisVoice[], localOnly = false): SpeechSynthesisVoice | null {
  const score = (v: SpeechSynthesisVoice) => {
    const lang = v.lang.replace("_", "-").toLowerCase();
    return (
      (/natural|neural/i.test(v.name) ? 40 : /google|premium|enhanced|siri/i.test(v.name) ? 25 : 0) +
      (lang === "en-in" ? 12 : lang === "en-us" || lang === "en-gb" ? 8 : 0) +
      (v.default ? 2 : 0)
    );
  };
  return (
    voices
      .filter((v) => /^en/i.test(v.lang) && !NOVELTY.test(v.name) && (!localOnly || v.localService))
      .sort((a, b) => score(b) - score(a))[0] ?? null
  );
}
