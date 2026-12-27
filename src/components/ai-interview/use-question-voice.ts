"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pickVoice, readVoiceOn, saveVoiceOn, speechSupported, splitForSpeech } from "@/lib/utils/question-speech";

export type VoiceStatus = "idle" | "speaking" | "blocked";

/**
 * Speaks `text` by itself whenever a new question (`questionKey`) arrives.
 * "blocked" means the browser refused to start sound without a tap, which
 * happens after a page refresh; the caller then shows a play button.
 */
export function useQuestionVoice(questionKey: string | null, text: string) {
  const [supported] = useState(speechSupported);
  const [on, setOn] = useState(readVoiceOn);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  /** Raised on every start and stop, so events from an older question are ignored. */
  const run = useRef(0);
  /** Chrome drops the end event of an utterance nobody holds on to. */
  const held = useRef<SpeechSynthesisUtterance | null>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    run.current += 1;
    if (watchdog.current) clearTimeout(watchdog.current);
    held.current = null;
    if (speechSupported()) window.speechSynthesis.cancel();
    setStatus("idle");
  }, []);

  const speak = useCallback((words: string) => {
    if (!speechSupported()) return;
    const synth = window.speechSynthesis;
    const id = ++run.current;
    const parts = splitForSpeech(words);
    let localOnly = false;

    const sayPart = (index: number) => {
      if (run.current !== id) return;
      if (index >= parts.length) {
        held.current = null;
        setStatus("idle");
        return;
      }
      const u = new SpeechSynthesisUtterance(parts[index]);
      const voice = pickVoice(synth.getVoices(), localOnly);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? "en-US";
      u.rate = 0.96;
      u.onstart = () => {
        if (run.current !== id) return;
        if (watchdog.current) clearTimeout(watchdog.current);
        setStatus("speaking");
      };
      u.onend = () => {
        if (run.current !== id) return;
        // Some engines finish a part without ever reporting that it started.
        if (watchdog.current) clearTimeout(watchdog.current);
        sayPart(index + 1);
      };
      u.onerror = (e) => {
        if (run.current !== id) return;
        // An online voice needs the internet; carry on with one stored on the device.
        if (e.error !== "not-allowed" && !localOnly && voice && !voice.localService) {
          localOnly = true;
          sayPart(index);
          return;
        }
        if (watchdog.current) clearTimeout(watchdog.current);
        setStatus("blocked");
      };
      held.current = u;
      synth.speak(u);
    };

    if (watchdog.current) clearTimeout(watchdog.current);
    // Safari stays silent without reporting an error.
    watchdog.current = setTimeout(() => run.current === id && setStatus("blocked"), 4000);
    synth.resume();
    sayPart(0);
  }, []);

  useEffect(() => {
    if (!supported || !on || !questionKey || !text) return;
    const synth = window.speechSynthesis;
    let started = false;
    const runAtArrival = run.current;
    const begin = () => {
      // Recording an answer or pressing stop in the meantime wins.
      if (started || run.current !== runAtArrival) return;
      started = true;
      speak(text);
    };
    // The voice list loads late on the first visit; wait briefly for the better voices.
    const timer = setTimeout(begin, synth.getVoices().length ? 150 : 900);
    synth.addEventListener?.("voiceschanged", begin);
    window.addEventListener("pagehide", stop);
    return () => {
      clearTimeout(timer);
      synth.removeEventListener?.("voiceschanged", begin);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [supported, on, questionKey, text, speak, stop]);

  const toggle = useCallback(() => {
    setOn((was) => {
      saveVoiceOn(!was);
      return !was;
    });
  }, []);

  const play = useCallback(() => {
    // A blocked question can still be queued; clear it so it is not read twice.
    stop();
    speak(text);
  }, [speak, stop, text]);

  return { supported, on, status, toggle, stop, play };
}
