"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { createTemplate, updateTemplate, type TemplateDetail } from "@/lib/data/assessment-templates-api";
import type { TaskQuestion } from "@/lib/data/tasks-api";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "./modal-shell";
import { QuestionListEditor, blankTaskQuestion } from "./question-list-editor";

interface Props {
  /** null creates a new template written by hand. */
  template: TemplateDetail | null;
  onClose: () => void;
  onSaved: () => void;
}

const LABEL = "block text-[11px] font-semibold text-slate-600 dark:text-slate-300";

export function TemplateEditorModal({ template, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(template?.title ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [courseTitle, setCourseTitle] = useState(template?.courseTitle ?? "");
  const [topic, setTopic] = useState(template?.topic ?? "");
  const [questions, setQuestions] = useState<TaskQuestion[]>(
    () => structuredClone(template?.questions ?? [blankTaskQuestion("MCQ")]),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (title.trim().length < 2) {
      setError("Give the template a name.");
      return;
    }
    if (questions.length === 0) {
      setError("A template needs at least one question.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (template) {
        // The course link is only rewritten when the name was actually changed.
        const courseChanged = courseTitle.trim() !== (template.courseTitle ?? "");
        await updateTemplate(template.id, {
          title: title.trim(),
          description,
          topic,
          ...(courseChanged ? { courseId: "", courseTitle: courseTitle.trim() } : {}),
          questions,
        });
      } else {
        await createTemplate({
          title: title.trim(),
          description: description.trim() || undefined,
          courseTitle: courseTitle.trim() || undefined,
          topic: topic.trim() || undefined,
          source: "MANUAL",
          questions,
        });
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the template.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={template ? "Edit template" : "New question template"}
      subtitle="Changes here never alter assessments or quizzes already created from this template."
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          {error && (
            <p role="alert" className="mr-auto max-w-md text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <button type="button" onClick={onClose} className={TPL_BTN_GHOST}>Cancel</button>
          <button type="button" onClick={save} disabled={busy} className={TPL_BTN}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
          </button>
        </>
      }
    >
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={`${LABEL} sm:col-span-2`}>
          Template name
          <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={`${TPL_INPUT} mt-1`} />
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          Description
          <textarea rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} className={`${TPL_INPUT} mt-1`} />
        </label>
        <label className={LABEL}>
          Associated course
          <input value={courseTitle} maxLength={160} onChange={(e) => setCourseTitle(e.target.value)} className={`${TPL_INPUT} mt-1`} />
        </label>
        <label className={LABEL}>
          Subject / topic
          <input value={topic} maxLength={160} onChange={(e) => setTopic(e.target.value)} className={`${TPL_INPUT} mt-1`} />
        </label>
      </div>
      <QuestionListEditor questions={questions} onChange={setQuestions} />
    </ModalShell>
  );
}
