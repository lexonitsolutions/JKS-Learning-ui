"use client";

import { useIsStaff } from "@/lib/auth/use-is-staff";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Check, ExternalLink, Eye, FolderTree, Link2, Loader2, Pencil, Plus, Search, Send, ShieldCheck, Trash2, Undo2, X } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import {
  adminArticleAction,
  adminBlogCategories,
  adminDeleteArticle,
  adminGetArticle,
  adminListArticles,
  type AdminCategory,
  type BlogArticle,
  type BlogCard,
  type BlogStatus,
} from "@/lib/data/blog-api";
import { adminCreateBlogLink, adminPreviewBlogLink, approveBlog, rejectBlog } from "@/lib/data/my-blog-api";
import { BlogStatusBadge } from "@/components/blog/status-badge";
import { BlogLinkForm } from "@/components/blog/link-form";
import { LinkPreviewCard } from "@/components/blog/link-preview-card";
import { ModalShell } from "@/components/admin/question-templates/modal-shell";

type Tab = "" | BlogStatus | "APPROVED_ALL";

const TABS: { id: Tab; label: string }[] = [
  { id: "", label: "All" },
  { id: "PENDING_APPROVAL", label: "Pending approval" },
  { id: "APPROVED_ALL", label: "Approved" },
  { id: "REJECTED", label: "Rejected" },
  { id: "PUBLISHED", label: "Published" },
  { id: "DRAFT", label: "Drafts" },
  { id: "SCHEDULED", label: "Scheduled" },
  { id: "ARCHIVED", label: "Archived" },
];
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "–");
const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

export default function AdminBlogPage() {
  const isStaff = useIsStaff();
  const [tab, setTab] = useState<Tab>("");
  const [previewing, setPreviewing] = useState<BlogArticle | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);

  useEffect(() => {
    // Notifications link here with ?view=PENDING_APPROVAL.
    const view = new URLSearchParams(window.location.search).get("view");
    if (TABS.some((t) => t.id === view)) setTab(view as Tab);
  }, []);
  const [categoryId, setCategoryId] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [data, setData] = useState<Awaited<ReturnType<typeof adminListArticles>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    adminBlogCategories().then(setCategories).catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    try {
      setData(
        await adminListArticles({
          status: tab && tab !== "APPROVED_ALL" ? tab : undefined,
          approved: tab === "APPROVED_ALL" ? "true" : undefined,
          categoryId: categoryId || undefined,
          q: query || undefined,
          page,
        }),
      );
      setError(null);
    } catch (e) {
      setError(errMsg(e));
      setData((d) => d ?? { items: [], total: 0, page: 1, pageSize: 25, totalPages: 1, counts: {} });
    }
  }, [tab, categoryId, query, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(a: BlogCard, fn: () => Promise<unknown>) {
    setBusyId(a.id);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  const preview = async (a: BlogCard) => {
    setBusyId(a.id);
    setError(null);
    try {
      setPreviewing(await adminGetArticle(a.id));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusyId(null);
    }
  };

  const reject = (a: BlogCard) => {
    const reason = window.prompt(`Why is "${a.title}" being rejected? The author will see this.`, "");
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError("A rejection reason is required.");
      return;
    }
    setPreviewing(null);
    void run(a, () => rejectBlog(a.id, reason.trim()));
  };

  const approve = (a: BlogCard, publish: boolean) => {
    setPreviewing(null);
    void run(a, () => approveBlog(a.id, publish));
  };

  return (
    <>
      <DashboardTopbar title="Blog Management" subtitle="Write, schedule and publish articles." />
      <div className="flex-1 space-y-4 p-4 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
            {TABS.map((t) => (
              <button
                key={t.label}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  tab === t.id ? "bg-[#1E5EFF] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-surface-elevated dark:text-slate-300 dark:ring-slate-700"
                }`}
              >
                {t.label}
                {t.id && t.id !== "APPROVED_ALL" && data?.counts[t.id] ? <span className="ml-1.5 opacity-80">{data.counts[t.id]}</span> : null}
              </button>
            ))}
          </div>
          <div className="ml-auto flex w-full flex-wrap gap-2 sm:w-auto">
            <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} aria-label="Filter by category" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="relative flex-1 sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search articles" aria-label="Search articles" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1E5EFF] focus:ring-2 focus:ring-[#1E5EFF]/20 dark:border-slate-700 dark:bg-slate-900" />
            </div>
            <Link href="/admin/blog/permissions" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><ShieldCheck className="h-4 w-4" /> Blog Permissions</Link>
            <button type="button" onClick={() => setLinkOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><Link2 className="h-4 w-4" /> Blog link</button>
            <Link href="/admin/blog/categories" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><FolderTree className="h-4 w-4" /> Categories & tags</Link>
            <Link href="/admin/blog/new" className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5EFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1649CC]"><Plus className="h-4 w-4" /> New article</Link>
          </div>
        </div>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{error}</div>}

        <div className="overflow-hidden rounded-[20px] border border-white/70 bg-white/80 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:border-slate-800/80 dark:bg-surface-secondary/90 dark:shadow-none">
          {data === null ? (
            <p className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading articles…</p>
          ) : data.items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No articles here yet. <Link href="/admin/blog/new" className="font-semibold text-[#1A52E0] hover:underline dark:text-blue-300">Write the first one</Link>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Article</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Approved</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.items.map((a) => {
                    const busy = busyId === a.id;
                    const live = a.status === "PUBLISHED" || a.status === "SCHEDULED";
                    const isLink = a.kind === "EXTERNAL_LINK";
                    const pending = a.status === "PENDING_APPROVAL";
                    const needsDecision = pending || a.status === "REJECTED";
                    return (
                      <tr key={a.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{a.title}</div>
                          <div className="text-slate-500 dark:text-slate-400">/{a.slug} · {a.authorName ?? "Unknown"}{a.studentSubmission ? " (student)" : ""} · {isLink ? "Blogspot link" : `${a.readingMinutes} min`}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{a.category?.name ?? "–"}</td>
                        <td className="px-4 py-3"><BlogStatusBadge status={a.status} /></td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{date(a.submittedAt ?? null)}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{date(a.approvedAt ?? null)}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{a.status === "SCHEDULED" ? `Goes live ${date(a.scheduledAt)}` : a.status === "PUBLISHED" ? date(a.publishedAt) : `Edited ${date(a.updatedAt)}`}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button disabled={busy} onClick={() => preview(a)} className={iconBtn} aria-label="Preview" title="Preview"><Eye className="h-3.5 w-3.5" /></button>
                            {!isLink && <Link href={`/admin/blog/${a.id}/edit`} className={iconBtn} aria-label="Edit" title="Edit"><Pencil className="h-3.5 w-3.5" /></Link>}
                            {needsDecision && <button disabled={busy} onClick={() => approve(a, true)} className={`${iconBtn} text-emerald-700`} aria-label="Approve and publish" title="Approve and publish"><Check className="h-3.5 w-3.5" /></button>}
                            {(pending || a.status === "APPROVED") && <button disabled={busy} onClick={() => reject(a)} className={`${iconBtn} text-rose-600`} aria-label="Reject" title="Reject"><X className="h-3.5 w-3.5" /></button>}
                            {a.status === "PUBLISHED" && <Link href={`/blog/${a.slug}`} target="_blank" className={iconBtn} aria-label="View live" title="View live"><ExternalLink className="h-3.5 w-3.5" /></Link>}
                            {!live && !needsDecision && <button disabled={busy} onClick={() => run(a, () => adminArticleAction(a.id, "publish"))} className={`${iconBtn} text-emerald-700`} aria-label="Publish" title="Publish"><Send className="h-3.5 w-3.5" /></button>}
                            {live && <button disabled={busy} onClick={() => run(a, () => adminArticleAction(a.id, "unpublish"))} className={iconBtn} aria-label="Unpublish" title="Unpublish"><Undo2 className="h-3.5 w-3.5" /></button>}
                            {a.status !== "ARCHIVED" && <button disabled={busy} onClick={() => run(a, () => adminArticleAction(a.id, "archive"))} className={iconBtn} aria-label="Archive" title="Archive"><Archive className="h-3.5 w-3.5" /></button>}
                            {!live && !isStaff && (
                              <button disabled={busy} onClick={() => window.confirm(`Permanently delete "${a.title}"?`) && run(a, () => adminDeleteArticle(a.id))} className={`${iconBtn} text-rose-600`} aria-label="Delete" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                            )}
                            {busy && <Loader2 className="ml-1 h-4 w-4 animate-spin self-center text-slate-400" />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 text-xs">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700">Previous</button>
            <span className="text-slate-500">Page {page} of {data.totalPages}</span>
            <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700">Next</button>
          </div>
        )}
      </div>

      {linkOpen && (
        <BlogLinkForm
          title="Add a Blogspot link"
          categories={categories}
          preview={adminPreviewBlogLink}
          submitLabel="Publish now"
          save={async (input, publish) => {
            const created = await adminCreateBlogLink(input);
            if (publish) {
              await adminArticleAction(created.id, "publish").catch((e) => setError(`Saved as a draft. ${errMsg(e)}`));
            }
            await load();
          }}
          onClose={() => setLinkOpen(false)}
        />
      )}

      {previewing && (
        <ModalShell
          title={previewing.title}
          subtitle={`${previewing.authorName ?? "Unknown"} · ${previewing.category?.name ?? "No category"}`}
          onClose={() => setPreviewing(null)}
          width="max-w-3xl"
          footer={
            previewing.status === "PENDING_APPROVAL" || previewing.status === "REJECTED" ? (
              <>
                {previewing.status === "PENDING_APPROVAL" && (
                  <button type="button" onClick={() => reject(previewing)} className="rounded-xl border border-rose-200 px-4 py-2 text-xs font-bold text-rose-600 dark:border-rose-900/60">Reject</button>
                )}
                <button type="button" onClick={() => approve(previewing, false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200">Approve only</button>
                <button type="button" onClick={() => approve(previewing, true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">Approve &amp; publish</button>
              </>
            ) : undefined
          }
        >
          {previewing.rejectionReason && (
            <p className="mb-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              Rejected by {previewing.reviewedByName}: {previewing.rejectionReason}
            </p>
          )}
          {previewing.kind === "EXTERNAL_LINK" ? (
            <LinkPreviewCard
              url={previewing.externalUrl ?? ""}
              siteName={previewing.externalSiteName}
              title={previewing.title}
              description={previewing.excerpt}
              image={previewing.coverImageUrl}
              author={previewing.externalAuthor}
            />
          ) : (
            // Sanitised against an allow-list by the API when it was saved.
            <div className="article-prose" dangerouslySetInnerHTML={{ __html: previewing.content }} />
          )}
        </ModalShell>
      )}
    </>
  );
}
