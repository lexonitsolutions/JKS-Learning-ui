"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Award, Loader2, RotateCcw, X } from "lucide-react";
import { CertificateSheet } from "@/components/common/certificate-modal";
import { fetchCertificateSignatory, type CertificateEdits } from "@/lib/data/certificates-api";

const DEFAULT_GRADE = "Mastery & Stage Completion (100%)";
const SHEET_WIDTH = 860;
const INPUT =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-primary-blue focus:ring-2 focus:ring-primary-blue/20 dark:border-slate-700 dark:bg-surface-elevated dark:text-white";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const FIELDS: { key: keyof CertificateEdits; label: string; max: number; placeholder?: string }[] = [
  { key: "studentName", label: "Student name", max: 100 },
  { key: "courseTitle", label: "Course title", max: 160 },
  { key: "grade", label: "Achievement line", max: 80 },
  { key: "issuedOn", label: "Issue date", max: 10 },
  { key: "signatoryName", label: "Signatory name", max: 80, placeholder: "Who signs this certificate" },
  { key: "signatoryRole", label: "Designation", max: 80, placeholder: "e.g. Academic Director" },
];

/** Shows the certificate at its real proportions, scaled to the space there is. */
function ScaledSheet({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 0 });

  useEffect(() => {
    if (!box.current || !sheet.current) return;
    const measure = () => {
      if (!box.current || !sheet.current) return;
      const scale = Math.min(1, box.current.clientWidth / sheet.current.offsetWidth);
      setSize({ scale, height: sheet.current.offsetHeight * scale });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box.current);
    observer.observe(sheet.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="w-full overflow-hidden rounded-2xl shadow-xl ring-1 ring-black/5" style={{ height: size.height || undefined }}>
      {/* Phones get the certificate's own phone layout, so only larger screens are scaled. */}
      <div ref={sheet} className="w-full origin-top-left sm:w-[860px]" style={{ transform: `scale(${size.scale})`, maxWidth: SHEET_WIDTH }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Check and correct a certificate before it is issued. `onConfirm` returns an
 * error to show, or null once the certificate has been issued.
 */
export function CertificateEditorModal({
  studentName,
  courseTitle,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  studentName: string;
  courseTitle: string;
  confirmLabel: string;
  onConfirm: (edits: CertificateEdits) => Promise<string | null>;
  onClose: () => void;
}) {
  const [original, setOriginal] = useState<CertificateEdits>(() => ({
    studentName,
    courseTitle,
    grade: DEFAULT_GRADE,
    issuedOn: today(),
    signatoryName: "",
    signatoryRole: "",
  }));
  const [form, setForm] = useState(original);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The saved signatory fills the last two fields, unless they were typed in already.
  useEffect(() => {
    let cancelled = false;
    void fetchCertificateSignatory().then((saved) => {
      if (cancelled || !saved) return;
      const signed = { signatoryName: saved.name, signatoryRole: saved.role };
      setOriginal((prev) => ({ ...prev, ...signed }));
      setForm((prev) => (prev.signatoryName || prev.signatoryRole ? prev : { ...prev, ...signed }));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  const changed = FIELDS.some(({ key }) => form[key] !== original[key]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = FIELDS.find(({ key }) => form[key].trim().length < 2);
    if (missing) {
      setError(`Fill in: ${missing.label.toLowerCase()}.`);
      return;
    }
    setSaving(true);
    setError(null);
    const problem = await onConfirm(form);
    if (problem) {
      setError(problem);
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-editor-title"
      className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <form
        onSubmit={submit}
        className="flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl animate-in fade-in-50 slide-in-from-bottom-4 duration-300 motion-reduce:animate-none sm:rounded-3xl dark:border-slate-800 dark:bg-surface-secondary"
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 id="certificate-editor-title" className="text-base font-bold text-slate-900 dark:text-white">
              Check the certificate
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Correct anything here. Once issued, the details can no longer be changed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-surface-hover dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {FIELDS.map(({ key, label, max, placeholder }) => (
              <label key={key} className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {label}
                <input
                  type={key === "issuedOn" ? "date" : "text"}
                  value={form[key]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  maxLength={key === "issuedOn" ? undefined : max}
                  max={key === "issuedOn" ? today() : undefined}
                  placeholder={placeholder}
                  required
                  disabled={saving}
                  className={INPUT}
                />
              </label>
            ))}
          </div>

          <div className="min-w-0" aria-label="Certificate preview">
            <ScaledSheet>
              <CertificateSheet
                certificate={{
                  id: "Given when issued",
                  studentName: form.studentName || " ",
                  courseTitle: form.courseTitle || " ",
                  issuedDate: `${form.issuedOn || today()}T06:30:00Z`,
                  grade: form.grade || " ",
                  signatoryName: form.signatoryName,
                  signatoryRole: form.signatoryRole,
                }}
              />
            </ScaledSheet>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
          {error && (
            <p role="alert" className="w-full text-xs font-semibold text-rose-600 sm:mr-auto sm:w-auto dark:text-rose-400">
              {error}
            </p>
          )}
          {changed && (
            <button
              type="button"
              onClick={() => setForm(original)}
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-surface-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Undo changes
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-surface-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Award className="h-3.5 w-3.5" />}
            {saving ? "Issuing..." : confirmLabel}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
