"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Eye, Link2, Loader2, Newspaper, Pencil, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { fetchBlogCategories, type BlogArticle, type BlogStatus } from "@/lib/data/blog-api";
import {
  deleteMyBlog,
  fetchMyBlogs,
  previewMyBlogLink,
  saveMyBlogLink,
  submitMyBlog,
  withdrawMyBlog,
} from "@/lib/data/my-blog-api";
import { BlogLinkForm } from "@/components/blog/link-form";
import { BlogStatusBadge } from "@/components/blog/status-badge";
import { StudentBlogEditor } from "@/components/blog/student-editor";
import { LinkPreviewCard } from "@/components/blog/link-preview-card";
import { ModalShell } from "@/components/admin/question-templates/modal-shell";

type Tab = "ALL" | "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "PUBLISHED";

const TABS: { id: Tab; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "DRAFT", label: "My Drafts" },
  { id: "PENDING_APPROVAL", label: "Pending Approval" },
  { id: "APPROVED", label: "Approved Blogs" },
  { id: "REJECTED", label: "Rejected Blogs" },
  { id: "PUBLISHED", label: "Published Blogs" },
];

/** "Approved" covers everything an administrator has accepted, published or not. */
const inTab = (b: BlogArticle, tab: Tab) =>
  tab === "ALL" ? true : tab === "APPROVED" ? Boolean(b.approvedAt) || b.status === "APPROVED" : b.status === tab;

const day = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const ACTION =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-surface-hover";

export default function StudentBlogPage() {
  const [blogs, setBlogs] = useState<BlogArticle[] | null>(null);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [tab, setTab] = useState<Tab>("ALL");
  /** undefined: list. null: new article. */
  const [editing, setEditing] = useState<BlogArticle | null | undefined>(undefined);
  const [linking, setLinking] = useState<BlogArticle | null | undefined>(undefined);
  const [viewing, setViewing] = useState<BlogArticle | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setBlogs(await fetchMyBlogs());
    } catch (e) {
      setBlogs((b) => b ?? []);
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load();
    void fetchBlogCategories().then((c) => setCategories(c ?? []));
  }, [load]);

  const run = async (id: string, action: () => Promise<unknown>, done: string) => {
    setBusy(id);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(done);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      await load();
      setBusy(null);
    }
  };

  if (editing !== undefined) {
    return (
      <>
        <DashboardTopbar title={editing ? "Edit blog" : "Create blog"} subtitle="Drafts are private until you submit them." />
        <div className="flex-1 p-4 pt-3 sm:p-6 lg:p-8">
          <StudentBlogEditor
            article={editing}
            categories={categories}
            onClose={() => {
              setEditing(undefined);
              void load();
            }}
            onSubmitted={() => {
              setEditing(undefined);
              setNotice("Submitted for approval.");
              setTab("PENDING_APPROVAL");
              void load();
            }}
          />
        </div>
      </>
    );
  }

  const shown = (blogs ?? []).filter((b) => inTab(b, tab));

  return (
    <>
      <DashboardTopbar title="My Blogs" subtitle="Write, share your Blogspot posts and track approvals." />
      <div className="flex-1 space-y-4 p-4 pt-3 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditing(null)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E5EFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1649CC]">
              <Plus className="h-4 w-4" /> Create Blog
            </button>
            <button type="button" onClick={() => setLinking(null)} className={`${ACTION} !rounded-xl !px-4 !py-2 !text-sm`}>
              <Link2 className="h-4 w-4" /> Upload Blog Link
            </button>
          </div>
          <Link href="/blog" className="text-sm font-semibold text-[#1A52E0] hover:underline dark:text-blue-300">
            Visit the public blog
          </Link>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Blog status">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                tab === t.id ? "bg-[#1E5EFF] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-surface-elevated dark:text-slate-300 dark:ring-slate-700"
              }`}
            >
              {t.label} <span className="opacity-70">{(blogs ?? []).filter((b) => inTab(b, t.id)).length}</span>
            </button>
          ))}
        </div>

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</p>}

        {blogs === null ? (
          <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading your blogs…</p>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
            <Newspaper className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-800 dark:text-slate-100">Nothing here yet</p>
            <p className="mt-1 text-xs text-slate-500">Create a blog or add a link to one you have published on Blogspot.</p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((b) => {
              const status = b.status as BlogStatus;
              const editable = status === "DRAFT" || status === "REJECTED";
              const isLink = b.kind === "EXTERNAL_LINK";
              return (
                <li key={b.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-surface-secondary">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <BlogStatusBadge status={status} />
                      <span className="text-[11px] font-semibold text-slate-400">{isLink ? "Blogspot link" : "Article"}</span>
                    </div>
                    <h3 className="line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">{b.title}</h3>
                    {b.excerpt && <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{b.excerpt}</p>}
                    <p className="text-[11px] text-slate-400">
                      {[
                        b.submittedAt && `Submitted ${day(b.submittedAt)}`,
                        b.approvedAt && `Approved ${day(b.approvedAt)}`,
                        !b.submittedAt && `Edited ${day(b.updatedAt)}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {status === "REJECTED" && b.rejectionReason && (
                      <p className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                        <b>Reason:</b> {b.rejectionReason}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {editable && (
                      <>
                        <button type="button" className={ACTION} onClick={() => (isLink ? setLinking(b) : setEditing(b))}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button type="button" className={ACTION} disabled={busy === b.id} onClick={() => run(b.id, () => submitMyBlog(b.id), "Submitted for approval.")}>
                          <Send className="h-3.5 w-3.5" /> {status === "REJECTED" ? "Resubmit" : "Submit"}
                        </button>
                        <button type="button" className={`${ACTION} !text-rose-600`} disabled={busy === b.id} onClick={() => window.confirm(`Delete "${b.title}"?`) && run(b.id, () => deleteMyBlog(b.id), "Deleted.")}>
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </>
                    )}
                    {status === "PENDING_APPROVAL" && (
                      <button type="button" className={ACTION} disabled={busy === b.id} onClick={() => run(b.id, () => withdrawMyBlog(b.id), "Moved back to drafts.")}>
                        <Undo2 className="h-3.5 w-3.5" /> Withdraw
                      </button>
                    )}
                    {!editable && (
                      <button type="button" className={ACTION} onClick={() => setViewing(b)}>
                        <Eye className="h-3.5 w-3.5" /> Preview
                      </button>
                    )}
                    {status === "PUBLISHED" && (
                      <Link href={`/blog/${b.slug}`} target="_blank" className={ACTION}>
                        <ExternalLink className="h-3.5 w-3.5" /> View live
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {linking !== undefined && (
        <BlogLinkForm
          title={linking ? "Edit blog link" : "Upload blog link"}
          initial={
            linking
              ? { url: linking.externalUrl ?? "", title: linking.title, excerpt: linking.excerpt ?? "", categoryId: linking.categoryId ?? "" }
              : undefined
          }
          categories={categories}
          preview={previewMyBlogLink}
          submitLabel="Submit for approval"
          save={async (input, andSubmit) => {
            const saved = await saveMyBlogLink(linking?.id ?? null, input);
            // If submitting fails, the link is already safely saved as a draft.
            if (andSubmit) {
              await submitMyBlog(saved.id).catch((e) => setError(`Saved as a draft. ${errMsg(e)}`));
            }
            setNotice(andSubmit ? "Submitted for approval." : "Draft saved.");
            await load();
          }}
          onClose={() => setLinking(undefined)}
        />
      )}

      {viewing && (
        <ModalShell title={viewing.title} onClose={() => setViewing(null)} width="max-w-3xl">
          {viewing.kind === "EXTERNAL_LINK" ? (
            <LinkPreviewCard
              url={viewing.externalUrl ?? ""}
              siteName={viewing.externalSiteName}
              title={viewing.title}
              description={viewing.excerpt}
              image={viewing.coverImageUrl}
              author={viewing.externalAuthor}
            />
          ) : (
            // Sanitised against an allow-list by the API when it was saved.
            <div className="article-prose" dangerouslySetInnerHTML={{ __html: viewing.content }} />
          )}
        </ModalShell>
      )}
    </>
  );
}
