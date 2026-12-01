import { safeExternalUrl } from "@/lib/utils/safe-url";

/** The public key of JKS Learning's review widget on business.repu.ai. */
export const REPU_WIDGET_KEY = "1bd8d559fed2fddf";

export interface GoogleReview {
  id: string;
  author: string;
  photo: string | null;
  rating: number;
  text: string;
  ago: string;
}

/**
 * The Google reviews behind that widget (RepU returns the latest 30 that pass
 * the rating filter set in its dashboard).
 *
 * This is the address RepU's own widget script reads. RepU does not document it
 * as a public API, so it may change; callers get an empty list when it fails.
 */
export async function fetchRepuReviews(signal?: AbortSignal): Promise<GoogleReview[]> {
  try {
    const res = await fetch(`https://business.repu.ai/api/public/widgets/${REPU_WIDGET_KEY}/reviews`, { signal });
    if (!res.ok) return [];
    const body: unknown = await res.json();
    const rows = (body as { reviews?: unknown })?.reviews;
    if (!Array.isArray(rows)) return [];
    return rows.flatMap((raw, index) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const author = typeof r.author === "string" ? r.author.trim() : "";
      const rating = Number(r.rating);
      if (!author || !(rating >= 1 && rating <= 5)) return [];
      return [
        {
          id: `google-${index}`,
          author,
          photo: safeExternalUrl(typeof r.photo === "string" ? r.photo : null),
          rating: Math.round(rating),
          text: typeof r.text === "string" ? r.text.trim() : "",
          ago: typeof r.ago === "string" ? r.ago : "",
        },
      ];
    });
  } catch {
    return [];
  }
}
