import { apiFetch, ApiError } from "@/lib/api/base-url";
import type { InterviewReport } from "@/lib/data/ai-api";

export type SessionStatus = "IN_PROGRESS" | "COMPLETED" | "INTERRUPTED";

export interface InterviewStudent {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

export interface ResultRow {
  id: string;
  technology: string;
  experience: string;
  type: string;
  status: SessionStatus;
  startedAt: string;
  attemptNumber: number | null;
  student: InterviewStudent;
  overallScore: number | null;
  readinessVerdict: string | null;
}

export interface ResultDetail {
  id: string;
  student: InterviewStudent;
  session: {
    technology: string;
    experience: string;
    type: InterviewReport["session"]["type"];
    status: SessionStatus;
    startedAt: string;
    completedAt: string | null;
    attemptNumber: number | null;
    plannedMinutes: number | null;
    durationSeconds: number | null;
    questionsAsked: number;
    questionsAnswered: number;
    hasResume: boolean | null;
    unansweredQuestion: string | null;
  };
  report: {
    overallScore: number;
    readinessVerdict: string;
    categoryScores: Partial<InterviewReport["categoryScores"]> | null;
    strengths: string[] | null;
    weaknesses: string[] | null;
    recommendedTopics: string[] | null;
    improvementPlan: string[] | null;
    createdAt: string;
  } | null;
  answers: { order: number; topic: string | null; question: string; answer: string; score: number; feedback: string }[];
}

async function get<T>(path: string): Promise<T> {
  const res = await apiFetch(path, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    throw new ApiError(message || `Request failed (${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

export const listInterviewResults = (opts: { search?: string; status?: string; page?: number }) => {
  const q = new URLSearchParams();
  if (opts.search) q.set("search", opts.search);
  if (opts.status) q.set("status", opts.status);
  q.set("page", String(opts.page ?? 1));
  return get<{ items: ResultRow[]; total: number; page: number; totalPages: number }>(`/ai-interviews/admin/sessions?${q}`);
};

export const getInterviewResult = (sessionId: string) =>
  get<ResultDetail>(`/ai-interviews/admin/sessions/${encodeURIComponent(sessionId)}`);
