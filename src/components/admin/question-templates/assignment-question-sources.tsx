"use client";

import { useState } from "react";
import { Layers, Loader2, Plus, Wand2 } from "lucide-react";
import { generateQuizQuestions } from "@/lib/data/ai-api";
import type { TaskQuestion } from "@/lib/data/tasks-api";
import { generatedToTaskQuestion } from "@/lib/data/question-convert";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "./modal-shell";
import { QuestionListEditor } from "./question-list-editor";
import { SaveTemplateButton, type SaveTemplateDefaults } from "./save-template-dialog";
import { TemplatePickerModal } from "./template-picker-modal";

interface Props {
  /** The questions currently on screen, in template shape. */
  getQuestions: () => TaskQuestion[];
  onImport: (questions: TaskQuestion[]) => void;
  defaults: SaveTemplateDefaults;
  source: "COURSE_ASSIGNMENT" | "ASSESSMENT";
}

/**
 * The three ways to reuse questions while authoring an assignment or assessment:
 * import a saved template, generate with AI, or save what is there as a template.
 */
export function AssignmentQuestionSources({ getQuestions, onImport, defaults, source }: Props) {
  const [mode, setMode] = useState<"template" | "ai" | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setMode("template")} className={TPL_BTN_GHOST}>
        <Layers className="h-3.5 w-3.5" /> Import template
      </button>
      <button type="button" onClick={() => setMode("ai")} className={TPL_BTN_GHOST}>
        <Wand2 className="h-3.5 w-3.5" /> Generate with AI
      </button>
      <SaveTemplateButton source={source} defaults={defaults} getQuestions={getQuestions} />

      {mode === "template" && <TemplatePickerModal onClose={() => setMode(null)} onImport={(q) => onImport(q)} />}
      {mode === "ai" && <AiGenerateDialog defaults={defaults} onClose={() => setMode(null)} onImport={onImport} />}
    </div>
  );
}

function AiGenerateDialog({
  defaults,
  onClose,
  onImport,
}: {
  defaults: SaveTemplateDefaults;
  onClose: () => void;
  onImport: (q: TaskQuestion[]) => void;
}) {
  const [courseTitle, setCourseTitle] = useState(defaults.courseTitle ?? "");
  const [topic, setTopic] = useState(defaults.topic ?? defaults.title ?? "");
  const [difficulty, setDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [counts, setCounts] = useState({ mcq: 3, medium: 0, coding: 0 });
  const [draft, setDraft] = useState<TaskQuestion[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = counts.mcq + counts.medium + counts.coding;

  const generate = async () => {
    if (!courseTitle.trim() || !topic.trim()) return setError("Enter a course and a topic first.");
    if (total < 1 || total > 15) return setError("Choose between 1 and 15 questions in total.");
    setBusy(true);
    setError(null);
    try {
      const res = await generateQuizQuestions({
        courseTitle: courseTitle.trim(),
        topic: topic.trim(),
        difficulty,
        mcqCount: counts.mcq,
        mediumCount: counts.medium,
        codingCount: counts.coding,
      });
      setDraft(res.questions.map(generatedToTaskQuestion));
      setWarnings(res.warnings ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const LABEL = "block text-[11px] font-semibold text-slate-600 dark:text-slate-300";

  return (
    <ModalShell
      title="Generate questions with AI"
      subtitle="Review and edit the draft, then add it."
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          {draft.length > 0 && (
            <SaveTemplateButton
              source="AI_STUDIO"
              defaults={{ ...defaults, courseTitle, topic, title: `${topic} - AI draft` }}
              getQuestions={() => draft}
            />
          )}
          <button type="button" onClick={onClose} className={TPL_BTN_GHOST}>Cancel</button>
          <button
            type="button"
            disabled={draft.length === 0}
            className={TPL_BTN}
            onClick={() => {
              onImport(draft);
              onClose();
            }}
          >
            <Plus className="h-3.5 w-3.5" /> Add {draft.length || ""} question{draft.length === 1 ? "" : "s"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Course
          <input value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} maxLength={160} className={`${TPL_INPUT} mt-1`} />
        </label>
        <label className={LABEL}>
          Topic
          <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} className={`${TPL_INPUT} mt-1`} />
        </label>
        <label className={LABEL}>
          Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)} className={`${TPL_INPUT} mt-1`}>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(["mcq", "medium", "coding"] as const).map((k) => (
            <label key={k} className={`${LABEL} capitalize`}>
              {k === "mcq" ? "MCQ" : k}
              <input
                type="number"
                min={0}
                max={10}
                value={counts[k]}
                onChange={(e) => setCounts((c) => ({ ...c, [k]: Math.max(0, Math.min(10, Number(e.target.value) || 0)) }))}
                className={`${TPL_INPUT} mt-1`}
              />
            </label>
          ))}
        </div>
      </div>
      <button type="button" onClick={generate} disabled={busy} className={`${TPL_BTN} mt-3`}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
        {busy ? "Generating…" : draft.length ? "Generate again" : "Generate"}
      </button>
      {error && <p role="alert" className="mt-3 text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
      {warnings.map((w) => (
        <p key={w} className="mt-2 text-xs text-amber-700 dark:text-amber-300">{w}</p>
      ))}
      {draft.length > 0 && (
        <div className="mt-4">
          <QuestionListEditor questions={draft} onChange={setDraft} />
        </div>
      )}
    </ModalShell>
  );
}
