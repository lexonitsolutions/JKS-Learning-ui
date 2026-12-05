"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CertificateModal, type CertificateData } from "@/components/common/certificate-modal";
import { apiFetch } from "@/lib/api/base-url";

/**
 * Opens the student's issued certificate for a course, with its real ID, date
 * and signatory. Mount it only while it should be open.
 */
export function CourseCertificatePreview({
  courseSlug,
  studentName,
  onClose,
}: {
  courseSlug: string;
  studentName: string;
  onClose: () => void;
}) {
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/certificates/me", { credentials: "include", cache: "no-store" });
        if (!res.ok) throw new Error("request failed");
        const list = await res.json();
        const found = Array.isArray(list) ? list.find((c) => c.courseSlug === courseSlug) : null;
        if (cancelled) return;
        if (!found) {
          setNotice("Your certificate is being prepared. It will appear here once the institute releases it.");
          return;
        }
        setCertificate({
          id: found.verificationId,
          studentName: found.studentName || studentName,
          courseTitle: found.courseTitle,
          issuedDate: found.issuedAt,
          grade: found.grade,
          signatoryName: found.signatoryName,
          signatoryRole: found.signatoryRole,
          verificationUrl: `${window.location.origin}/certificate/verify/${encodeURIComponent(found.verificationId)}`,
        });
      } catch {
        if (!cancelled) setNotice("Your certificate could not be loaded. Please try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseSlug, studentName]);

  if (certificate) return <CertificateModal certificate={certificate} onClose={onClose} />;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-5 text-center dark:bg-surface-secondary"
      >
        <p className="text-sm text-slate-700 dark:text-slate-200">{notice || "Loading your certificate..."}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 cursor-pointer rounded-xl bg-primary-fill px-5 py-2 text-xs font-bold text-white"
        >
          Close
        </button>
      </div>
    </div>,
    document.body,
  );
}
