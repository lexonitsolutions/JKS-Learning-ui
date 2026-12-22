import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";

/**
 * Friendly empty state for public pages: a softly floating icon on an
 * animated gradient, a short message and up to two next steps. Pure CSS
 * motion (see .jks-empty-* in globals.css), so it renders on the server and
 * stops for reduced motion.
 */
export function EmptyState({
  icon: Icon,
  title,
  body,
  primary,
  secondary,
  compact = false,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`jks-empty relative isolate overflow-hidden rounded-3xl border border-slate-200/80 bg-white/70 text-center shadow-[0_20px_60px_-30px_rgba(30,94,255,0.35)] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/50 ${
        compact ? "px-6 py-10" : "px-6 py-14 sm:py-16"
      } ${className}`}
    >
      <span aria-hidden className="jks-empty-blob jks-empty-blob-a" />
      <span aria-hidden className="jks-empty-blob jks-empty-blob-b" />
      <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
        <span aria-hidden className="jks-empty-ring absolute inset-0 rounded-2xl" />
        <span className="jks-empty-icon relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E5EFF] to-indigo-500 text-white shadow-lg shadow-blue-600/30">
          <Icon className="h-6 w-6" />
        </span>
      </div>
      <h3 className="mt-5 text-lg font-black tracking-tight text-slate-900 dark:text-white sm:text-xl">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">{body}</p>
      {primary || secondary ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          {primary ? (
            <Link
              href={primary.href}
              className="group inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E5EFF] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-600 hover:shadow-lg sm:w-auto"
            >
              {primary.label}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : null}
          {secondary ? (
            <Link
              href={secondary.href}
              className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:border-blue-300 hover:text-[#1E5EFF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:w-auto"
            >
              {secondary.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
