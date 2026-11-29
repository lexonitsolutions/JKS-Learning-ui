"use client";

import { useState } from "react";
import { CheckCircle2, Layers, Loader2, Save } from "lucide-react";
import { createTemplate, type TemplateSource } from "@/lib/data/assessment-templates-api";
import type { TaskQuestion } from "@/lib/data/tasks-api";
import { cloneTaskQuestions } from "@/lib/data/question-convert";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "./modal-shell";

export interface SaveTemplateDefaults {
  title?: string;
  description?: string;
  courseId?: string;
  courseTitle?: string;
  topic?: string;
}

interface Props {
  /** Read when the dialog opens, so it always saves what is on screen now. */
  getQuestions: () => TaskQuestion[];
  source: TemplateSource;
  defaults?: SaveTemplateDefaults;
  label?: string;
  className?: string;
}

const isDbId = (id?: string) => !!id && /^[a-f0-9]{24}$/i.test(id);

/** "Save as template" button with its naming dialog. */
export function SaveTemplateButton({ getQuestions, source, defaults, label = "Save as template", className }: Props) {
  const [open, setOpen] = useState(false);
  const [questions, setQuestions] = useState<TaskQuestion[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    const qs = getQuestions().filter((q) => q.prompt.trim());
    setQuestions(qs);
    setTitle(defaults?.title ?? "");
    setDescription(defaults?.description ?? "");
    setSubject(defaults?.topic ?? "");
    setSaved(false);
    setError(qs.length ? null : "Add at least one question with text before saving a template.");
    setOpen(true);
  };

  const save = async () => {
    if (busy) return;
    if (title.trim().length < 2) {
      setError("Give the template a name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createTemplate({
        title: title.trim().slice(0, 120),
        description: description.trim().slice(0, 500) || undefined,
        courseId: isDbId(defaults?.courseId) ? defaults!.courseId : undefined,
        courseTitle: defaults?.courseTitle?.slice(0, 160) || undefined,
        topic: subject.trim().slice(0, 160) || undefined,
        source,
        questions: cloneTaskQuestions(questions),
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the template.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={start} className={className ?? TPL_BTN_GHOST}>
        <Layers className="h-3.5 w-3.5" /> {label}
      </button>
      {open && (
        <ModalShell
          title="Save as question template"
          subtitle={`${questions.length} question(s). Saving makes an independent copy.`}
          onClose={() => setOpen(false)}
          width="max-w-lg"
          footer={
            <>
              <button type="button" onClick={() => setOpen(false)} className={TPL_BTN_GHOST}>
                {saved ? "Done" : "Cancel"}
              </button>
              {!saved && (
                // Not a submit button: this dialog can sit inside another form.
                <button type="button" onClick={save} disabled={busy || questions.length === 0} className={TPL_BTN}>
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save template
                </button>
              )}
            </>
          }
        >
          {saved ? (
            <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5" /> Template saved. It is now available wherever questions can be imported.
            </p>
          ) : (
            <div className="space-y-3">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Template name
                <input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={`${TPL_INPUT} mt-1`} />
              </label>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Description
                <textarea rows={3} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} className={`${TPL_INPUT} mt-1`} />
              </label>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Subject / topic
                <input value={subject} maxLength={160} onChange={(e) => setSubject(e.target.value)} className={`${TPL_INPUT} mt-1`} />
              </label>
              {defaults?.courseTitle && <p className="text-[11px] text-slate-500">Course: {defaults.courseTitle}</p>}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-3 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </ModalShell>
      )}
    </>
  );
}
