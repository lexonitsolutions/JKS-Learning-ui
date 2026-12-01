"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Save, Send } from "lucide-react";
import { ImageUploadField } from "@/components/common/image-upload-field";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import type { BlogArticle } from "@/lib/data/blog-api";
import { saveMyBlog, submitMyBlog } from "@/lib/data/my-blog-api";
import { TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

interface Props {
  article: BlogArticle | null;
  categories: { id: string; name: string }[];
  onClose: () => void;
  onSubmitted: () => void;
}

const LABEL = "block text-xs font-semibold text-slate-700 dark:text-slate-200";

export function StudentBlogEditor({ article, categories, onClose, onSubmitted }: Props) {
  const [id, setId] = useState(article?.id ?? null);
  const [title, setTitle] = useState(article?.title ?? "");
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [content, setContent] = useState(article?.content ?? "");
  const [cover, setCover] = useState(article?.coverImageUrl ?? "");
  const [categoryId, setCategoryId] = useState(article?.categoryId ?? "");
  const [tags, setTags] = useState(article?.tags.join(", ") ?? "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"save" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const touch =
    (setter: (v: string) => void) =>
    (value: string) => {
      setter(value);
      setDirty(true);
      setSaved(false);
    };

  const persist = async () => {
    if (title.trim().length < 3) throw new Error("Enter a title (at least 3 characters).");
    const result = await saveMyBlog(id, {
      title: title.trim(),
      excerpt: excerpt.trim() || undefined,
      content,
      coverImageUrl: cover.trim() || undefined,
      categoryId: categoryId || undefined,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    setId(result.id);
    setDirty(false);
    return result;
  };

  const run = async (kind: "save" | "submit") => {
    setBusy(kind);
    setError(null);
    try {
      const result = await persist();
      if (kind === "submit") {
        await submitMyBlog(result.id);
        onSubmitted();
        return;
      }
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your blog.");
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
    onClose();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={close} className={TPL_BTN_GHOST}>
          <ArrowLeft className="h-3.5 w-3.5" /> My blogs
        </button>
        <div className="flex items-center gap-2">
          {saved && <span role="status" className="text-xs font-semibold text-emerald-600">Draft saved</span>}
          <button type="button" onClick={() => run("save")} disabled={!!busy} className={TPL_BTN_GHOST}>
            {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save draft
          </button>
          <button type="button" onClick={() => run("submit")} disabled={!!busy} className={TPL_BTN}>
            {busy === "submit" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Submit for approval
          </button>
        </div>
      </div>

      {article?.status === "REJECTED" && article.rejectionReason && (
        <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          <b>Reviewer note:</b> {article.rejectionReason}
        </p>
      )}
      {error && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-surface-secondary sm:p-5">
        <label className={LABEL}>
          Title
          <input value={title} maxLength={160} onChange={(e) => touch(setTitle)(e.target.value)} className={`${TPL_INPUT} mt-1 !text-sm`} />
        </label>
        <label className={LABEL}>
          Short summary
          <textarea rows={2} value={excerpt} maxLength={400} onChange={(e) => touch(setExcerpt)(e.target.value)} className={`${TPL_INPUT} mt-1`} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            Category
            <select value={categoryId} onChange={(e) => touch(setCategoryId)(e.target.value)} className={`${TPL_INPUT} mt-1`}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Tags (comma separated)
            <input value={tags} onChange={(e) => touch(setTags)(e.target.value)} className={`${TPL_INPUT} mt-1`} />
          </label>
        </div>
        <ImageUploadField label="Cover image" value={cover} onChange={(url) => touch(setCover)(url)} onRemove={() => touch(setCover)("")} />
        <div>
          <p className={`${LABEL} mb-1`}>Content</p>
          <RichTextEditor value={content} onChange={touch(setContent)} />
        </div>
      </div>
    </div>
  );
}
