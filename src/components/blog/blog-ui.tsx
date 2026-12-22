import Link from "next/link";
import { TiltCard } from "@/components/interactions/tilt-card";
import { Clock, ExternalLink } from "lucide-react";
import type { BlogCard } from "@/lib/data/blog-api";

export function formatPostDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

/** Cover with a graceful, on-brand fallback when an article has no (or a missing) image. */
export function Cover({ post, className = "", priority = false }: { post: BlogCard; className?: string; priority?: boolean }) {
  if (post.coverImageUrl) {
    return (
      // Cover images come from arbitrary https hosts, outside next/image's allow-list.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={post.coverImageUrl}
        data-kind={post.kind ?? "ARTICLE"}
        alt={post.coverImageAlt || ""}
        loading={priority ? "eager" : "lazy"}
        referrerPolicy="no-referrer"
        className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] ${className}`}
      />
    );
  }
  return (
    <div aria-hidden className={`flex h-full w-full items-end bg-gradient-to-br from-[#0B1F3A] via-[#12315a] to-[#1E5EFF] p-5 ${className}`}>
      <span className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">{post.category?.name ?? "JKS Learning"}</span>
    </div>
  );
}

export function Meta({ post }: { post: BlogCard }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#696969] dark:text-slate-400">
      {post.authorName && <span className="font-semibold text-[#222222] dark:text-slate-200">{post.authorName}</span>}
      {post.publishedAt && <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>}
      {post.kind === "EXTERNAL_LINK" ? (
        <span className="inline-flex items-center gap-1 font-semibold text-orange-600 dark:text-orange-400">
          <ExternalLink className="h-3 w-3" /> Blogspot
        </span>
      ) : (
        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {post.readingMinutes} min read</span>
      )}
    </p>
  );
}

export function CategoryLabel({ post }: { post: BlogCard }) {
  if (!post.category) return null;
  return (
    <Link
      href={`/blog?category=${post.category.slug}`}
      className="relative z-10 inline-flex rounded-full bg-[#1E5EFF]/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#1A52E0] hover:bg-[#1E5EFF]/20 dark:bg-[#1E5EFF]/20 dark:text-blue-300"
    >
      {post.category.name}
    </Link>
  );
}

export function BlogCardView({ post }: { post: BlogCard }) {
  return (
    <TiltCard className="h-full" rounded="rounded-3xl">
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-[0_10px_40px_-28px_rgba(11,31,58,0.35)] transition-shadow duration-300 hover:shadow-[0_24px_60px_-28px_rgba(30,94,255,0.4)] dark:border-slate-800 dark:bg-surface-elevated">
      <div className="aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-800">
        <div className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.06]">
          <Cover post={post} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <CategoryLabel post={post} />
        <h3 className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-[#0B1F3A] dark:text-white">
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {post.title}
          </Link>
        </h3>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#696969] dark:text-slate-400">{post.excerpt}</p>}
        {post.tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((t) => (
              <span key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">#{t}</span>
            ))}
          </div>
        ) : null}
        <div className="mt-auto pt-4">
          <Meta post={post} />
        </div>
      </div>
    </article>
    </TiltCard>
  );
}
