import { ExternalLink } from "lucide-react";
import { safeExternalUrl } from "@/lib/utils/safe-url";

interface Props {
  url: string;
  siteName?: string | null;
  title: string;
  description?: string | null;
  image?: string | null;
  author?: string | null;
}

/** Preview of an external blog. The article stays on its own site. */
export function LinkPreviewCard({ url, siteName, title, description, image, author }: Props) {
  const href = safeExternalUrl(url);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-surface-elevated">
      {image && (
        // Blog thumbnails live on external hosts, outside next/image's allow-list.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" referrerPolicy="no-referrer" loading="lazy" className="aspect-[16/8] w-full bg-slate-100 object-cover dark:bg-slate-800" />
      )}
      <div className="space-y-2 p-4 sm:p-5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-orange-600 dark:text-orange-400">
          Blogspot{siteName ? ` · ${siteName}` : ""}
        </p>
        <h3 className="text-base font-bold leading-snug text-slate-900 dark:text-white">{title}</h3>
        {author && <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">By {author}</p>}
        {description && <p className="line-clamp-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>}
        {href && (
          <>
            <p className="break-all text-[11px] text-slate-400">{href}</p>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5EFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1649CC]"
            >
              Read the original blog <ExternalLink className="h-4 w-4" />
            </a>
          </>
        )}
      </div>
    </div>
  );
}
