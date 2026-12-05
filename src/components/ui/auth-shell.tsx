import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthLearner } from "./auth-illustration";

/* Shared look of the sign-in and sign-up screens, in both themes. The entrance
   animation classes (auth-*) live in globals.css. */
export const AUTH_PAGE = "bg-[#F6F9FF] dark:bg-background";

export const AUTH_CARD =
  "relative mx-auto w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-surface-secondary dark:shadow-black/30";

export const AUTH_INPUT =
  "h-12 w-full rounded-full border border-slate-300 bg-transparent px-5 text-sm text-slate-900 outline-none transition-shadow placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/15 aria-[invalid=true]:border-rose-500 dark:border-slate-700 dark:bg-transparent! dark:text-white dark:focus:ring-blue-400/25";

export const AUTH_BUTTON =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary-fill px-5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-all hover:-translate-y-0.5 hover:bg-primary-fill-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 disabled:pointer-events-none disabled:opacity-50 dark:shadow-none";

/** A pill field whose label sits in a notch on its top border. */
export function AuthField({
  id,
  label,
  icon: Icon,
  error,
  children,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  error?: string;
  /** The input; it needs the `pl-12` class to clear the icon. */
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="group relative">
        <label
          htmlFor={id}
          className={cn(
            "absolute -top-2 left-5 z-10 px-2 text-xs font-semibold leading-4 text-slate-600 transition-colors group-focus-within:text-primary-ink dark:text-slate-300",
            AUTH_PAGE,
          )}
        >
          {label}
        </label>
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-4 z-10 h-4 w-4 text-slate-400 transition-colors group-focus-within:text-primary-ink"
        />
        {children}
      </div>
      {error && <p className="mt-1.5 pl-5 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

const HEADLINE = {
  login: "Pick up where you left off.",
  register: "Build job-ready technology skills.",
};

const at = (delay: string) => ({ "--auth-delay": delay }) as React.CSSProperties;

/**
 * The artwork beside the form: the arch, the headline and the learner, each
 * arriving in turn. On phones it heads the form.
 */
export function AuthArtPanel({ mode }: { mode: "login" | "register" }) {
  return (
    <aside className="relative h-60 w-full shrink-0 overflow-hidden sm:h-72 lg:sticky lg:top-0 lg:order-2 lg:h-dvh lg:w-1/2">
      {/* Arch: hangs from the top on phones, rises from the bottom on desktop */}
      <div
        aria-hidden="true"
        className="auth-arch absolute inset-x-[6%] -top-10 bottom-0 rounded-b-[999px] bg-gradient-to-b from-[#EDF3FF] to-[#D6E3FF] dark:from-[#182D58] dark:to-[#0E1C3B] lg:inset-x-0 lg:bottom-0 lg:top-[9%] lg:mx-auto lg:w-[78%] lg:max-w-[540px] lg:rounded-b-none lg:rounded-t-[999px]"
      />

      <h2
        style={at("0.65s")}
        className="auth-rise absolute inset-x-0 top-[22%] mx-auto hidden max-w-xs text-balance text-center text-3xl font-bold leading-tight tracking-tight text-[#0B1F3A] dark:text-white lg:block"
      >
        {HEADLINE[mode]}
      </h2>

      <div className="absolute inset-x-[10%] bottom-5 flex h-[76%] items-end justify-center lg:inset-x-[8%] lg:bottom-[7%] lg:h-[50%]">
        <AuthLearner className="h-full w-full max-w-[460px]" />
      </div>
    </aside>
  );
}
