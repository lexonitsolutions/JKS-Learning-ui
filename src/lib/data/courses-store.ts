"use client";

import { useSyncExternalStore, useEffect, useMemo } from "react";
import { apiUrl, apiFetch } from "@/lib/api/base-url";
import type { Track } from "./courses";
import { mapBackendTrack } from "./courses-api";
import { fetchStudentEnrollments, getClientSessionEmail } from "./enrollments-api";

export type VideoSourceType = "upload" | "url" | "gdrive" | "onedrive";

export interface VideoInterviewQuestion {
  id: string;
  question: string;
  answer?: string;
  tags?: string;
}

export interface VideoTask {
  title: string;
  description: string;
  instructions?: string;
  submissionType?: "text" | "file" | "link";
  points?: number;
  requiredFiles?: string;
  completed?: boolean;
  submittedAt?: string;
  submissionContent?: string;
  submissionFileUrl?: string;
}

export interface VideoItem {
  id: string;
  title: string;
  durationSeconds: number;
  durationFormatted: string;
  videoType: VideoSourceType;
  videoUrl: string; // Blob URL, MP4 link, or YouTube / Vimeo private/unlisted embed URL
  order: number;
  isFreeDemo?: boolean;
  /** The server left the video link out: this person has not enrolled. */
  isLocked?: boolean;
  completed?: boolean;
  notes?: string;
  interviewQuestions?: VideoInterviewQuestion[];
  task?: VideoTask;
  assignment?: SectionAssignment;
}

export interface SubSection {
  id: string;
  title: string;
  order: number;
  description?: string;
  videos: VideoItem[];
}

export interface SectionAssignment {
  id: string;
  title: string;
  description: string;
  type: "MCQ" | "Short Answer" | "Long Answer" | "Coding Challenge" | "File Upload" | string;
  minPassingScore: number;
  modelAnswer?: string;
  questions?: {
    id?: string;
    prompt: string;
    choices?: string[];
    correctIndex?: number;
    correctIndices?: number[];
    modelAnswer?: string;
    keywords?: string;
    type?: "MCQ" | "Short Answer" | "Long Answer" | "Coding Challenge" | "File Upload" | string;
    language?: string;
    starterCode?: string;
    testCases?: string;
    /** Automated tests: `input` goes to stdin, `output` is the expected stdout. Hidden ones are grading-only. */
    structuredTestCases?: { input: string; output: string; isHidden?: boolean }[];
    /** What the student must complete (coding questions). */
    instructions?: string;
    solutionCode?: string;
    fileTypes?: string;
    maxFileSizeMb?: number;
    checklist?: string;
    rubric?: string;
    minWords?: number;
    maxPoints?: number;
    explanation?: string;
    guidance?: string;
  }[];
  submissionCriteria?: string[];
  completed?: boolean;
  score?: number;
  submittedAt?: string;
}

export function canonicalizeAssessmentType(raw?: string): string {
  if (!raw) return "Short Answer Question";
  const s = raw.toLowerCase().trim().replace(/[-_]+/g, " ");
  if (
    s.includes("multi select") ||
    s.includes("multiple select") ||
    s.includes("multi choice") ||
    s.includes("multiple choice (multiple") ||
    s.includes("select all") ||
    s.includes("checkbox")
  ) {
    return "Multiple Select (Multi-Choice)";
  }
  if (
    s.includes("mcq") ||
    s.includes("choice") ||
    s.includes("choose") ||
    s.includes("option") ||
    s.includes("multiple answer") ||
    s.includes("multi answer")
  ) {
    return "Multiple Choice (MCQ)";
  }
  if (s.includes("code") || s.includes("coding")) {
    return "Coding Challenge / Test";
  }
  if (s.includes("file") || s.includes("project") || s.includes("upload")) {
    return "Project / File Upload";
  }
  if (s.includes("long") || s.includes("comprehens")) {
    return "Long Answer / Comprehensive";
  }
  if (s.includes("short")) {
    return "Short Answer Question";
  }
  return "Short Answer Question";
}

/** The question kinds the course builder can author. */
export type AssessmentKind = "MCQ" | "MULTI_CHOICE" | "SHORT_ANSWER" | "LONG_ANSWER" | "CODING" | "FILE_UPLOAD";

/**
 * Resolve a question's kind from the human-readable label or internal key the builder stores.
 * The question's own explicit type (raw) ALWAYS takes priority over the section-level fallback.
 */
export function resolveAssessmentKind(
  raw?: string,
  fallback?: string,
  questionObj?: { choices?: any[]; correctIndices?: any[]; starterCode?: string; testCases?: string }
): AssessmentKind {
  const parse = (str?: string): AssessmentKind | null => {
    if (!str) return null;
    const s = str.toLowerCase().replace(/[-_]+/g, " ").trim();
    if (!s) return null;
    if (
      s.includes("multi select") ||
      s.includes("multiple select") ||
      s.includes("multi choice") ||
      s.includes("checkbox") ||
      s.includes("select all") ||
      s.includes("multiple correct")
    ) {
      return "MULTI_CHOICE";
    }
    if (
      s.includes("mcq") ||
      s.includes("choice") ||
      s.includes("choose") ||
      s.includes("option") ||
      s.includes("multiple answer") ||
      s.includes("multi answer")
    ) {
      return "MCQ";
    }
    if (s.includes("long") || s.includes("comprehens")) {
      return "LONG_ANSWER";
    }
    if (s.includes("code") || s.includes("coding")) {
      return "CODING";
    }
    if (
      s.includes("file") ||
      s.includes("project") ||
      s.includes("upload")
    ) {
      return "FILE_UPLOAD";
    }
    if (s.includes("short")) {
      return "SHORT_ANSWER";
    }
    return null;
  };

  // 1. Primary authority: The question's own explicitly selected type
  const fromRaw = parse(raw);
  if (fromRaw) return fromRaw;

  // 2. Structural inference: if the question object contains choices, correctIndices, or code templates
  if (questionObj) {
    if (Array.isArray(questionObj.correctIndices) && questionObj.correctIndices.length > 0) {
      return "MULTI_CHOICE";
    }
    if (Array.isArray(questionObj.choices) && questionObj.choices.length > 1) {
      return "MCQ";
    }
    if (questionObj.starterCode || questionObj.testCases) {
      return "CODING";
    }
  }

  // 3. Fallback: Only consult section assignment type if the question type is unspecified
  const fromFallback = parse(fallback);
  if (fromFallback) return fromFallback;

  return "SHORT_ANSWER";
}

/** Short badge label for a question kind. */
export function assessmentKindLabel(kind: AssessmentKind): string {
  switch (kind) {
    case "MCQ":
      return "Single Choice (MCQ)";
    case "MULTI_CHOICE":
      return "Multiple Choice (Multi-Select)";
    case "SHORT_ANSWER":
      return "Short Answer";
    case "LONG_ANSWER":
      return "Long Answer";
    case "CODING":
      return "Coding Challenge";
    case "FILE_UPLOAD":
      return "File Upload";
  }
}

export interface Section {
  id: string;
  title: string;
  order: number;
  description: string;
  subsections?: SubSection[];
  directVideos?: VideoItem[];
  assignment?: SectionAssignment;
}

/**
 * Determines whether an assignment is genuinely configured and required.
 * Returns false for dummy/default shells (empty titles, default fallback titles without questions, or empty prompts).
 */
export function isConfiguredAssignment(assignment?: SectionAssignment | null): boolean {
  if (!assignment || typeof assignment !== "object") return false;

  const title = (assignment.title || "").trim();

  // Check for real questions
  const questions = Array.isArray(assignment.questions) ? assignment.questions : [];
  const hasRealQuestions = questions.some((q: any) => {
    if (!q || typeof q !== "object") return false;
    const prompt = (q.prompt || "").trim();
    const hasChoices = Array.isArray(q.choices) && q.choices.some((c: any) => typeof c === "string" && c.trim().length > 0);
    const hasCode = Boolean((q.starterCode || "").trim() || (q.instructions || "").trim());
    const hasModelAnswer = Boolean((q.modelAnswer || "").trim());
    return Boolean(prompt || hasChoices || hasCode || hasModelAnswer);
  });

  if (hasRealQuestions) {
    return true;
  }

  // If there are no real questions, check if title is a default/generic placeholder
  if (!title) return false;

  const isGenericDefaultTitle =
    /^Module \d+ Practical Assessment$/i.test(title) ||
    /^Section \d+ Assessment$/i.test(title) ||
    /^Milestone Assessment for Section \d+$/i.test(title) ||
    title.toLowerCase() === "section assignment" ||
    title.toLowerCase() === "module practical assessment" ||
    title.toLowerCase() === "milestone assessment" ||
    title.toLowerCase() === "review assignment";

  if (isGenericDefaultTitle) {
    return false;
  }

  // If an admin entered a custom title, check if it has meaningful description, instructions, or model answer
  const hasContent = Boolean(
    (assignment.description || "").trim() ||
    (assignment.modelAnswer || "").trim()
  );

  return Boolean(title && hasContent);
}

/**
 * Stage 3 rules of the course builder, stored on the course (`learningRules`).
 * Mirrors backend/src/common/learning-rules.ts.
 */
export interface LearningRules {
  /** Each lesson stays locked until the previous lesson is watched and every
   *  earlier section's assignment is submitted. Off = free navigation. */
  sequentialUnlock: boolean;
  /** No seeking past the furthest point watched. */
  antiSkip: boolean;
  /** A section's assignment opens only after its lessons are watched. */
  requireFullWatchForAssignment: boolean;
  /** Each student sees assignment / interview questions in their own order. */
  shuffleQuestions: boolean;
  playbackSpeedCap: "1.0x" | "1.25x" | "1.5x" | "2.0x";
}

export const DEFAULT_LEARNING_RULES: LearningRules = {
  sequentialUnlock: true,
  antiSkip: true,
  requireFullWatchForAssignment: true,
  shuffleQuestions: true,
  playbackSpeedCap: "1.5x",
};

export function normalizeLearningRules(raw: unknown): LearningRules {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: LearningRules = { ...DEFAULT_LEARNING_RULES };
  for (const key of ["sequentialUnlock", "antiSkip", "requireFullWatchForAssignment", "shuffleQuestions"] as const) {
    if (typeof src[key] === "boolean") out[key] = src[key] as boolean;
  }
  if (["1.0x", "1.25x", "1.5x", "2.0x"].includes(src.playbackSpeedCap as string)) {
    out.playbackSpeedCap = src.playbackSpeedCap as LearningRules["playbackSpeedCap"];
  }
  return out;
}

export interface FullCourse {
  id: string;
  slug: string;
  title: string;
  track: Track;
  subTrack?: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  durationWeeks: number;
  price: number;
  rating: number;
  ratingCount?: number;
  studentsEnrolled: number;
  summary: string;
  thumbnail?: string;
  sections: Section[];
  createdAt: string;
  status: "Published" | "Draft";
  instructorUserIds?: string[];
  instructorName?: string;
  syllabusTemplateId?: string | null;
  syllabusTemplate?: any;
  learningRules?: LearningRules;
  /** True when the server sent the trial copy: this person has not enrolled. */
  lessonsLocked?: boolean;
}

export interface StudentCourseProgress {
  courseSlug: string;
  enrolledAt: string;
  completedVideoIds: string[];
  completedAssignmentIds: string[];
  assignmentScores: Record<string, number>;
  lastPlayedVideoId?: string;
  overallPercent: number;
}
// Live DB courses store - empty by default to reflect real backend data only
const INITIAL_COURSES: FullCourse[] = [];

const STORAGE_KEYS = {
  COURSES: "jks_courses_catalog_v4",
  ENROLLMENTS: "jks_student_enrollments_v2",
};

const STORE_EVENT = "jks-courses-store-change";

function safeLocalStorageGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeLocalStorageSet(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(STORE_EVENT));
  } catch (err) {
    console.error("Failed to write to localStorage:", err);
  }
}

// Default student owned courses (empty by default for real authentication)
const DEFAULT_ENROLLED_SLUGS: string[] = [];


export function getStoredCourses(): FullCourse[] {
  const list = safeLocalStorageGet<FullCourse[]>(STORAGE_KEYS.COURSES, INITIAL_COURSES);
  return Array.isArray(list) ? list : INITIAL_COURSES;
}

/**
 * Save course locally and asynchronously push to MongoDB Atlas backend.
 */
export function saveCourse(newCourse: FullCourse): FullCourse {
  const current = getStoredCourses();
  const index = current.findIndex((c) => c.id === newCourse.id || c.slug === newCourse.slug);
  let updated: FullCourse[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = newCourse;
  } else {
    updated = [newCourse, ...current];
  }
  safeLocalStorageSet(STORAGE_KEYS.COURSES, updated);

  // Background sync to MongoDB Atlas
  saveCourseToBackend(newCourse).catch((err) => {
    console.warn("[courses-store] Background save to backend failed:", err);
  });

  return newCourse;
}

/**
 * Save course with direct await on MongoDB Atlas API response.
 */
export async function saveCourseAsync(newCourse: FullCourse): Promise<FullCourse> {
  const current = getStoredCourses();
  const index = current.findIndex((c) => c.id === newCourse.id || c.slug === newCourse.slug);
  let updated: FullCourse[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = newCourse;
  } else {
    updated = [newCourse, ...current];
  }
  safeLocalStorageSet(STORAGE_KEYS.COURSES, updated);

  try {
    const saved = await saveCourseToBackend(newCourse);
    if (saved) {
      const refreshed = getStoredCourses();
      const rIndex = refreshed.findIndex((c) => c.slug === newCourse.slug || c.id === newCourse.id);
      if (rIndex >= 0) {
        refreshed[rIndex] = saved;
        safeLocalStorageSet(STORAGE_KEYS.COURSES, refreshed);
      }
      return saved;
    }
    // The write never reached the database. Reporting success here is what
    // let an admin edit an assignment, see it in their own workspace (served
    // from this localStorage copy) and have no idea students were still being
    // served the previous version from the database.
    throw new Error(
      lastSaveError ||
        "Course could not be saved to the database. Your changes are only in this browser — please try again."
    );
  } catch (err: any) {
    console.error("[courses-store] saveCourseAsync failed:", err);
    throw err instanceof Error
      ? err
      : new Error("Course could not be saved to the database. Please try again.");
  }
}

/** Why the last backend save failed, so the caller can surface a real reason. */
let lastSaveError: string | null = null;

async function saveCourseToBackend(course: FullCourse): Promise<FullCourse | null> {
  lastSaveError = null;
  const existingList = getStoredCourses();
  const existing = existingList.find((c) => (course.id && c.id === course.id) || (course.slug && c.slug === course.slug));
  const isUpdate = Boolean(existing || course.id);
  const targetId = course.id || existing?.id || course.slug;

  const payload: any = {
    title: course.title,
    slug: course.slug,
    track: course.track,
    level: course.level,
    durationWeeks: course.durationWeeks,
    priceCents: Math.round(course.price * 100),
    price: course.price,
    rating: course.rating,
    studentsEnrolled: course.studentsEnrolled,
    summary: course.summary,
    thumbnail: course.thumbnail,
    status: course.status.toUpperCase(),
    sections: course.sections,
    sectionsJson: course.sections,
    instructorUserIds: course.instructorUserIds || ["6aafc1a7d80072434f90eb89"],
    syllabusTemplateId: course.syllabusTemplateId || null,
    learningRules: normalizeLearningRules(course.learningRules),
  };

  if (!isUpdate && course.id) {
    payload.id = course.id;
  }

  const endpoint = isUpdate ? `/courses/${encodeURIComponent(targetId)}` : "/courses";
  const method = isUpdate ? "PATCH" : "POST";

  try {
    const res = await apiFetch(endpoint, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60_000),
    });

    if (res.ok) {
      const dbCourse = await res.json();
      const track = mapBackendTrack(dbCourse.track);
      const price = typeof dbCourse.priceCents === "number" ? Math.round(dbCourse.priceCents / 100) : (typeof course.price === "number" ? course.price : 0);
      return {
        id: dbCourse.id || course.id,
        slug: dbCourse.slug || course.slug,
        title: dbCourse.title || course.title,
        track,
        subTrack: dbCourse.subTrack || course.subTrack,
        level: dbCourse.level || course.level,
        durationWeeks: dbCourse.durationWeeks || course.durationWeeks,
        price,
        rating: dbCourse.rating || course.rating,
        studentsEnrolled: dbCourse.studentsEnrolled || course.studentsEnrolled,
        summary: dbCourse.summary || course.summary,
        thumbnail: dbCourse.thumbnail || course.thumbnail,
        createdAt: dbCourse.createdAt || course.createdAt,
        status: (dbCourse.status === "PUBLISHED" || dbCourse.status === "Published" ? "Published" : "Draft") as "Published" | "Draft",
        sections: (Array.isArray(dbCourse.sectionsJson) && dbCourse.sectionsJson.length > 0)
          ? dbCourse.sectionsJson
          : course.sections,
        instructorUserIds: dbCourse.instructorUserIds || course.instructorUserIds || ["6aafc1a7d80072434f90eb89"],
        instructorName: dbCourse.instructorUsers?.[0]?.name || course.instructorName || "Davood Khan",
        syllabusTemplateId: dbCourse.syllabusTemplateId || course.syllabusTemplateId || null,
        syllabusTemplate: dbCourse.syllabusTemplate || course.syllabusTemplate || null,
        learningRules: normalizeLearningRules(dbCourse.learningRules ?? course.learningRules),
      };
    } else {
      const errText = await res.text();
      console.error("[courses-store] API save failed:", res.status, errText);
      lastSaveError =
        res.status === 401 || res.status === 403
          ? "You are not signed in with an account allowed to edit courses. Please sign in again and retry."
          : `The server rejected the save (HTTP ${res.status}). ${errText.slice(0, 200)}`;
    }
  } catch (err: any) {
    console.warn("[courses-store] API call to save course failed:", err);
    lastSaveError = err?.message || "Could not reach the API to save this course.";
  }
  return null;
}

/**
 * Toggle or update course publication status (Published <-> Draft) directly via PATCH /courses/:id
 */
export async function toggleCourseStatus(
  courseIdOrSlug: string,
  targetStatus?: "Published" | "Draft"
): Promise<FullCourse> {
  const current = getStoredCourses();
  const existing = current.find((c) => c.id === courseIdOrSlug || c.slug === courseIdOrSlug);
  if (!existing) {
    throw new Error("Course not found in local catalog.");
  }
  const nextStatus = targetStatus || (existing.status === "Published" ? "Draft" : "Published");
  const targetId = existing.id || existing.slug || courseIdOrSlug;

  const res = await apiFetch(`/courses/${encodeURIComponent(targetId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ status: nextStatus.toUpperCase() }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to update course status: ${errText || res.statusText}`);
  }

  const updatedCourse: FullCourse = {
    ...existing,
    status: nextStatus,
  };

  const updatedList = current.map((c) =>
    c.id === existing.id || c.slug === existing.slug ? updatedCourse : c
  );
  safeLocalStorageSet(STORAGE_KEYS.COURSES, updatedList);

  return updatedCourse;
}

/**
 * Delete a course from the database, then from the local catalog.
 *
 * The local removal used to happen first with the API call fire-and-forget, so
 * a rejected delete (a course that still holds enrolments, say) made the
 * course vanish from the admin's screen while it stayed live for students.
 * Nothing is removed locally now unless the database accepted the delete.
 */
export async function deleteCourse(courseIdOrSlug: string): Promise<void> {
  const current = getStoredCourses();
  const target = current.find((c) => c.id === courseIdOrSlug || c.slug === courseIdOrSlug);
  const deleteId = target?.id || courseIdOrSlug;

  let res: Response;
  try {
    res = await apiFetch(`/courses/${encodeURIComponent(deleteId)}`, {
      method: "DELETE",
    });
  } catch (err: any) {
    console.warn("[courses-store] Failed to delete course from DB:", err);
    throw new Error(err?.message || "Could not reach the API to delete this course.");
  }

  if (!res.ok) {
    let message = `The server refused the delete (HTTP ${res.status}).`;
    try {
      const body = await res.json();
      if (body?.message) message = Array.isArray(body.message) ? body.message.join(" ") : body.message;
    } catch {}
    throw new Error(message);
  }

  safeLocalStorageSet(
    STORAGE_KEYS.COURSES,
    current.filter((c) => c.id !== courseIdOrSlug && c.slug !== courseIdOrSlug)
  );
}

export function getStudentEnrollmentStorageKey(email?: string): string {
  const effectiveEmail = (email || getClientSessionEmail() || "").toLowerCase().trim();
  return effectiveEmail ? `jks_student_enrollments_${effectiveEmail}` : "jks_student_enrollments_guest";
}

export function getStudentOwnedSlugs(email?: string): string[] {
  const key = getStudentEnrollmentStorageKey(email);
  return safeLocalStorageGet<string[]>(key, DEFAULT_ENROLLED_SLUGS);
}

export function enrollStudentCourse(slug: string, email?: string): string[] {
  const key = getStudentEnrollmentStorageKey(email);
  const current = getStudentOwnedSlugs(email);
  if (!current.includes(slug)) {
    const updated = [...current, slug];
    safeLocalStorageSet(key, updated);
    return updated;
  }
  return current;
}

export function unenrollStudentCourse(slug: string, email?: string): string[] {
  const key = getStudentEnrollmentStorageKey(email);
  const current = getStudentOwnedSlugs(email);
  const updated = current.filter((s) => s !== slug);
  safeLocalStorageSet(key, updated);
  return updated;
}

// Subscribe helper for React Hook
function subscribe(callback: () => void) {
  window.addEventListener(STORE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

let cachedCoursesSnapshot: FullCourse[] | null = null;
let cachedCoursesRaw: string | null = null;

function getCoursesSnapshot(): FullCourse[] {
  if (typeof window === "undefined") return INITIAL_COURSES;
  const raw = localStorage.getItem(STORAGE_KEYS.COURSES);
  if (raw !== cachedCoursesRaw) {
    cachedCoursesRaw = raw;
    cachedCoursesSnapshot = raw ? JSON.parse(raw) : INITIAL_COURSES;
  }
  return cachedCoursesSnapshot ?? INITIAL_COURSES;
}

let cachedEnrollmentsSnapshot: string[] | null = null;
let cachedEnrollmentsRaw: string | null = null;

function getEnrollmentsSnapshot(): string[] {
  if (typeof window === "undefined") return DEFAULT_ENROLLED_SLUGS;
  const raw = localStorage.getItem(STORAGE_KEYS.ENROLLMENTS);
  if (raw !== cachedEnrollmentsRaw) {
    cachedEnrollmentsRaw = raw;
    cachedEnrollmentsSnapshot = raw ? JSON.parse(raw) : DEFAULT_ENROLLED_SLUGS;
  }
  return cachedEnrollmentsSnapshot ?? DEFAULT_ENROLLED_SLUGS;
}

/**
 * Synchronize courses store with live backend API (MongoDB Atlas DB).
 * Reflects course removals, updates, and creations immediately in the UI.
 */
export async function syncCoursesWithBackend(): Promise<FullCourse[]> {
  if (typeof window === "undefined") return getStoredCourses();
  try {
    let res: Response | null = null;

    // Only staff accounts (Admin / Instructor) need to query /courses/all for drafts
    let isStaff = false;
    try {
      const authUserRaw = localStorage.getItem("jks_auth_user");
      if (authUserRaw) {
        const authUser = JSON.parse(authUserRaw);
        if (authUser?.role === "admin" || authUser?.role === "instructor") {
          isStaff = true;
        }
      }
    } catch {}

    if (isStaff) {
      try {
        res = await apiFetch("/courses/all", {
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(12000),
        });
      } catch {
        // ignore
      }
    }

    if (!res || !res.ok) {
      try {
        res = await apiFetch("/courses", {
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(12000),
        });
      } catch {
        // ignore
      }
    }

    if (res && res.ok) {
      const dbCourses: any[] = await res.json();
      if (Array.isArray(dbCourses)) {
        const current = getStoredCourses();

        // Build course catalog directly from live DB courses.
        const updated: FullCourse[] = dbCourses.map((dbc) => {
          const existing = current.find((c) => c.slug === dbc.slug || c.id === dbc.id);
          const track = mapBackendTrack(dbc.track);
          const price = typeof dbc.priceCents === "number" ? Math.round(dbc.priceCents / 100) : (typeof dbc.price === "number" ? dbc.price : 0);

          // Preserve rich section materials if matching sectionsJson or build from modules
          let sections: Section[] = [];
          if (Array.isArray(dbc.sectionsJson) && dbc.sectionsJson.length > 0) {
            sections = normalizeSections(dbc.sectionsJson);
          } else if (existing?.sections && existing.sections.length > 0) {
            sections = existing.sections;
          } else if (Array.isArray(dbc.modules) && dbc.modules.length > 0) {
            sections = dbc.modules.map((m: any, idx: number) => {
              const subsections: SubSection[] = (m.topics || []).map((t: any, tIdx: number) => ({
                id: `sub-${t.id || tIdx}`,
                title: t.title || `Topic ${tIdx + 1}`,
                order: t.order || tIdx + 1,
                description: t.description || "",
                videos: (t.videos || []).map((v: any, vIdx: number) => ({
                  id: `v-${v.id || vIdx}`,
                  title: v.title || `Video ${vIdx + 1}`,
                  durationSeconds: v.durationSeconds || 300,
                  durationFormatted: v.durationFormatted || "5:00",
                  videoType: (v.videoType as any) || "url",
                  videoUrl: v.videoUrl || v.providerAssetId || "",
                  order: v.order || vIdx + 1,
                  isFreeDemo: Boolean(v.isFreeDemo),
                  isLocked: Boolean(v.isLocked),
                  notes: v.notes || "",
                })),
              }));

              return {
                id: `sec-${m.id || idx}`,
                title: m.title || `Module ${idx + 1}`,
                order: m.order || idx + 1,
                description: m.description || `Curriculum module for ${dbc.title}`,
                subsections,
                directVideos: [],
              };
            });
          }

          return {
            id: dbc.id || existing?.id || `crs-${dbc.slug}`,
            slug: dbc.slug,
            title: dbc.title,
            track,
            subTrack: dbc.subTrack || existing?.subTrack,
            level: dbc.level || existing?.level || "Intermediate",
            durationWeeks: dbc.durationWeeks || existing?.durationWeeks || 12,
            price,
            rating: typeof dbc.rating === "number" ? dbc.rating : existing?.rating || 5.0,
            ratingCount: typeof dbc.ratingCount === "number" ? dbc.ratingCount : (existing as any)?.ratingCount || 0,
            studentsEnrolled: typeof dbc.studentsEnrolled === "number" ? dbc.studentsEnrolled : existing?.studentsEnrolled || 0,
            summary: dbc.summary || existing?.summary || "",
            thumbnail: dbc.thumbnail || existing?.thumbnail || "",
            createdAt: dbc.createdAt || existing?.createdAt || new Date().toISOString(),
            status: (dbc.status === "PUBLISHED" || dbc.status === "Published" ? "Published" : "Draft") as "Published" | "Draft",
            sections,
            learningRules: normalizeLearningRules(dbc.learningRules),
          };
        });

        safeLocalStorageSet(STORAGE_KEYS.COURSES, updated);
        return updated;
      }
    }
  } catch (err) {
    console.warn("[courses-store] Live DB sync skipped:", err);
  }
  return getStoredCourses();
}

export function useAllCourses(): FullCourse[] {
  useEffect(() => {
    syncCoursesWithBackend().catch(() => {});
    const handleFocus = () => {
      syncCoursesWithBackend().catch(() => {});
    };
    window.addEventListener("focus", handleFocus);
    window.addEventListener("visibilitychange", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("visibilitychange", handleFocus);
    };
  }, []);

  return useSyncExternalStore(subscribe, getCoursesSnapshot, () => INITIAL_COURSES);
}

const enrollmentsSnapshotCache: Record<string, { raw: string | null; slugs: string[] }> = {};

function getStudentEnrollmentsSnapshot(storageKey: string): string[] {
  if (typeof window === "undefined") return DEFAULT_ENROLLED_SLUGS;
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    if (enrollmentsSnapshotCache[storageKey] && enrollmentsSnapshotCache[storageKey].raw === null) {
      return enrollmentsSnapshotCache[storageKey].slugs;
    }
    enrollmentsSnapshotCache[storageKey] = { raw: null, slugs: DEFAULT_ENROLLED_SLUGS };
    return DEFAULT_ENROLLED_SLUGS;
  }
  if (enrollmentsSnapshotCache[storageKey] && enrollmentsSnapshotCache[storageKey].raw === raw) {
    return enrollmentsSnapshotCache[storageKey].slugs;
  }
  try {
    const slugs = JSON.parse(raw) as string[];
    enrollmentsSnapshotCache[storageKey] = { raw, slugs };
    return slugs;
  } catch {
    return DEFAULT_ENROLLED_SLUGS;
  }
}

/**
 * What a student may do with a course they asked for. A request exists as soon
 * as they enroll, but the lessons only open once it is approved ("active").
 * "checking" means the course is known but its status has not arrived yet.
 */
export type CourseAccess = "none" | "checking" | "pending" | "rejected" | "paused" | "active";

export function courseAccess(status?: string | null): CourseAccess {
  switch ((status || "ACTIVE").toUpperCase()) {
    case "PENDING":
    case "PENDING_APPROVAL":
      return "pending";
    case "REJECTED":
      return "rejected";
    case "ON_HOLD":
    case "PAUSED":
      return "paused";
    case "REMOVED":
      return "none";
    default:
      return "active";
  }
}

const enrollmentStatusKey = (email: string) => `jks_student_enrollment_status_${email || "guest"}`;

/** Access by course slug; a course that is not listed was never requested. Reads what `useStudentOwnedCourses` keeps up to date on the same page. */
export function useStudentCourseAccess(userEmail?: string): Record<string, CourseAccess | undefined> {
  const email = (userEmail || getClientSessionEmail() || "").toLowerCase().trim();
  const slugsRaw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(getStudentEnrollmentStorageKey(email)),
    () => null,
  );
  const statusRaw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(enrollmentStatusKey(email)),
    () => null,
  );
  return useMemo(() => {
    const read = <T,>(raw: string | null, fallback: T): T => {
      try {
        return raw ? ((JSON.parse(raw) as T) ?? fallback) : fallback;
      } catch {
        return fallback;
      }
    };
    const slugs = read<string[]>(slugsRaw, []);
    const statuses = read<Record<string, string>>(statusRaw, {});
    return Object.fromEntries(slugs.map((slug) => [slug, statuses[slug] ? courseAccess(statuses[slug]) : "checking"]));
  }, [slugsRaw, statusRaw]);
}

export function useStudentOwnedCourses(userEmail?: string): FullCourse[] {
  const allCourses = useAllCourses();
  const effectiveEmail = (userEmail || getClientSessionEmail() || "").toLowerCase().trim();
  const storageKey = getStudentEnrollmentStorageKey(effectiveEmail);

  useEffect(() => {
    let isCancelled = false;
    async function syncEnrollments() {
      if (!effectiveEmail) return;
      try {
        const enrollments = await fetchStudentEnrollments(effectiveEmail);
        if (!isCancelled) {
          const activeEnrollments = Array.isArray(enrollments)
            ? enrollments.filter((e) => e.status !== "REMOVED")
            : [];
          const slugs = activeEnrollments.map((e) => e.slug).filter(Boolean);
          if (Array.isArray(enrollments)) {
            // Statuses first, so a listed course is never shown without its status.
            safeLocalStorageSet(
              enrollmentStatusKey(effectiveEmail),
              Object.fromEntries(activeEnrollments.map((e) => [e.slug, e.status || "ACTIVE"])),
            );
            safeLocalStorageSet(storageKey, slugs);
          }
        }
      } catch (err) {
        console.warn("[courses-store] Failed to sync student enrollments:", err);
      }
    }
    syncEnrollments();
    const handleProgressChange = () => {
      syncEnrollments();
    };
    window.addEventListener("jks_video_progress_changed", handleProgressChange);
    window.addEventListener("focus", handleProgressChange);
    return () => {
      isCancelled = true;
      window.removeEventListener("jks_video_progress_changed", handleProgressChange);
      window.removeEventListener("focus", handleProgressChange);
    };
  }, [effectiveEmail, storageKey]);

  const ownedSlugs = useSyncExternalStore(
    subscribe,
    () => getStudentEnrollmentsSnapshot(storageKey),
    () => DEFAULT_ENROLLED_SLUGS
  );
  return allCourses.filter((course) => ownedSlugs.includes(course.slug));
}

export function getFullCourseBySlug(slug: string): FullCourse | undefined {
  const courses = getStoredCourses();
  const found = courses.find((c) => c.slug === slug);
  // Cached copies may predate the current shape (e.g. a section saved without
  // an assignment); the learning page reads these fields unguarded.
  return found ? { ...found, sections: normalizeSections(found.sections) } : undefined;
}



/**
 * Normalize a raw backend course document into the shape the UI renders.
 *
 * `sectionsJson` is the single source of truth for curriculum and assignment
 * content — the relational `modules` tree is rebuilt from it on every save and
 * carries no assignment data, so it is only used as a last-resort skeleton.
 */
export function normalizeDbCourse(dbCourse: any, existing?: FullCourse): FullCourse {
  let rawSections = Array.isArray(dbCourse?.sectionsJson) && dbCourse.sectionsJson.length > 0
    ? dbCourse.sectionsJson
    : Array.isArray(dbCourse?.sections) && dbCourse.sections.length > 0
    ? dbCourse.sections
    : [];

  if (rawSections.length === 0 && Array.isArray(dbCourse?.modules) && dbCourse.modules.length > 0) {
    rawSections = dbCourse.modules.map((m: any, idx: number) => {
      const subsections: SubSection[] = (m.topics || []).map((t: any, tIdx: number) => ({
        id: `sub-${t.id || tIdx}`,
        title: t.title || `Topic ${tIdx + 1}`,
        order: t.order || tIdx + 1,
        description: t.description || "",
        videos: (t.videos || []).map((v: any, vIdx: number) => ({
          id: `v-${v.id || vIdx}`,
          title: v.title || `Video ${vIdx + 1}`,
          durationSeconds: v.durationSeconds || 300,
          durationFormatted: v.durationFormatted || "5:00",
          videoType: (v.videoType as any) || "url",
          videoUrl: v.videoUrl || v.providerAssetId || "",
          order: v.order || vIdx + 1,
          isFreeDemo: Boolean(v.isFreeDemo),
          isLocked: Boolean(v.isLocked),
          notes: v.notes || "",
        })),
      }));

      return {
        id: `sec-${m.id || idx}`,
        title: m.title || `Module ${idx + 1}`,
        order: m.order || idx + 1,
        description: m.description || `Curriculum module for ${dbCourse?.title || "Course"}`,
        subsections,
        directVideos: [],
      };
    });
  }

  const sections = normalizeSections(rawSections);

  const price = dbCourse?.priceCents
    ? Math.round(dbCourse.priceCents / 100)
    : typeof dbCourse?.price === "number"
    ? dbCourse.price
    : existing?.price || 0;

  return buildNormalizedCourse(dbCourse, existing, sections, price);
}

/**
 * Give every section the shape the learning page relies on: arrays for
 * subsections / videos / questions and an assignment object (sections saved
 * without one used to crash the player with "Cannot read properties of
 * undefined").
 */
export function normalizeSections(rawSections: unknown): Section[] {
  const list: any[] = Array.isArray(rawSections) ? rawSections : [];
  return list.filter((sec) => sec && typeof sec === "object").map((sec: any, idx: number) => {
    const hasConfigured = sec.assignment && isConfiguredAssignment(sec.assignment);
    const normalized: Section = {
      ...sec,
      id: sec.id || `sec-${idx + 1}`,
      title: sec.title || "",
      order: sec.order || idx + 1,
      description: sec.description || "",
      subsections: (Array.isArray(sec.subsections) ? sec.subsections : [])
        .filter((sub: any) => sub && typeof sub === "object")
        .map((sub: any, subIdx: number) => ({
          ...sub,
          id: sub.id || `sub-${idx + 1}-${subIdx + 1}`,
          title: sub.title || "",
          order: sub.order || subIdx + 1,
          videos: (Array.isArray(sub.videos) ? sub.videos : []).filter((v: any) => v && typeof v === "object" && v.id),
        })),
      directVideos: (Array.isArray(sec.directVideos) ? sec.directVideos : []).filter(
        (v: any) => v && typeof v === "object" && v.id
      ),
    };

    if (hasConfigured) {
      normalized.assignment = {
        id: sec.assignment.id || `asg-${idx + 1}`,
        title: (sec.assignment.title || "").trim(),
        description: sec.assignment.description || "",
        type: canonicalizeAssessmentType(sec.assignment.type),
        minPassingScore:
          typeof sec.assignment.minPassingScore === "number" ? sec.assignment.minPassingScore : 70,
        modelAnswer: sec.assignment.modelAnswer || "",
        questions: Array.isArray(sec.assignment.questions)
          ? sec.assignment.questions.map((q: any, qIdx: number) => {
              const rawType =
                q.type ||
                (Array.isArray(q.choices) && q.choices.length > 1 ? "Multiple Choice (MCQ)" : undefined) ||
                (q.starterCode || q.testCases ? "Coding Challenge / Test" : undefined) ||
                sec.assignment.type;

              return {
                id: q.id || `q-${qIdx + 1}`,
                prompt: q.prompt || "",
                type: canonicalizeAssessmentType(rawType),
                choices: Array.isArray(q.choices) ? q.choices : [],
                correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
                modelAnswer: q.modelAnswer || "",
                keywords: q.keywords || "",
                language: q.language || "JavaScript",
                starterCode: q.starterCode || "",
                testCases: q.testCases || "",
                structuredTestCases: Array.isArray(q.structuredTestCases) ? q.structuredTestCases : [],
                solutionCode: q.solutionCode || "",
                fileTypes: q.fileTypes || "",
                maxFileSizeMb: typeof q.maxFileSizeMb === "number" ? q.maxFileSizeMb : 25,
                checklist: q.checklist || "",
                rubric: q.rubric || "",
                minWords: q.minWords,
                maxPoints: typeof q.maxPoints === "number" ? q.maxPoints : 10,
                explanation: q.explanation || "",
                guidance: q.guidance || "",
              };
            })
          : [],
      };
    } else {
      delete normalized.assignment;
    }

    return normalized;
  });
}

function buildNormalizedCourse(dbCourse: any, existing: FullCourse | undefined, sections: Section[], price: number): FullCourse {
  return {
    id: dbCourse?.id || existing?.id || `crs-${dbCourse?.slug}`,
    slug: dbCourse?.slug || existing?.slug || "",
    title: dbCourse?.title || existing?.title || "",
    track: mapBackendTrack(dbCourse?.track),
    level: dbCourse?.level || existing?.level || "Intermediate",
    durationWeeks: dbCourse?.durationWeeks || existing?.durationWeeks || 12,
    price,
    rating: typeof dbCourse?.rating === "number" ? dbCourse.rating : existing?.rating || 5.0,
    ratingCount: typeof dbCourse?.ratingCount === "number" ? dbCourse.ratingCount : (existing as any)?.ratingCount || 0,
    studentsEnrolled:
      typeof dbCourse?.studentsEnrolled === "number"
        ? dbCourse.studentsEnrolled
        : existing?.studentsEnrolled || 0,
    summary: dbCourse?.summary || existing?.summary || "",
    thumbnail: dbCourse?.thumbnail || existing?.thumbnail || "",
    sections: sections.length > 0 ? sections : existing?.sections || [],
    createdAt: dbCourse?.createdAt || existing?.createdAt || new Date().toISOString(),
    status: (dbCourse?.status === "PUBLISHED" || dbCourse?.status === "Published"
      ? "Published"
      : "Draft") as "Published" | "Draft",
    instructorUserIds: dbCourse?.instructorUserIds || existing?.instructorUserIds || ["6aafc1a7d80072434f90eb89"],
    instructorName: dbCourse?.instructorUsers?.[0]?.name || existing?.instructorName || "Davood Khan",
    learningRules: normalizeLearningRules(dbCourse?.learningRules ?? existing?.learningRules),
    lessonsLocked: Boolean(dbCourse?.lessonsLocked),
  };
}

/**
 * Write a course into the local catalog WITHOUT pushing it back to the API.
 *
 * `saveCourse` is a staff action — it POSTs to /courses, which students are not
 * allowed to do. Refreshing a student's cached copy of a course must never make
 * that write, otherwise every course page view fires a rejected request.
 */
export function cacheCourseLocally(course: FullCourse): FullCourse {
  const current = getStoredCourses();
  const index = current.findIndex((c) => c.id === course.id || c.slug === course.slug);
  const updated = index >= 0 ? [...current] : [course, ...current];
  if (index >= 0) updated[index] = course;
  safeLocalStorageSet(STORAGE_KEYS.COURSES, updated);
  return course;
}

/**
 * Read one course straight from the database and refresh the local cache.
 *
 * Enrolled students were reading curriculum out of localStorage, so an
 * assignment an admin edited afterwards kept rendering with its old title,
 * type and questions until the cache happened to be rebuilt. Every student
 * surface that shows assignment content goes through here instead.
 */
export async function fetchLiveCourseBySlug(slug: string): Promise<FullCourse | null> {
  if (!slug) return null;
  try {
    // `viewer=me`: an expired sign-in is renewed instead of getting the visitor's copy.
    const res = await apiFetch(`/courses/${encodeURIComponent(slug)}?viewer=me`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const dbCourse = await res.json();
    if (!dbCourse?.slug && !dbCourse?.id) return null;
    const normalized = normalizeDbCourse(dbCourse, getFullCourseBySlug(slug));
    cacheCourseLocally(normalized);
    return normalized;
  } catch (err) {
    console.warn("[courses-store] Live course fetch failed for", slug, err);
    return null;
  }
}
