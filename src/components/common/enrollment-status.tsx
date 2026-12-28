import Link from "next/link";
import { Ban, Clock, Loader2, PauseCircle, type LucideIcon } from "lucide-react";
import type { CourseAccess } from "@/lib/data/courses-store";

/** A course the student asked for but cannot open yet. */
export type ClosedAccess = Exclude<CourseAccess, "none" | "active">;

export const isClosedAccess = (access: CourseAccess): access is ClosedAccess => access !== "none" && access !== "active";

const AMBER =
  "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200";

export const ENROLLMENT_STATUS: Record<ClosedAccess, { label: string; text: string; tone: string; badge: string; Icon: LucideIcon }> = {
  pending: {
    label: "Waiting for approval",
    text: "Your request has been sent. We will notify you as soon as it is approved.",
    tone: AMBER,
    badge: "bg-amber-500 text-amber-950",
    Icon: Clock,
  },
  rejected: {
    label: "Not approved",
    text: "Your enrollment request was not approved.",
    tone: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200",
    badge: "bg-rose-600 text-white",
    Icon: Ban,
  },
  paused: {
    label: "Access paused",
    text: "Your access to this course is paused. Please contact the administrator.",
    tone: AMBER,
    badge: "bg-amber-500 text-amber-950",
    Icon: PauseCircle,
  },
  checking: {
    label: "Checking status…",
    text: "Checking your enrollment for this course.",
    tone: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-300",
    badge: "bg-slate-600 text-white",
    Icon: Loader2,
  },
};

/** Takes the place of "Continue to Course" while the course is not open to the student. */
export function EnrollmentStatusPanel({ access, slug }: { access: ClosedAccess; slug: string }) {
  const { label, text, tone, Icon } = ENROLLMENT_STATUS[access];
  return (
    <div role="status" className={`rounded-xl border p-4 ${tone}`}>
      <p className="flex items-center gap-2 text-sm font-bold">
        <Icon className={`h-4 w-4 shrink-0 ${access === "checking" ? "animate-spin" : ""}`} /> {label}
      </p>
      <p className="mt-1 text-xs leading-relaxed">{text}</p>
      {access !== "checking" && (
        <Link href={`/dashboard/my-courses/${slug}`} className="mt-2 inline-block text-xs font-bold underline underline-offset-2">
          {access === "rejected" ? "See the reason" : "View details"}
        </Link>
      )}
    </div>
  );
}
