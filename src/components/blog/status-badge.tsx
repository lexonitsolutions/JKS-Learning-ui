import type { BlogStatus } from "@/lib/data/blog-api";

export const BLOG_STATUS_STYLE: Record<BlogStatus, { label: string; tone: string }> = {
  DRAFT: { label: "Draft", tone: "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600" },
  PENDING_APPROVAL: { label: "Pending approval", tone: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/60" },
  APPROVED: { label: "Approved", tone: "bg-teal-50 text-teal-800 ring-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-900/60" },
  REJECTED: { label: "Rejected", tone: "bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900/60" },
  SCHEDULED: { label: "Scheduled", tone: "bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:ring-blue-900/60" },
  PUBLISHED: { label: "Published", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/60" },
  ARCHIVED: { label: "Archived", tone: "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700" },
};

export function BlogStatusBadge({ status }: { status: BlogStatus }) {
  const style = BLOG_STATUS_STYLE[status];
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${style.tone}`}>{style.label}</span>
  );
}
