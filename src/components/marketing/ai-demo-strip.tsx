"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Mic, Route } from "lucide-react";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

const STEPS = [
  { key: "listen", label: "Listen", icon: Mic },
  { key: "score", label: "Score", icon: BarChart3 },
  { key: "improve", label: "Improve", icon: Route },
] as const;

const STEP_MS = 2800;
const BARS = [10, 18, 26, 14, 30, 22, 12, 28, 20, 34, 16, 24, 30, 12, 22, 18, 26, 14];
const SCORE = 86;

/**
 * A small looping preview of an AI mock interview: the AI listens to an
 * answer, scores it, then turns the gaps into a roadmap. Reduced motion
 * shows the score step, still.
 */
export function AiDemoStrip() {
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState(1);

  useEffect(() => {
    if (reducedMotion) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => clearInterval(t);
  }, [reducedMotion]);

  const current = reducedMotion ? 1 : step;
  const r = 22;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white/75 p-3 shadow-[0_18px_50px_-28px_rgba(30,94,255,0.45)] backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1" role="list" aria-label="How a mock interview works">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const on = i === current;
            return (
              <span
                key={s.key}
                role="listitem"
                className={`relative inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  on ? "text-white" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {on ? (
                  <motion.span
                    layoutId="ai-demo-pill"
                    aria-hidden
                    className="absolute inset-0 rounded-lg bg-[#1E5EFF] shadow-sm shadow-blue-600/30"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                ) : null}
                <Icon className="relative h-3 w-3" />
                <span className="relative">{s.label}</span>
              </span>
            );
          })}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
          <span className="jks-live-dot" /> Live preview
        </span>
      </div>

      <div className="relative mt-3 h-[68px]">
        <AnimatePresence mode="wait" initial={false}>
          {current === 0 ? (
            <motion.div
              key="listen"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex items-center gap-3"
            >
              <div className="flex h-12 flex-1 items-center gap-[3px]" aria-hidden>
                {BARS.map((h, i) => (
                  <motion.span
                    key={i}
                    className="w-1 flex-1 rounded-full bg-gradient-to-t from-[#1E5EFF] to-sky-400"
                    animate={{ height: [h * 0.4, h, h * 0.55, h * 0.9] }}
                    transition={{ duration: 1.2, repeat: Infinity, repeatType: "mirror", delay: i * 0.05 }}
                  />
                ))}
              </div>
              <p className="w-40 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                &ldquo;How would you speed up a slow ABAP report on HANA?&rdquo;
              </p>
            </motion.div>
          ) : current === 1 ? (
            <motion.div
              key="score"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex items-center gap-4"
            >
              <svg viewBox="0 0 56 56" className="h-14 w-14 shrink-0 -rotate-90" aria-hidden>
                <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-slate-200 dark:stroke-slate-700" />
                <motion.circle
                  cx="28"
                  cy="28"
                  r={r}
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  stroke="url(#ai-demo-grad)"
                  strokeDasharray={c}
                  initial={{ strokeDashoffset: reducedMotion ? c * (1 - SCORE / 100) : c }}
                  animate={{ strokeDashoffset: c * (1 - SCORE / 100) }}
                  transition={{ duration: 1.1, ease: "easeOut" }}
                />
                <defs>
                  <linearGradient id="ai-demo-grad" x1="0" x2="1">
                    <stop offset="0" stopColor="#1E5EFF" />
                    <stop offset="1" stopColor="#8B5CF6" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="min-w-0 flex-1">
                <p className="text-xl font-black tabular-nums text-slate-900 dark:text-white">{SCORE}<span className="text-sm text-slate-400">/100</span></p>
                <div className="mt-1 grid grid-cols-3 gap-x-3 gap-y-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                  <span>Technical <b className="text-slate-800 dark:text-slate-100">9.1</b></span>
                  <span>Clarity <b className="text-slate-800 dark:text-slate-100">8.4</b></span>
                  <span>Depth <b className="text-slate-800 dark:text-slate-100">8.2</b></span>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="improve"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex items-center gap-4"
            >
              <svg viewBox="0 0 120 48" className="h-14 w-32 shrink-0" aria-hidden>
                <motion.path
                  d="M4 40 L28 34 L50 36 L72 22 L94 18 L116 6"
                  fill="none"
                  stroke="url(#ai-demo-grad2)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                />
                <defs>
                  <linearGradient id="ai-demo-grad2" x1="0" x2="1">
                    <stop offset="0" stopColor="#38BDF8" />
                    <stop offset="1" stopColor="#10B981" />
                  </linearGradient>
                </defs>
              </svg>
              <ul className="min-w-0 flex-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                <li className="truncate">✓ Revise CDS associations</li>
                <li className="truncate">✓ Practise RAP behaviour pools</li>
                <li className="truncate font-bold text-emerald-600 dark:text-emerald-400">+18 points on retake</li>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
