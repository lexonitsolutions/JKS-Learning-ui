"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, GraduationCap } from "lucide-react";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

// Pages with their own sign-up or enrolment action.
const HIDDEN = [/^\/register-course/, /^\/login/, /^\/sign-up/, /^\/sign-in/, /^\/checkout/, /^\/courses\/[^/]+/];

/**
 * Phones and tablets: a floating "Enroll" bar that slides up once the visitor
 * has scrolled past the first screen, and steps aside near the footer. It
 * stops short of the chat button in the bottom-right corner.
 */
export function MobileEnrollBar() {
  const pathname = usePathname() ?? "/";
  const reducedMotion = useReducedMotion();
  const [show, setShow] = useState(false);
  const hidden = HIDDEN.some((r) => r.test(pathname));

  useEffect(() => {
    if (hidden) return;
    const onScroll = () => {
      const y = window.scrollY;
      const nearEnd = y + window.innerHeight > document.documentElement.scrollHeight - 320;
      setShow(y > window.innerHeight * 0.6 && !nearEnd);
    };
    const first = setTimeout(onScroll, 0);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(first);
      window.removeEventListener("scroll", onScroll);
    };
  }, [hidden, pathname]);

  if (hidden) return null;

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key="enroll-bar"
          initial={reducedMotion ? { opacity: 0 } : { y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { y: 90, opacity: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30 }}
          className="fixed bottom-3 left-3 right-[84px] z-40 lg:hidden"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="flex items-center gap-3 rounded-2xl border border-white/60 bg-white/85 p-2 pl-3 shadow-[0_18px_40px_-12px_rgba(11,31,58,0.35)] backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-900/85">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1E5EFF] to-violet-500 text-white">
              <GraduationCap className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13px] font-black text-slate-900 dark:text-white">SAP batches open</span>
              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">ABAP &amp; S/4HANA, with real projects</span>
            </span>
            <Link
              href="/register-course"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#1E5EFF] px-3.5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/30 active:scale-95"
            >
              Enroll <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
