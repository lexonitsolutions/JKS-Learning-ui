/**
 * Attempt limits shared by the AI mock interview and the AI resume maker. Both
 * backends expose the same routes and shapes, under different bases, so the
 * same admin and student screens can drive either.
 */
import { apiFetch, ApiError } from "@/lib/api/base-url";
import type { AccessKind } from "./ai-api";
import type { AttemptAllowance, AttemptChange, AttemptRequest } from "./interview-api";

type Student = { id: string; name: string; email: string };

export interface AttemptsApi {
  /** Words used on screen, e.g. "mock interview" / "AI resume". */
  noun: string;
  fetchAttemptRequests: (status?: string) => Promise<(AttemptRequest & { student: Student | null; allowance: AttemptAllowance })[]>;
  reviewAttemptRequest: (
    id: string,
    input: { status: "APPROVED" | "REJECTED"; grantedAttempts?: number; reviewNote?: string },
  ) => Promise<AttemptRequest>;
  fetchSettings: () => Promise<{ defaultAttempts: number }>;
  saveSettings: (defaultAttempts: number) => Promise<{ defaultAttempts: number }>;
  fetchAttemptAllowances: (search?: string) => Promise<{ student: Student; allowance: AttemptAllowance }[]>;
  fetchStudentAttempts: (
    studentId: string,
  ) => Promise<{ student: Student; allowance: AttemptAllowance; changes: AttemptChange[]; requests: AttemptRequest[] }>;
  setStudentAttempts: (studentId: string, totalAttempts: number, reason?: string) => Promise<AttemptAllowance>;
  requestAttempts: (requestedAttempts: number, message?: string, kind?: AccessKind) => Promise<AttemptRequest>;
}

function makeApi(base: string, noun: string): AttemptsApi {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (typeof init.body === "string") headers.set("Content-Type", "application/json");
    const res = await apiFetch(`${base}${path}`, { ...init, headers, cache: "no-store" });
    if (!res.ok) {
      let message = "";
      try {
        const body = await res.json();
        message = Array.isArray(body?.message) ? body.message.join(" ") : (body?.message ?? "");
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(message || `Request failed (${res.status}).`, res.status);
    }
    return (await res.json()) as T;
  }
  const send = <T>(path: string, body: unknown, method = "POST") => request<T>(path, { method, body: JSON.stringify(body) });

  return {
    noun,
    fetchAttemptRequests: (status) => request(`/admin/attempt-requests${status ? `?status=${status}` : ""}`),
    reviewAttemptRequest: (id, input) => send(`/admin/attempt-requests/${id}`, input, "PATCH"),
    fetchSettings: () => request("/admin/settings"),
    saveSettings: (defaultAttempts) => send("/admin/settings", { defaultAttempts }, "PATCH"),
    fetchAttemptAllowances: (search) =>
      request(`/admin/attempts${search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`),
    fetchStudentAttempts: (studentId) => request(`/admin/attempts/${studentId}`),
    setStudentAttempts: (studentId, totalAttempts, reason) => send(`/admin/attempts/${studentId}`, { totalAttempts, reason }, "PATCH"),
    requestAttempts: (requestedAttempts, message, kind = "ACCESS") => send("/attempt-requests", { requestedAttempts, message, kind }),
  };
}

export const INTERVIEW_ATTEMPTS_API = makeApi("/ai-interviews", "mock interview");
export const RESUME_ATTEMPTS_API = makeApi("/ai/resume-attempts", "AI resume");

export interface ResumeAttemptsOverview {
  allowance: AttemptAllowance;
  requests: AttemptRequest[];
}

export async function fetchResumeAttemptsOverview(): Promise<ResumeAttemptsOverview> {
  const res = await apiFetch("/ai/resume-attempts/overview", { cache: "no-store" });
  if (!res.ok) throw new ApiError(`Request failed (${res.status}).`, res.status);
  return (await res.json()) as ResumeAttemptsOverview;
}
