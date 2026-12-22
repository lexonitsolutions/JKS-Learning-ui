import { apiFetch, ApiError } from "@/lib/api/base-url";
import type { Workbook } from "@/lib/sheet/model";

export interface TrackerSummary {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  entries: number;
  completed: number;
  hours: number;
  lastEntryDate: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface Tracker {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  student: { id: string; name: string; email: string };
  workbook: Workbook;
  revision: number;
  updatedAt: string | null;
  updatedByName: string | null;
}

/** Who is looking: the student themselves, or an administrator at one student. */
export type TrackerScope = { kind: "me" } | { kind: "admin"; studentId: string };

const base = (scope: TrackerScope) => (scope.kind === "me" ? "/tracker/me" : `/tracker/admin/students/${scope.studentId}`);

async function failure(res: Response) {
  let message = "";
  try {
    const body = await res.json();
    message = Array.isArray(body?.message) ? body.message.join(" ") : (body?.message ?? "");
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(message || `Request failed (${res.status}).`, res.status);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const res = await apiFetch(path, { ...init, headers, cache: "no-store" });
  if (!res.ok) throw await failure(res);
  return (await res.json()) as T;
}

export const listTrackers = (scope: TrackerScope) => request<TrackerSummary[]>(base(scope));

export const fetchTracker = (scope: TrackerScope, enrollmentId: string) =>
  request<Tracker>(`${base(scope)}/${enrollmentId}`);

export const saveTracker = (
  scope: TrackerScope,
  enrollmentId: string,
  body: { revision: number; workbook: Workbook },
) => request<Tracker>(`${base(scope)}/${enrollmentId}`, { method: "PUT", body: JSON.stringify(body) });

export interface ExportFilters {
  from?: string;
  to?: string;
  status?: string;
  courseId?: string;
  studentIds?: string;
}

async function download(path: string, filters: Record<string, string | undefined>, fileName: string) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => v && query.set(k, v));
  const qs = query.toString();
  const res = await apiFetch(`${path}${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  if (!res.ok) throw await failure(res);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "tracker"}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** One course for the viewed student. */
export const exportTracker = (scope: TrackerScope, enrollmentId: string, filters: ExportFilters, fileName: string) =>
  scope.kind === "me"
    ? download(`${base(scope)}/${enrollmentId}/export`, { ...filters }, fileName)
    : download(`${base(scope)}/export`, { ...filters, enrollmentId }, fileName);

/** Admin: all courses of one student. */
export const exportStudentTrackers = (studentId: string, filters: ExportFilters, fileName: string) =>
  download(`/tracker/admin/students/${studentId}/export`, { ...filters }, fileName);

/** Admin: many students in one workbook. */
export const exportAllTrackers = (filters: ExportFilters) =>
  download("/tracker/admin/export", { ...filters }, "student-trackers");

export interface TrackerProgressMetrics {
  score: number;
  grade: "Excellent" | "Good" | "Fair" | "Needs attention" | "Not started";
  entries: number;
  completed: number;
  inProgress: number;
  pending: number;
  hours: number;
  activeDays14: number;
  activeDays7: number;
  streak: number;
  lastEntryDate: string | null;
  daysSinceLastEntry: number | null;
  parts: { completion: number; consistency: number; recency: number; effort: number };
  activity: { date: string; entries: number; hours: number }[];
}

export interface TrackerCourseProgress {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  revision: number;
  updatedAt: string | null;
  metrics: TrackerProgressMetrics;
  insight: { summary: string; strengths: string[]; focus: string[]; generatedAt: string; revision: number } | null;
  insightStale: boolean;
}

export interface TrackerInsights {
  overallScore: number;
  courses: TrackerCourseProgress[];
}

/** Progress score worked out from the tracker sheets, with an AI review. */
export const fetchTrackerInsights = (scope: TrackerScope) => request<TrackerInsights>(`${base(scope)}/insights`);
