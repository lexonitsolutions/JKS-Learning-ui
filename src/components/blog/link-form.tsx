"use client";

import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { LinkInput, LinkPreview } from "@/lib/data/my-blog-api";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";
import { LinkPreviewCard } from "./link-preview-card";

interface Props {
  title: string;
  initial?: LinkInput;
  categories: { id: string; name: string }[];
  preview: (url: string) => Promise<LinkPreview>;
  /** Saves; `andSubmit` is true when the primary submit button was used. */
  save: (input: LinkInput, andSubmit: boolean) => Promise<void>;
  submitLabel: string;
  onClose: () => void;
}

const LABEL = "block text-xs font-semibold text-slate-600 dark:text-slate-300";

/** Paste a Blogspot link, check its preview, then save it. */
export function BlogLinkForm({ title, initial, categories, preview, save, submitLabel, onClose }: Props) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [heading, setHeading] = useState(initial?.title ?? "");
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [data, setData] = useState<LinkPreview | null>(null);
  const [busy, setBusy] = useState<"preview" | "draft" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

  const check = async () => {
    setBusy("preview");
    setError(null);
    setData(null);
    try {
      const p = await preview(url.trim());
      setData(p);
      setHeading((h) => h || p.title);
      setExcerpt((x) => x || (p.description ?? ""));
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(null);
    }
  };

  const submit = async (andSubmit: boolean) => {
    setBusy(andSubmit ? "submit" : "draft");
    setError(null);
    try {
      await save(
        { url: data?.url ?? url.trim(), title: heading.trim() || undefined, excerpt: excerpt.trim() || undefined, categoryId: categoryId || undefined },
        andSubmit,
      );
      onClose();
    } catch (e) {
      setError(message(e));
      setBusy(null);
    }
  };

  return (
    <ModalShell
      title={title}
      subtitle="Only the preview is shown here. Readers open the full article on Blogspot."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={TPL_BTN_GHOST}>Cancel</button>
          <button type="button" onClick={() => submit(false)} disabled={!data || !!busy} className={TPL_BTN_GHOST}>
            {busy === "draft" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save as draft
          </button>
          <button type="button" onClick={() => submit(true)} disabled={!data || !!busy} className={TPL_BTN}>
            {busy === "submit" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {submitLabel}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className={`${LABEL} flex-1`}>
            Blogspot URL
            <input
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setData(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && url.trim() && void check()}
              placeholder="https://yourname.blogspot.com/2026/01/post.html"
              className={`${TPL_INPUT} mt-1`}
            />
          </label>
          <button type="button" onClick={check} disabled={!url.trim() || !!busy} className={TPL_BTN}>
            {busy === "preview" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />} Preview
          </button>
        </div>
        {error && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        {data && (
          <>
            <label className={LABEL}>
              Title
              <input value={heading} maxLength={160} onChange={(e) => setHeading(e.target.value)} className={`${TPL_INPUT} mt-1`} />
            </label>
            <label className={LABEL}>
              Short description
              <textarea rows={2} value={excerpt} maxLength={400} onChange={(e) => setExcerpt(e.target.value)} className={`${TPL_INPUT} mt-1`} />
            </label>
            <label className={LABEL}>
              Category
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${TPL_INPUT} mt-1`}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <LinkPreviewCard {...data} title={heading || data.title} description={excerpt || data.description} />
          </>
        )}
      </div>
    </ModalShell>
  );
}
