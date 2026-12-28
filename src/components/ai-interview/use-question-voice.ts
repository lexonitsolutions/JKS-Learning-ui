"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { naturalVoiceSupported, playQuestionAudio, replayClip, SoundBlockedError, type NaturalClip } from "@/lib/utils/natural-voice";
import { pickVoice, readVoiceOn, saveVoiceOn, speechSupported, splitForSpeech } from "@/lib/utils/question-speech";

export type VoiceStatus = "idle" | "loading" | "speaking" | "blocked";

/**
 * Speaks `text` by itself whenever a new question (`questionKey`) arrives, in the
 * server's natural voice or, when that is unavailable, the browser's own.
 * "blocked" means the browser refused to start sound without a tap, which
 * happens after a page refresh; the caller then shows a play button.
 */
export function useQuestionVoice(sessionId: string, questionKey: string | null, text: string) {
  const [supported] = useState(() => naturalVoiceSupported() || speechSupported());
  const [on, setOn] = useState(readVoiceOn);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  /** Raised on every start and stop, so events from an older question are ignored. */
  const run = useRef(0);
  /** Chrome drops the end event of an utterance nobody holds on to. */
  const held = useRef<SpeechSynthesisUtterance | null>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const natural = useRef<AbortController | null>(null);
  /** The current question, kept so "Listen again" plays at once. */
  const clip = useRef<{ key: string; sound: NaturalClip } | null>(null);
  /** Once the natural voice fails, the rest of the interview keeps one voice. */
  const deviceOnly = useRef(!naturalVoiceSupported());

  const stop = useCallback(() => {
    run.current += 1;
    if (watchdog.current) clearTimeout(watchdog.current);
    held.current = null;
    natural.current?.abort();
    natural.current = null;
    if (speechSupported()) window.speechSynthesis.cancel();
    setStatus("idle");
  }, []);

  const speakOnDevice = useCallback((words: string) => {
    if (!speechSupported()) {
      setStatus("idle");
      return;
    }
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

  const speak = useCallback(
    async (key: string, words: string) => {
      if (deviceOnly.current) return speakOnDevice(words);
      const id = ++run.current;
      const control = new AbortController();
      natural.current?.abort();
      natural.current = control;
      const options = {
        signal: control.signal,
        onStart: () => {
          if (run.current === id) setStatus("speaking");
        },
      };
      setStatus("loading");
      try {
        if (clip.current?.key === key) await replayClip(clip.current.sound, options);
        else {
          const sound = await playQuestionAudio(sessionId, options);
          if (sound) clip.current = { key, sound };
        }
        if (run.current === id) setStatus("idle");
      } catch (err) {
        if (run.current !== id) return;
        if (err instanceof SoundBlockedError) return setStatus("blocked");
        deviceOnly.current = true;
        speakOnDevice(words);
      }
    },
    [sessionId, speakOnDevice],
  );

  useEffect(() => {
    if (!supported || !on || !questionKey || !text) return;
    const synth = speechSupported() ? window.speechSynthesis : null;
    let started = false;
    const runAtArrival = run.current;
    const begin = () => {
      // Recording an answer or pressing stop in the meantime wins.
      if (started || run.current !== runAtArrival) return;
      started = true;
      void speak(questionKey, text);
    };
    // The voice list loads late on the first visit; wait briefly for the better voices.
    const timer = setTimeout(begin, !deviceOnly.current || !synth || synth.getVoices().length ? 150 : 900);
    if (deviceOnly.current) synth?.addEventListener?.("voiceschanged", begin);
    window.addEventListener("pagehide", stop);
    return () => {
      clearTimeout(timer);
      synth?.removeEventListener?.("voiceschanged", begin);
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
    if (questionKey) void speak(questionKey, text);
  }, [speak, stop, questionKey, text]);

  return { supported, on, status, toggle, stop, play };
}
