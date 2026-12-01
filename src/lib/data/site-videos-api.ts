import { API_BASE_URL, apiFetch, ApiError } from "@/lib/api/base-url";

export const VIDEO_PLACEMENTS = [
  { id: "HOME", label: "Homepage" },
  { id: "SUCCESS_STORIES", label: "Success Stories page" },
  { id: "MORE_LEARNERS", label: "Meet more of our learners" },
  { id: "COURSES", label: "Courses page" },
  { id: "ABOUT", label: "About page" },
  { id: "AI_INTERVIEW", label: "AI Mock Interview page" },
] as const;

export type VideoPlacement = (typeof VIDEO_PLACEMENTS)[number]["id"];

export interface SiteVideo {
  id: string;
  youtubeId: string;
  isShort: boolean;
  title: string;
  studentName: string | null;
  description: string | null;
  thumbnailUrl: string | null;
}

export interface AdminSiteVideo extends SiteVideo {
  placements: VideoPlacement[];
  published: boolean;
  sortOrder: number;
}

export interface SiteVideoInput {
  youtube: string;
  title: string;
  studentName?: string;
  description?: string;
  thumbnailUrl?: string;
  isShort?: boolean;
  published?: boolean;
  placements: VideoPlacement[];
}

export interface GoogleReviewsPayload {
  available: boolean;
  data: {
    placeName: string;
    rating: number | null;
    totalRatings: number | null;
    mapsUrl: string | null;
    reviews: {
      authorName: string;
      authorUrl: string | null;
      authorPhotoUrl: string | null;
      rating: number;
      text: string;
      publishedAt: string | null;
      relativeTime: string | null;
    }[];
  } | null;
}

export interface GoogleReviewsStatus {
  hasApiKey: boolean;
  hasPlaceId: boolean;
  available: boolean;
  placeName: string | null;
  reviewCount: number;
  error: string | null;
}

async function publicGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { signal });
  if (!res.ok) throw new Error(`Request failed (${res.status}).`);
  return (await res.json()) as T;
}

export const fetchSiteVideos = (placement: VideoPlacement, signal?: AbortSignal) =>
  publicGet<SiteVideo[]>(`/site-videos?placement=${placement}`, signal);

export const fetchGoogleReviews = (signal?: AbortSignal) => publicGet<GoogleReviewsPayload>("/google-reviews", signal);

async function admin<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const res = await apiFetch(`/admin${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    throw new ApiError(message || `Request failed (${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

export const adminListVideos = () => admin<AdminSiteVideo[]>("/site-videos");
export const adminSaveVideo = (id: string | null, input: SiteVideoInput) =>
  admin<AdminSiteVideo>(id ? `/site-videos/${id}` : "/site-videos", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(input),
  });
export const adminDeleteVideo = (id: string) => admin<{ deleted: boolean }>(`/site-videos/${id}`, { method: "DELETE" });
export const adminReorderVideos = (ids: string[]) =>
  admin<{ updated: number }>("/site-videos/reorder", { method: "POST", body: JSON.stringify({ ids }) });
export const adminGoogleReviewsStatus = () => admin<GoogleReviewsStatus>("/google-reviews/status");
