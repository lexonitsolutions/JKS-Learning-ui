import { apiFetch, ApiError } from "@/lib/api/base-url";

/** AI calls can take a few seconds - give them more room than a normal read. */
const AI_TIMEOUT_MS = 90_000;

async function aiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const res = await apiFetch(path, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!res.ok) {
    let message = "";
    try {
      const body = await res.json();
      message = Array.isArray(body?.message) ? body.message.join(", ") : body?.message ?? "";
    } catch {
      /* non-JSON error body */
    }
    if (res.status === 401) message = "Your session has expired. Please sign in again.";
    if (res.status === 403) message = message || "You do not have access to this feature.";
    throw new ApiError(message || `The AI service returned an error (${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

const post = <T>(path: string, body: unknown) =>
  aiRequest<T>(path, { method: "POST", body: JSON.stringify(body) });

/* ── Mock interview ─────────────────────────────────────────────────── */

export type InterviewType = "TECHNICAL" | "SCENARIO" | "HR" | "EXPERIENCE";

export interface InterviewSessionSummary {
  id: string;
  technology: string;
  experience: string;
  type: InterviewType;
  status: "IN_PROGRESS" | "COMPLETED" | "INTERRUPTED";
  startedAt: string;
  completedAt: string | null;
  attemptNumber?: number | null;
  durationMinutes?: number | null;
  deadlineAt?: string | null;
  pausedAt?: string | null;
  report?: { overallScore: number; readinessVerdict: string } | null;
}

export interface InterviewReport {
  overallScore: number;
  readinessVerdict: string;
  categoryScores: {
    technicalKnowledge: number;
    problemSolving: number;
    communication: number;
    answerQuality: number;
    confidence: number;
  };
  strengths: string[];
  weaknesses: string[];
  recommendedTopics: string[];
  improvementPlan: string[];
  studentName?: string;
  session: {
    technology: string;
    experience: string;
    type: InterviewType;
    startedAt: string;
    completedAt: string | null;
    attemptNumber?: number | null;
    plannedMinutes?: number | null;
    durationSeconds?: number | null;
    questionsAsked?: number;
    questionsAnswered?: number;
  };
  answers: { question: string; answer: string; score: number; feedback: string; order: number; topic?: string | null }[];
}

export const fetchInterviewReport = (sessionId: string) =>
  aiRequest<InterviewReport>(`/ai-interviews/${sessionId}/report`);

export const fetchMyInterviews = () => aiRequest<InterviewSessionSummary[]>("/ai-interviews/me");

export const fetchStudentInterviews = (studentUserId: string) =>
  aiRequest<InterviewSessionSummary[]>(`/ai-interviews/admin/student/${studentUserId}`);

/** Speech-to-text. Returns editable text only - nothing is submitted. */
export async function transcribeInterviewAudio(audio: Blob): Promise<string> {
  const form = new FormData();
  form.append("audio", audio, audio.type.includes("ogg") ? "answer.ogg" : "answer.webm");
  const res = await apiFetch("/ai-interviews/transcribe", { method: "POST", body: form });
  if (!res.ok) {
    let message = "";
    try {
      const body = await res.json();
      message = Array.isArray(body?.message) ? body.message.join(", ") : body?.message ?? "";
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message || "Could not transcribe the recording.", res.status);
  }
  const data = (await res.json()) as { text?: string };
  return data.text ?? "";
}

/* ── Admin-approved AI feature access ───────────────────────────────── */

export type AiFeature = "AI_MOCK_INTERVIEW" | "AI_RESUME_REVIEW";
export type AccessStatus = "NONE" | "PENDING" | "APPROVED" | "REJECTED";

/** PURCHASE is "Buy & use it": no course needed, still approved by an administrator. */
export type AccessKind = "ACCESS" | "PURCHASE";

export interface FeatureAccessState {
  feature: AiFeature;
  enrolled: boolean;
  status: AccessStatus;
  requestKind: AccessKind | null;
  canUse: boolean;
  reviewNote: string | null;
  requestedAt: string | null;
  message: string;
}

export interface FeatureAccessRequestRow {
  id: string;
  feature: AiFeature;
  status: Exclude<AccessStatus, "NONE">;
  kind: AccessKind | null;
  message: string | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  user: { id: string; name: string; email: string };
}

export const fetchMyFeatureAccess = () => aiRequest<FeatureAccessState[]>("/feature-access/me");

export const requestFeatureAccess = (feature: AiFeature, kind: AccessKind = "ACCESS") =>
  post<FeatureAccessState>("/feature-access/request", { feature, kind });

export const fetchFeatureAccessRequests = (status?: string) =>
  aiRequest<FeatureAccessRequestRow[]>(`/feature-access/admin${status ? `?status=${status}` : ""}`);

export const reviewFeatureAccessRequest = (
  id: string,
  status: "APPROVED" | "REJECTED",
  reviewNote?: string,
  /** Required when approving the mock interview. */
  attempts?: number,
) =>
  aiRequest<FeatureAccessRequestRow>(`/feature-access/admin/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status, reviewNote, attempts }),
  });

/* ── Resume ─────────────────────────────────────────────────────────── */

export interface ResumeAnalysis {
  atsScore: number;
  formattingScore: number;
  impactScore: number;
  keywordScore: number;
  jobMatchScore?: number;
  missingKeywords: string[];
  matchedKeywords: string[];
  strengths: string[];
  criticalFixes: string[];
  bulletEnhancements: {
    id: string;
    section: string;
    originalBullet: string;
    enhancedBullet: string;
    reason: string;
  }[];
}

export const analyzeResume = (resumeData: unknown, targetJobDescription?: string) =>
  post<ResumeAnalysis>("/ai/resume/analyze", { resumeData, targetJobDescription: targetJobDescription || undefined });

export type ResumeScores = Pick<ResumeAnalysis, "atsScore" | "formattingScore" | "impactScore" | "keywordScore" | "jobMatchScore">;

/** New scores after applying suggestions. Does not use an AI attempt. */
export const rescoreResume = (input: {
  resumeData: unknown;
  targetJobDescription?: string;
  previous: ResumeScores;
  appliedChanges: { original: string; enhanced: string }[];
}) => post<ResumeScores>("/ai/resume/rescore", { ...input, targetJobDescription: input.targetJobDescription || undefined });

export const enhanceResumeBullet = (input: {
  originalBullet: string;
  roleOrProjectContext?: string;
  targetSkill?: string;
}) => post<{ enhancedBullet: string; explanation: string }>("/ai/resume/enhance-bullet", input);

/* ── Course copilot ─────────────────────────────────────────────────── */

export interface CopilotAnswer {
  answer: string;
  foundInCourseMaterial: boolean;
  citations: { title: string; sourceType: string; snippet: string }[];
}

export const askCourseCopilot = (input: {
  question: string;
  courseId: string;
  lessonId?: string;
  conversationHistory?: { role: "user" | "assistant"; content: string }[];
}) => post<CopilotAnswer>("/ai/course-copilot/ask", input);

/* ── Staff AI tools ─────────────────────────────────────────────────── */

export interface GeneratedQuestion {
  id: string;
  type: "MCQ" | "SHORT_ANSWER" | "CODING";
  question: string;
  marks: number;
  options?: string[];
  correctAnswer?: string;
  explanation: string;
  expectedConcepts?: string[];
  /* Coding questions */
  language?: string;
  starterCode?: string;
  instructions?: string;
  testCases?: { input: string; expectedOutput: string; hidden?: boolean }[];
  /** Kept for grading and reviewers; never sent to students. */
  referenceSolution?: string;
}

export const generateQuizQuestions = (input: {
  courseTitle: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  mcqCount: number;
  /** Medium-length written answers (previously labelled "Short"). */
  mediumCount: number;
  codingCount: number;
  codingLanguage?: string;
}) =>
  post<{ questions: GeneratedQuestion[]; warnings?: string[] }>("/admin/ai/quiz/generate", {
    ...input,
    totalQuestions: input.mcqCount + input.mediumCount + input.codingCount,
  });

export interface GeneratedQuizItem {
  id: string;
  type: "MCQ";
  prompt: string;
  choices: string[];
  multipleAnswers: boolean;
  correctIndex: number;
  correctIndices: number[];
  correctAnswer: string;
  correctAnswers: string[];
  explanation: string;
  marks: number;
}

export const generateAssessmentQuiz = (input: {
  courseTitle: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  singleChoiceCount: number;
  multipleAnswersCount: number;
}) =>
  post<{
    courseTitle: string;
    topic: string;
    difficulty: string;
    questions: GeneratedQuizItem[];
    warnings?: string[];
  }>("/admin/ai/quiz/generate-quiz", input);

export interface GeneratedCurriculum {
  courseTitle: string;
  targetAudience: string;
  durationWeeks: number;
  modules: {
    title: string;
    description: string;
    lessons: { title: string; contentType: string; durationMinutes: number }[];
  }[];
}

export const generateCurriculum = (input: { courseTitle: string; targetAudience: string; durationWeeks: number }) =>
  post<GeneratedCurriculum>("/admin/ai/curriculum/generate", input);

export interface AiModelUsage {
  model: string;
  usedFor: string;
  used: number | null;
  /** Null when the service does not report a limit. */
  limit: number | null;
  remaining: number | null;
  refreshAt: string | null;
  oneBackEveryMinutes?: number;
  note?: string;
  error?: string;
}

export interface AiServiceStatus {
  provider: string;
  name?: string;
  status: string;
  latencyMs: number;
  model?: string;
  error?: string | null;
  errorCode?: number;
  /** Paid credits in US dollars. */
  credits?: { used: number; remaining: number };
  models?: AiModelUsage[];
}

export interface AiHealth {
  timestamp: string;
  overallStatus: "OPERATIONAL" | "DEGRADED";
  providers: AiServiceStatus[];
}

export const fetchAiHealth = () => aiRequest<AiHealth>("/admin/ai/health");

export interface AiUsage {
  requestsToday: number;
  requestsThisMonth: number;
  failedRequests: number;
  errorRatePercent: number;
  fallbackUsageCount: number;
  fallbackRatePercent: number;
  totalTokensThisMonth: number;
  averageLatencyMs: number;
  featureBreakdown: { feature: string; count: number }[];
}

export const fetchAiUsage = () => aiRequest<AiUsage>("/admin/ai/usage");
