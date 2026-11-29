"use client";

import { Plus, Trash2, X } from "lucide-react";
import { CodingQuestionEditor } from "@/components/admin/coding-question-editor";
import type { TaskQuestion } from "@/lib/data/tasks-api";
import { correctIndicesOf, newQuestionId } from "@/lib/data/question-convert";
import { TPL_INPUT, TPL_BTN_GHOST } from "./modal-shell";

export const QUESTION_TYPE_LABEL: Record<string, string> = {
  MCQ: "MCQ",
  SHORT_ANSWER: "Short / medium answer",
  LONG_ANSWER: "Long answer",
  FILE_UPLOAD: "File upload",
  CODING: "Coding",
};

export function blankTaskQuestion(type: TaskQuestion["type"]): TaskQuestion {
  const base = { id: newQuestionId(), type, prompt: "" };
  if (type === "MCQ") return { ...base, choices: ["", "", "", ""], correctAnswer: 0, maxPoints: 5 };
  if (type === "CODING") {
    return { ...base, language: "javascript", starterCode: "// TODO: write your solution here\n", testCases: [], maxPoints: 25 };
  }
  if (type === "FILE_UPLOAD") return { ...base, maxPoints: 50 };
  return { ...base, modelAnswer: "", maxPoints: type === "LONG_ANSWER" ? 20 : 10 };
}

interface Props {
  questions: TaskQuestion[];
  onChange: (next: TaskQuestion[]) => void;
  /** Restrict which types can be added. */
  addTypes?: TaskQuestion["type"][];
}

/** Editable list of assessment questions, used for AI drafts and saved templates. */
export function QuestionListEditor({
  questions,
  onChange,
  addTypes = ["MCQ", "SHORT_ANSWER", "LONG_ANSWER", "CODING", "FILE_UPLOAD"],
}: Props) {
  const patch = (i: number, p: Partial<TaskQuestion>) =>
    onChange(questions.map((q, idx) => (idx === i ? { ...q, ...p } : q)));

  const setCorrect = (i: number, indices: number[], multi: boolean) => {
    if (indices.length === 0) return;
    patch(i, {
      correctAnswer: indices[0],
      correctAnswers: multi ? indices : undefined,
      multipleAnswers: multi || undefined,
    });
  };

  return (
    <div className="space-y-3">
      {questions.map((q, i) => {
        const correct = q.type === "MCQ" ? correctIndicesOf(q) : [];
        const multi = Boolean(q.multipleAnswers);
        return (
          <div key={q.id} className="space-y-2 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                Q{i + 1} · {QUESTION_TYPE_LABEL[q.type] ?? q.type}
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  Marks
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={q.maxPoints ?? 1}
                    onChange={(e) => patch(i, { maxPoints: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })}
                    className={`${TPL_INPUT} !w-16 !py-1`}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onChange(questions.filter((_, idx) => idx !== i))}
                  aria-label={`Delete question ${i + 1}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              value={q.prompt}
              onChange={(e) => patch(i, { prompt: e.target.value })}
              placeholder="Question text"
              aria-label={`Question ${i + 1} text`}
              className={TPL_INPUT}
            />

            {q.type === "MCQ" && (
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <input
                    type="checkbox"
                    checked={multi}
                    onChange={(e) => setCorrect(i, e.target.checked ? correct : [correct[0]], e.target.checked)}
                    className="accent-[#2563EB]"
                  />
                  Allow multiple correct answers
                </label>
                {(q.choices ?? []).map((c, ci) => (
                  <div key={ci} className="flex items-center gap-2">
                    <input
                      type={multi ? "checkbox" : "radio"}
                      name={`correct-${q.id}`}
                      checked={correct.includes(ci)}
                      onChange={() =>
                        setCorrect(
                          i,
                          !multi ? [ci] : correct.includes(ci) ? correct.filter((x) => x !== ci) : [...correct, ci],
                          multi,
                        )
                      }
                      aria-label={`Mark option ${ci + 1} correct`}
                      className="h-3.5 w-3.5 accent-[#2563EB]"
                    />
                    <input
                      value={c}
                      onChange={(e) => patch(i, { choices: q.choices!.map((x, xi) => (xi === ci ? e.target.value : x)) })}
                      placeholder={`Option ${String.fromCharCode(65 + ci)}`}
                      className={`${TPL_INPUT} !py-1.5`}
                    />
                    {(q.choices?.length ?? 0) > 2 && (
                      <button
                        type="button"
                        aria-label={`Remove option ${ci + 1}`}
                        onClick={() => {
                          const next = correct.filter((x) => x !== ci).map((x) => (x > ci ? x - 1 : x));
                          const safe = next.length ? next : [0];
                          patch(i, {
                            choices: q.choices!.filter((_, xi) => xi !== ci),
                            correctAnswer: safe[0],
                            correctAnswers: multi ? safe : undefined,
                          });
                        }}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {(q.choices?.length ?? 0) < 6 && (
                  <button
                    type="button"
                    onClick={() => patch(i, { choices: [...(q.choices ?? []), ""] })}
                    className="text-[11px] font-bold text-[#2563EB] cursor-pointer"
                  >
                    + Add option
                  </button>
                )}
              </div>
            )}

            {(q.type === "SHORT_ANSWER" || q.type === "LONG_ANSWER") && (
              <textarea
                rows={2}
                value={q.modelAnswer ?? ""}
                onChange={(e) => patch(i, { modelAnswer: e.target.value })}
                placeholder="Model answer (staff only)"
                aria-label={`Question ${i + 1} model answer`}
                className={TPL_INPUT}
              />
            )}

            {q.type === "CODING" && (
              <CodingQuestionEditor
                value={{
                  language: q.language ?? "javascript",
                  starterCode: q.starterCode ?? "",
                  instructions: q.instructions ?? "",
                  tests: q.testCases ?? [],
                  reference: q.referenceSolution ?? "",
                }}
                onChange={(p) =>
                  patch(i, {
                    ...(p.language !== undefined ? { language: p.language } : {}),
                    ...(p.starterCode !== undefined ? { starterCode: p.starterCode } : {}),
                    ...(p.instructions !== undefined ? { instructions: p.instructions } : {}),
                    ...(p.tests !== undefined ? { testCases: p.tests } : {}),
                    ...(p.reference !== undefined ? { referenceSolution: p.reference } : {}),
                  })
                }
              />
            )}

            <input
              value={q.explanation ?? ""}
              onChange={(e) => patch(i, { explanation: e.target.value })}
              placeholder="Explanation (optional)"
              aria-label={`Question ${i + 1} explanation`}
              className={`${TPL_INPUT} !py-1.5`}
            />
          </div>
        );
      })}

      <div className="flex flex-wrap gap-2">
        {addTypes.map((t) => (
          <button key={t} type="button" onClick={() => onChange([...questions, blankTaskQuestion(t)])} className={TPL_BTN_GHOST}>
            <Plus className="h-3.5 w-3.5" /> {QUESTION_TYPE_LABEL[t]}
          </button>
        ))}
      </div>
    </div>
  );
}
