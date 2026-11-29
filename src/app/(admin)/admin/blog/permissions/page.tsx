"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2, Search, X } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { BlogStatusBadge } from "@/components/blog/status-badge";
import { approveBlog, fetchBlogPermissions, rejectBlog, type BlogPermissions } from "@/lib/data/my-blog-api";

const day = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

const PERMISSION = ["ALL", "PENDING", "APPROVED", "REJECTED"] as const;
type Permission = (typeof PERMISSION)[number];
type Row = BlogPermissions["articles"][number];

/** The publishing permission of a submission, independent of whether it is live. */
function permissionOf(r: Row): Exclude<Permission, "ALL"> | "WITHDRAWN" {
  if (r.status === "PENDING_APPROVAL") return "PENDING";
  if (r.status === "REJECTED") return "REJECTED";
  return r.approvedAt ? "APPROVED" : "WITHDRAWN";
}

export default function BlogPermissionsPage() {
  const [data, setData] = useState<BlogPermissions | null>(null);
  const [filter, setFilter] = useState<Permission>("ALL");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await fetchBlogPermissions());
    } catch (e) {
      setData((d) => d ?? { articles: [], history: [] });
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      await load();
      setBusy(null);
    }
  };

  const reject = (r: Row) => {
    const reason = window.prompt(`Why is "${r.title}" being rejected?`, "");
    if (reason === null) return;
    if (reason.trim().length < 3) return setError("A rejection reason is required.");
    void run(r.id, () => rejectBlog(r.id, reason.trim()));
  };

  const term = q.trim().toLowerCase();
  const rows = (data?.articles ?? []).filter(
    (r) =>
      (filter === "ALL" || permissionOf(r) === filter) &&
      (!term || r.title.toLowerCase().includes(term) || (r.authorName ?? "").toLowerCase().includes(term)),
  );

  return (
    <>
      <DashboardTopbar title="Blog Permissions" subtitle="Student publishing requests and every decision made on them." />
      <div className="flex-1 space-y-4 p-4 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        <Link href="/admin/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A52E0] hover:underline dark:text-blue-300">
          <ArrowLeft className="h-3.5 w-3.5" /> All blogs
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {PERMISSION.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={filter === p}
                onClick={() => setFilter(p)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                  filter === p ? "bg-[#1E5EFF] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-surface-elevated dark:text-slate-300 dark:ring-slate-700"
                }`}
              >
                {p.toLowerCase()}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search student or title" aria-label="Search" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1E5EFF] dark:border-slate-700 dark:bg-slate-900" />
          </div>
        </div>

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}

        <div className="overflow-x-auto rounded-[20px] border border-white/70 bg-white/80 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:border-slate-800/80 dark:bg-surface-secondary/90 dark:shadow-none">
          {data === null ? (
            <p className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No student submissions in this view.</p>
          ) : (
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                <tr>
                  {["Student", "Blog title", "Type", "Submitted", "Permission", "Decided by", "Approved on", "Rejection reason", ""].map((h) => (
                    <th key={h} className="px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{r.authorName ?? "Unknown"}</td>
                    <td className="max-w-[220px] px-4 py-3">{r.title}</td>
                    <td className="px-4 py-3">{r.kind === "EXTERNAL_LINK" ? "Blogspot link" : "Article"}</td>
                    <td className="whitespace-nowrap px-4 py-3">{day(r.submittedAt)}</td>
                    <td className="px-4 py-3"><BlogStatusBadge status={r.status} /></td>
                    <td className="px-4 py-3">{r.reviewedByName ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3">{day(r.approvedAt)}</td>
                    <td className="max-w-[220px] px-4 py-3">{r.rejectionReason ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {(r.status === "PENDING_APPROVAL" || r.status === "REJECTED") && (
                          <button type="button" disabled={busy === r.id} onClick={() => run(r.id, () => approveBlog(r.id))} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white disabled:opacity-50">
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {(r.status === "PENDING_APPROVAL" || r.status === "APPROVED") && (
                          <button type="button" disabled={busy === r.id} onClick={() => reject(r)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 font-semibold text-rose-600 disabled:opacity-50 dark:border-rose-900/60">
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                        <Link href={`/admin/blog?view=${r.status === "PENDING_APPROVAL" ? "PENDING_APPROVAL" : r.status}`} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold dark:border-slate-700">
                          Open
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && data.history.length > 0 && (
          <section className="rounded-[20px] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-surface-secondary">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Decision history</h2>
            <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto text-xs text-slate-600 dark:text-slate-300">
              {data.history.map((h) => (
                <li key={h.id} className="border-b border-slate-100 pb-2 dark:border-slate-800">
                  <b className="capitalize">{h.action.toLowerCase()}</b> · “{h.articleTitle}” by {h.authorName ?? "Unknown"}
                  <span className="text-slate-400"> — {h.actorName} on {new Date(h.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                  {h.reason && <span className="block text-rose-600 dark:text-rose-400">Reason: {h.reason}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
