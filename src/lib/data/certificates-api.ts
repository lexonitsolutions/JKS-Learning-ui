import { apiFetch } from "@/lib/api/base-url";

export interface AdminCertificateItem {
  id: string;
  verificationId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  issuedAt: string;
  status: string;
  grade: string;
  signatoryName?: string | null;
  signatoryRole?: string | null;
}

export interface CertificateSignatory {
  name: string;
  role: string;
}

/** What an administrator can correct before a certificate is issued. */
export interface CertificateEdits {
  studentName: string;
  courseTitle: string;
  grade: string;
  /** YYYY-MM-DD */
  issuedOn: string;
  signatoryName: string;
  signatoryRole: string;
}

/** The saved signatory; null until an administrator has chosen one. */
export async function fetchCertificateSignatory(): Promise<CertificateSignatory | null> {
  try {
    const res = await apiFetch("/admin/certificates/signatory", { cache: "no-store" });
    if (res.ok) return (await res.json()).signatory ?? null;
  } catch (err) {
    console.warn("Failed to fetch the certificate signatory:", err);
  }
  return null;
}

export async function saveCertificateSignatory(
  signatory: CertificateSignatory
): Promise<{ signatory?: CertificateSignatory; error?: string }> {
  try {
    const res = await apiFetch("/admin/certificates/signatory", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signatoryName: signatory.name, signatoryRole: signatory.role }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { signatory: data.signatory };
    return { error: data.message || "Could not save the signatory." };
  } catch (err) {
    return { error: (err as Error).message };
  }
}

export async function fetchAdminCertificates(): Promise<AdminCertificateItem[]> {
  try {
    const res = await apiFetch("/admin/certificates", {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch (err) {
    console.warn("Failed to fetch admin certificates:", err);
  }
  return [];
}

export interface PendingCompletionItem {
  enrollmentId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  track: string;
  completedLectures: number;
  requestedAt: string;
  status: string;
  completionApproved: boolean;
}

export async function fetchPendingCompletions(): Promise<PendingCompletionItem[]> {
  try {
    const res = await apiFetch("/admin/completion-requests", {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch (err) {
    console.warn("Failed to fetch pending course completions:", err);
  }
  return [];
}

export async function approveCourseCompletion(
  enrollmentId: string,
  edits: CertificateEdits
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await apiFetch(`/admin/enrollments/${encodeURIComponent(enrollmentId)}/approve-completion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edits),
    });
    if (res.ok) {
      const data = await res.json();
      return { success: true, data };
    }
    const err = await res.json().catch(() => ({}));
    return { success: false, error: [err.message].flat()[0] || "Failed to approve completion" };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function issueCertificateByAdmin(
  userId: string,
  courseId: string,
  edits: CertificateEdits
): Promise<{ success: boolean; certificate?: any; error?: string }> {
  try {
    const res = await apiFetch("/admin/certificates/issue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...edits, userId, courseId }),
    });
    if (res.ok) {
      const data = await res.json();
      return { success: true, certificate: data };
    }
    const err = await res.json().catch(() => ({}));
    return { success: false, error: [err.message].flat()[0] || "Failed to issue certificate" };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
