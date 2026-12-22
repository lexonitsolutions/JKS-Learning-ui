import { apiFetch, ApiError } from "@/lib/api/base-url";
import type { ResumeContent } from "./resume-import-api";

/** Everything the resume builder keeps on the student's account. */
export interface StoredResume {
  resume: ResumeContent;
  template: string;
  sectionOrder: string[];
}

export interface LoadedResume {
  account: { id: string; name: string; email: string };
  saved: (StoredResume & { updatedAt: string }) | null;
}

async function call<T>(init?: RequestInit): Promise<T> {
  const res = await apiFetch("/ai/resume/saved", { cache: "no-store", ...init });
  if (!res.ok) throw new ApiError(`The server answered ${res.status}.`, res.status);
  return (await res.json()) as T;
}

export const loadResume = () => call<LoadedResume>();
export const saveResume = (data: StoredResume) =>
  call<{ updatedAt: string }>({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

/* Work that has not reached the server yet, per account. Removed once it is saved. */
const draftKey = (userId: string) => `jks_resume_draft_v1:${userId}`;

export function readDraft(userId: string): (StoredResume & { at: number }) | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(userId)) || "null");
    return draft?.resume?.personal && typeof draft.at === "number" ? draft : null;
  } catch {
    return null;
  }
}
export function writeDraft(userId: string, data: StoredResume | null) {
  try {
    if (data) localStorage.setItem(draftKey(userId), JSON.stringify({ ...data, at: Date.now() }));
    else localStorage.removeItem(draftKey(userId));
  } catch {
    /* storage is full or blocked: the server copy is what counts */
  }
}

/* Older versions kept one resume per browser, whoever was signed in. */
const OLD_RESUME = "jks_student_resume_v2";
const OLD_BEFORE_EXAMPLE = "jks_student_resume_before_example";
const OLD_ORDER = "jks_resume_section_order_v2";

export function readOldBrowserResume(): { resume: ResumeContent; before: ResumeContent | null; sectionOrder: string[] } | null {
  const read = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  };
  const resume = read(OLD_RESUME);
  if (!resume?.personal || !resume.skills || !Array.isArray(resume.experiences)) return null;
  const before = read(OLD_BEFORE_EXAMPLE);
  const order = read(OLD_ORDER);
  return { resume, before: before?.personal ? before : null, sectionOrder: Array.isArray(order) ? order : [] };
}
export function forgetOldBrowserResume() {
  try {
    [OLD_RESUME, OLD_BEFORE_EXAMPLE, OLD_ORDER].forEach((k) => localStorage.removeItem(k));
  } catch {
    /* nothing to clean */
  }
}
