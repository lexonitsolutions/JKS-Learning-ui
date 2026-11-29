/**
 * The resume a student attaches to a mock interview lives only in their own
 * browser (localStorage). The server reads it once in memory to extract text and
 * receives that text with each question request; neither is stored there. The
 * copy is removed on logout and is ignored for any other account.
 */
export const INTERVIEW_RESUME_KEY = "jks_interview_resume_v1";

/** localStorage holds about 5 MB per site and base64 adds a third. */
export const MAX_INTERVIEW_RESUME_BYTES = 1_500_000;

export interface InterviewResume {
  owner: string;
  name: string;
  type: string;
  size: number;
  savedAt: string;
  /** The file itself, for preview. */
  dataUrl: string;
  /** Extracted text used to personalise questions. */
  text: string;
}

function currentOwner(): string {
  try {
    const user = JSON.parse(localStorage.getItem("jks_auth_user") || "null");
    return String(user?.id || user?.email || "").toLowerCase();
  } catch {
    return "";
  }
}

export function getInterviewResume(): InterviewResume | null {
  try {
    const value = JSON.parse(localStorage.getItem(INTERVIEW_RESUME_KEY) || "null") as InterviewResume | null;
    if (!value?.dataUrl || typeof value.text !== "string") return null;
    return value.owner === currentOwner() ? value : null;
  } catch {
    return null;
  }
}

export function removeInterviewResume(): void {
  try {
    localStorage.removeItem(INTERVIEW_RESUME_KEY);
  } catch {
    /* storage blocked */
  }
}

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });

/**
 * Keeps the file and its text. If the browser refuses to store it, the resume
 * is still returned and used for this visit.
 */
export async function saveInterviewResume(file: File, text: string): Promise<{ resume: InterviewResume; persisted: boolean }> {
  const resume: InterviewResume = {
    owner: currentOwner(),
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
    savedAt: new Date().toISOString(),
    dataUrl: await readAsDataUrl(file),
    text,
  };
  try {
    localStorage.setItem(INTERVIEW_RESUME_KEY, JSON.stringify(resume));
    return { resume, persisted: true };
  } catch {
    return { resume, persisted: false };
  }
}
