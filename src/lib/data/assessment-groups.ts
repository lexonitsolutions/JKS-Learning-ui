/**
 * Every student assignment is its own record, so the same assessment appears
 * once per student. These helpers fold those records into one row per
 * assessment: same title within the same course (the rule the backend uses to
 * stop duplicate assignments).
 */
import type { IndividualTask } from "./tasks-api";

export type AttemptStatus = "PENDING" | "SUBMITTED" | "COMPLETED" | "FAILED";

export function attemptStatus(task: Pick<IndividualTask, "status" | "submission">): AttemptStatus {
  const raw = String(task.status || "").trim().toUpperCase();
  if (raw === "COMPLETED" || raw === "REVIEWED") return "COMPLETED";
  if (raw === "FAILED") return "FAILED";
  if (raw === "RETRY_AVAILABLE") return "PENDING";
  if (raw === "SUBMITTED" || task.submission?.submittedAt) return "SUBMITTED";
  return "PENDING";
}

/** True once the student has handed work in, whether or not it is graded yet. */
export const hasSubmitted = (task: IndividualTask) => attemptStatus(task) !== "PENDING";

const TYPE_NAMES: Record<string, string> = {
  MCQ: "MCQ",
  SHORT_ANSWER: "Short answer",
  LONG_ANSWER: "Long answer",
  CODING: "Coding",
  FILE_UPLOAD: "File upload",
};

export function assessmentTypeLabel(tasks: IndividualTask[]): string {
  const types = new Set<string>();
  tasks.forEach((t) => (t.questions ?? []).forEach((q) => q?.type && types.add(String(q.type).toUpperCase())));
  if (types.size === 0) return "Assignment";
  if (types.size > 1) return "Mixed";
  const only = Array.from(types)[0];
  return TYPE_NAMES[only] ?? only;
}

export function assessmentKey(task: Pick<IndividualTask, "title" | "courseId" | "courseTitle">): string {
  const course = (task.courseTitle || task.courseId || "").trim().toLowerCase();
  return `${course}::${(task.title || "").trim().toLowerCase()}`;
}

const studentKey = (t: IndividualTask) => (t.assignedStudentEmail || t.assignedStudentId || t.id).trim().toLowerCase();

export type GroupStatus = "NOT_STARTED" | "IN_PROGRESS" | "NEEDS_REVIEW" | "COMPLETED";

export interface AssessmentGroup {
  key: string;
  title: string;
  courseTitle: string;
  type: string;
  tasks: IndividualTask[];
  assigned: number;
  completed: number;
  pending: number;
  awaitingReview: number;
  failed: number;
  overdue: number;
  completionPercent: number;
  averageScore: number | null;
  createdAt: string;
  status: GroupStatus;
}

export function groupAssessments(tasks: IndividualTask[], now: Date = new Date()): AssessmentGroup[] {
  const buckets = new Map<string, IndividualTask[]>();
  for (const t of tasks) {
    const key = assessmentKey(t);
    const list = buckets.get(key);
    if (list) list.push(t);
    else buckets.set(key, [t]);
  }

  return Array.from(buckets.entries())
    .map(([key, rows]) => {
      // Counts are per student: if one was assigned twice, a submitted record
      // wins, otherwise the newest.
      const perStudent = new Map<string, IndividualTask>();
      const newestFirst = [...rows].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      for (const t of newestFirst) {
        const k = studentKey(t);
        const held = perStudent.get(k);
        if (!held || (!hasSubmitted(held) && hasSubmitted(t))) perStudent.set(k, t);
      }
      const latest = Array.from(perStudent.values());
      const assigned = latest.length;
      const completed = latest.filter(hasSubmitted).length;
      const awaitingReview = latest.filter((t) => attemptStatus(t) === "SUBMITTED").length;
      const failed = latest.filter((t) => attemptStatus(t) === "FAILED").length;
      const overdue = latest.filter((t) => !hasSubmitted(t) && t.dueDate && new Date(t.dueDate) < now).length;
      const scores = latest.map((t) => t.submission?.score).filter((s): s is number => typeof s === "number");
      const pending = assigned - completed;

      const status: GroupStatus =
        awaitingReview > 0 ? "NEEDS_REVIEW" : pending === 0 ? "COMPLETED" : completed === 0 ? "NOT_STARTED" : "IN_PROGRESS";

      return {
        key,
        title: newestFirst[0].title,
        courseTitle: newestFirst.find((t) => t.courseTitle)?.courseTitle || "General Track",
        type: assessmentTypeLabel(rows),
        tasks: newestFirst,
        assigned,
        completed,
        pending,
        awaitingReview,
        failed,
        overdue,
        completionPercent: assigned ? Math.round((completed / assigned) * 100) : 0,
        averageScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        createdAt: newestFirst[newestFirst.length - 1].createdAt,
        status,
      };
    })
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}
