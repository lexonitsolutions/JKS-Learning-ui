import { apiFetch, ApiError } from "@/lib/api/base-url";
import type { AccessKind, InterviewReport, InterviewType } from "./ai-api";

export interface AttemptAllowance {
  unlimited: boolean;
  total: number;
  used: number;
  remaining: number;
}

export interface AttemptRequest {
  id: string;
  userId: string;
  requestedAttempts: number;
  kind: AccessKind | null;
  message: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  grantedAttempts: number | null;
  reviewNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AttemptChange {
  id: string;
  previousTotal: number;
  newTotal: number;
  reason: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface InterviewOverview {
  durations: number[];
  allowance: AttemptAllowance;
  requests: AttemptRequest[];
  activeSessionId: string | null;
  /** The student paused it, so its clock is not running. */
  activePaused?: boolean;
  /** The server's natural voice is used up or nearly so: fetch the backup now. */
  prepareBackupVoice?: boolean;
}

export interface InterviewTurn {
  question: string;
  leadIn: string | null;
  answer: string;
}

export interface InterviewState {
  sessionId: string;
  status: "IN_PROGRESS" | "COMPLETED" | "INTERRUPTED";
  technology: string;
  experience: string;
  type: InterviewType;
  attemptNumber: number | null;
  durationMinutes: number | null;
  startedAt: string;
  deadlineAt: string | null;
  pausedAt?: string | null;
  serverNow: string;
  timeUp: boolean;
  turns: InterviewTurn[];
  pending: { question: string; leadIn: string | null } | null;
}

export interface NextQuestion {
  accepted?: boolean;
  done: boolean;
  question: string | null;
  leadIn: string | null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");
  const res = await apiFetch(`/ai-interviews${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    let message = "";
    try {
      const body = await res.json();
      message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message ?? "";
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message || `Request failed (${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

const send = <T>(path: string, body: unknown, method = "POST") =>
  request<T>(path, { method, body: JSON.stringify(body) });

export const fetchInterviewOverview = () => request<InterviewOverview>("/overview");

export const startTimedInterview = (input: {
  technology: string;
  experience: string;
  type: InterviewType;
  durationMinutes: number;
}) => send<{ sessionId: string; question: string }>("", input);

export const fetchInterviewState = (sessionId: string) => request<InterviewState>(`/${sessionId}/state`);

export const sendInterviewAnswer = (sessionId: string, answer: string, resumeText?: string) =>
  send<NextQuestion>(`/${sessionId}/answer`, { answer, resumeText });

export const retryNextQuestion = (sessionId: string, resumeText?: string) =>
  send<NextQuestion>(`/${sessionId}/next-question`, { resumeText });

/** Stops the clock; `resumeInterview` starts it again with the same time left. */
export const pauseInterview = (sessionId: string) => send<{ paused: boolean }>(`/${sessionId}/pause`, {});

export const resumeInterview = (sessionId: string) => send<{ paused: boolean }>(`/${sessionId}/resume`, {});

/** Ends an interview without any answer: no report, and the attempt is given back. */
export const cancelInterview = (sessionId: string) => send<{ ended: boolean }>(`/${sessionId}/cancel`, {});

export const finishInterview = (sessionId: string) => send<InterviewReport>(`/${sessionId}/complete`, {});

export async function extractInterviewResume(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<{ text: string; truncated: boolean }>("/resume/extract", { method: "POST", body: form });
}

export const requestInterviewAttempts = (requestedAttempts: number, message?: string, kind: AccessKind = "ACCESS") =>
  send<AttemptRequest>("/attempt-requests", { requestedAttempts, message, kind });

/* ── Administration ─────────────────────────────────────────────── */

type Student = { id: string; name: string; email: string };

export const fetchAttemptRequests = (status?: string) =>
  request<(AttemptRequest & { student: Student | null; allowance: AttemptAllowance })[]>(
    `/admin/attempt-requests${status ? `?status=${status}` : ""}`,
  );

export const reviewAttemptRequest = (
  id: string,
  input: { status: "APPROVED" | "REJECTED"; grantedAttempts?: number; reviewNote?: string },
) => send<AttemptRequest>(`/admin/attempt-requests/${id}`, input, "PATCH");

export const fetchInterviewSettings = () => request<{ defaultAttempts: number }>("/admin/settings");

export const saveInterviewSettings = (defaultAttempts: number) =>
  send<{ defaultAttempts: number }>("/admin/settings", { defaultAttempts }, "PATCH");

export const fetchAttemptAllowances = (search?: string) =>
  request<{ student: Student; allowance: AttemptAllowance }[]>(
    `/admin/attempts${search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`,
  );

export const fetchStudentAttempts = (studentId: string) =>
  request<{ student: Student; allowance: AttemptAllowance; changes: AttemptChange[]; requests: AttemptRequest[] }>(
    `/admin/attempts/${studentId}`,
  );

export const setStudentAttempts = (studentId: string, totalAttempts: number, reason?: string) =>
  send<AttemptAllowance>(`/admin/attempts/${studentId}`, { totalAttempts, reason }, "PATCH");
