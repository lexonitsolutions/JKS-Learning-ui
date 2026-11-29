"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { extractInterviewResume } from "@/lib/data/interview-api";
import {
  MAX_INTERVIEW_RESUME_BYTES,
  getInterviewResume,
  removeInterviewResume,
  saveInterviewResume,
  type InterviewResume,
} from "@/lib/utils/interview-resume-store";
import { ModalShell } from "@/components/admin/question-templates/modal-shell";

interface Props {
  resume: InterviewResume | null;
  onChange: (resume: InterviewResume | null) => void;
  disabled?: boolean;
}

const BTN =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-surface-hover";

/** Optional resume: upload, preview and remove. Stored in this browser only. */
export function ResumeUpload({ resume, onChange, disabled }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    // localStorage is only readable after mount.
    onChange(getInterviewResume());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNote(null);
    if (!/\.(pdf|docx|txt)$/i.test(file.name)) {
      setError("Upload a PDF, DOCX or TXT file.");
      return;
    }
    if (file.size > MAX_INTERVIEW_RESUME_BYTES) {
      setError("The file must be 1.5 MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      const { text, truncated } = await extractInterviewResume(file);
      const saved = await saveInterviewResume(file, text);
      onChange(saved.resume);
      setNote(
        [
          !saved.persisted && "This browser could not keep a copy, so it will be used until you leave the page.",
          truncated && "Only the first part of a long resume is used.",
        ]
          .filter(Boolean)
          .join(" ") || null,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const openPreview = async () => {
    if (!resume) return;
    if (/\.pdf$/i.test(resume.name)) {
      // A blob URL renders in an iframe where a data URL may be blocked.
      const blob = await (await fetch(resume.dataUrl)).blob();
      setPreviewUrl(URL.createObjectURL(new Blob([blob], { type: "application/pdf" })));
    }
    setPreviewing(true);
  };

  const closePreview = () => {
    setPreviewing(false);
    setPreviewUrl(null);
  };

  return (
    <div>
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
        Resume <span className="font-normal text-slate-400">(optional)</span>
      </p>
      <div className="mt-2 rounded-xl border border-dashed border-slate-300 p-3.5 dark:border-slate-700">
        {resume ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 shrink-0 text-[#2563EB]" />
              <span className="truncate">{resume.name}</span>
              <span className="shrink-0 text-[11px] font-normal text-slate-400">{Math.ceil(resume.size / 1024)} KB</span>
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={openPreview} className={BTN}>
                <Eye className="h-3.5 w-3.5" /> Preview
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  removeInterviewResume();
                  onChange(null);
                  setNote(null);
                }}
                className={BTN}
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add your resume to be asked about your own projects and skills. You can also start without one.
            </p>
            <button type="button" onClick={() => input.current?.click()} disabled={busy || disabled} className={BTN}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {busy ? "Reading…" : "Upload resume"}
            </button>
          </div>
        )}
        <input ref={input} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        The file stays in this browser. Its text, with contact details removed, is sent to the AI only to write your questions
        and is not saved on our servers.
      </p>
      {note && <p className="mt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">{note}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {previewing && resume && (
        <ModalShell title={resume.name} onClose={closePreview} width="max-w-3xl">
          {previewUrl ? (
            <iframe src={previewUrl} title="Resume preview" className="h-[65vh] w-full rounded-xl border border-slate-200 dark:border-slate-700" />
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300">{resume.text}</pre>
          )}
        </ModalShell>
      )}
    </div>
  );
}
