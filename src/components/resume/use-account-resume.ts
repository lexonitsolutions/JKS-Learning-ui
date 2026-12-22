"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadResume, readDraft, saveResume, writeDraft, type LoadedResume, type StoredResume } from "@/lib/data/resume-store-api";

export type SaveStatus = "loading" | "saved" | "saving" | "error" | "load-failed";

const SAVE_DELAY_MS = 1200;
const RETRY_MS = 15_000;
const RECHECK_MS = 30_000;

/**
 * Keeps the resume on the student's account. Nothing is saved until the saved
 * resume has been read, so a failed load can never overwrite it with a blank one.
 */
export function useAccountResume(onNewer: (saved: StoredResume) => void) {
  const [status, setStatus] = useState<SaveStatus>("loading");
  const userId = useRef<string | null>(null);
  const updatedAt = useRef<string | null>(null);
  const waiting = useRef<StoredResume | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const checkedAt = useRef(0);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const newer = useRef(onNewer);
  useEffect(() => {
    newer.current = onNewer;
  });

  const flush = useCallback(async () => {
    const data = waiting.current;
    if (!data || busy.current || !userId.current) return;
    if (timer.current) clearTimeout(timer.current);
    waiting.current = null;
    busy.current = true;
    try {
      updatedAt.current = (await saveResume(data)).updatedAt;
      if (!waiting.current) {
        writeDraft(userId.current, null);
        setStatus("saved");
      }
    } catch {
      // Keep it, unless something newer was typed meanwhile, and try again.
      waiting.current ??= data;
      setStatus("error");
      timer.current = setTimeout(() => void flushRef.current(), RETRY_MS);
    } finally {
      busy.current = false;
    }
    if (waiting.current && !timer.current) timer.current = setTimeout(() => void flushRef.current(), SAVE_DELAY_MS);
  }, []);
  useEffect(() => {
    flushRef.current = async () => {
      timer.current = null;
      await flush();
    };
  }, [flush]);

  /** Saves shortly after the last change. */
  const queue = useCallback((data: StoredResume) => {
    if (!userId.current) return;
    waiting.current = data;
    writeDraft(userId.current, data);
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), SAVE_DELAY_MS);
  }, []);

  /** Drops changes that must not be saved, such as the example. */
  const discard = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    waiting.current = null;
    if (userId.current) writeDraft(userId.current, null);
    setStatus((s) => (s === "loading" || s === "load-failed" ? s : "saved"));
  }, []);

  const load = useCallback(async (): Promise<(LoadedResume & { unsaved: StoredResume | null }) | null> => {
    setStatus("loading");
    try {
      const loaded = await loadResume();
      userId.current = loaded.account.id;
      updatedAt.current = loaded.saved?.updatedAt ?? null;
      checkedAt.current = Date.now();
      const draft = readDraft(loaded.account.id);
      const unsaved = draft && (!loaded.saved || draft.at > Date.parse(loaded.saved.updatedAt)) ? draft : null;
      if (draft && !unsaved) writeDraft(loaded.account.id, null);
      setStatus("saved");
      return { ...loaded, unsaved };
    } catch {
      setStatus("load-failed");
      return null;
    }
  }, []);

  // Coming back to this tab after editing in another browser shows the newer resume.
  useEffect(() => {
    const recheck = async () => {
      const idle = () => !waiting.current && !busy.current;
      if (!userId.current || !idle() || Date.now() - checkedAt.current < RECHECK_MS) return;
      checkedAt.current = Date.now();
      try {
        const { account, saved } = await loadResume();
        if (account.id !== userId.current || !saved || !idle() || saved.updatedAt === updatedAt.current) return;
        updatedAt.current = saved.updatedAt;
        newer.current(saved);
      } catch {
        /* checked again next time */
      }
    };
    const leave = () => void flushRef.current();
    window.addEventListener("focus", recheck);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);

  return { status, load, queue, discard };
}
