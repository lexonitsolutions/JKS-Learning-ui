/**
 * Converts questions between the three shapes the app authors them in:
 * assessment/template questions (TaskQuestion), course section assignment
 * questions, and Explore quiz questions. Every conversion returns fresh copies
 * with new ids, so importing a template can never alter the original.
 */
import type { TaskQuestion } from "./tasks-api";
import type { SectionAssignment } from "./courses-store";
import type { QuizDraftQuestion } from "./explore-quizzes-api";
import type { GeneratedQuestion, GeneratedQuizItem } from "./ai-api";
import { toLanguageId } from "@/lib/utils/coding-question";

export type SectionQuestion = NonNullable<SectionAssignment["questions"]>[number] & {
  maxPoints?: number;
  explanation?: string;
};

export const newQuestionId = (prefix = "q") =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Indices of the correct options of a choice question, always at least one. */
export function correctIndicesOf(q: {
  choices?: string[];
  correctAnswer?: number;
  correctAnswers?: number[];
  correctIndex?: number;
  correctIndices?: number[];
}): number[] {
  const count = q.choices?.length ?? 0;
  const many = (q.correctAnswers ?? q.correctIndices ?? []).filter((i) => i >= 0 && i < count);
  const multi = (q.correctAnswers?.length ?? 0) > 0 || (q.correctIndices?.length ?? 0) > 1;
  if (multi && many.length) return Array.from(new Set(many));
  const one = typeof q.correctAnswer === "number" ? q.correctAnswer : q.correctIndex;
  if (typeof one === "number" && one >= 0 && one < count) return [one];
  return many.length ? [many[0]] : [0];
}

/* ── Course section assignments ─────────────────────────────────────── */

export function sectionToTaskQuestion(q: SectionQuestion, fallbackType = ""): TaskQuestion {
  const raw = `${q.type || fallbackType}`.toLowerCase();
  const base = {
    id: newQuestionId(),
    prompt: (q.prompt || "").trim(),
    explanation: q.explanation || undefined,
  };
  const points = (d: number) => (typeof q.maxPoints === "number" && q.maxPoints > 0 ? Math.min(q.maxPoints, 100) : d);

  if (raw.includes("cod")) {
    const tests = (q.structuredTestCases ?? []).map((t) => ({
      input: t.input,
      expectedOutput: t.output,
      hidden: !!t.isHidden,
    }));
    return {
      ...base,
      type: "CODING",
      language: toLanguageId(q.language, base.prompt),
      starterCode: q.starterCode ?? "",
      instructions: q.instructions,
      testCases: tests,
      referenceSolution: q.solutionCode || undefined,
      maxPoints: points(25),
    };
  }
  if (raw.includes("file") || raw.includes("upload") || raw.includes("project")) {
    return { ...base, type: "FILE_UPLOAD", maxPoints: points(50) };
  }
  if (raw.includes("long")) return { ...base, type: "LONG_ANSWER", modelAnswer: q.modelAnswer || "", maxPoints: points(20) };
  if (raw.includes("short")) return { ...base, type: "SHORT_ANSWER", modelAnswer: q.modelAnswer || "", maxPoints: points(10) };

  const choices = (q.choices ?? []).map((c) => c.trim()).filter(Boolean);
  const multi = raw.includes("select") || raw.includes("multi-choice");
  const correct = correctIndicesOf({
    choices,
    correctIndex: q.correctIndex,
    correctIndices: multi ? q.correctIndices : undefined,
  });
  return {
    ...base,
    type: "MCQ",
    choices,
    correctAnswer: correct[0],
    ...(multi ? { correctAnswers: correct, multipleAnswers: true } : {}),
    maxPoints: points(multi ? 10 : 5),
  };
}

export function taskToSectionQuestion(q: TaskQuestion): SectionQuestion {
  const base: SectionQuestion = {
    id: newQuestionId(),
    prompt: q.prompt,
    choices: [],
    correctIndex: 0,
    correctIndices: [0],
    modelAnswer: q.modelAnswer ?? "",
    keywords: "",
    language: "JavaScript",
    starterCode: "",
    testCases: "",
    structuredTestCases: [],
    solutionCode: "",
    fileTypes: ".zip, .pdf, .docx",
    maxFileSizeMb: 25,
    checklist: "",
    rubric: "",
    minWords: 50,
    maxPoints: q.maxPoints,
    explanation: q.explanation ?? "",
  };

  switch (q.type) {
    case "MCQ": {
      const correct = correctIndicesOf(q);
      const multi = Boolean(q.multipleAnswers) || correct.length > 1;
      return {
        ...base,
        type: multi ? "Multiple Select (Multi-Choice)" : "Multiple Choice (MCQ)",
        choices: [...(q.choices ?? [])],
        correctIndex: correct[0],
        correctIndices: correct,
      };
    }
    case "CODING":
      return {
        ...base,
        type: "Coding Challenge / Test",
        language: q.language ?? "javascript",
        starterCode: q.starterCode ?? "",
        instructions: q.instructions,
        structuredTestCases: (q.testCases ?? []).map((t) => ({
          input: t.input,
          output: t.expectedOutput,
          isHidden: !!t.hidden,
        })),
        solutionCode: q.referenceSolution ?? "",
      };
    case "LONG_ANSWER":
      return { ...base, type: "Long Answer / Comprehensive" };
    case "FILE_UPLOAD":
      return { ...base, type: "Project / File Upload" };
    default:
      return { ...base, type: "Short Answer Question" };
  }
}

/* ── Explore quizzes (choice questions only) ────────────────────────── */

export const isQuizCompatible = (q: TaskQuestion) =>
  q.type === "MCQ" && (q.choices?.filter((c) => c.trim()).length ?? 0) >= 2;

export function taskToQuizQuestion(q: TaskQuestion): QuizDraftQuestion {
  const correct = correctIndicesOf(q);
  return {
    id: newQuestionId(),
    prompt: q.prompt,
    choices: [...(q.choices ?? [])],
    correctIndex: correct[0],
    correctIndices: correct,
    multipleAnswers: Boolean(q.multipleAnswers) || correct.length > 1,
    explanation: q.explanation ?? "",
  };
}

export function quizToTaskQuestion(q: QuizDraftQuestion): TaskQuestion {
  const correct = correctIndicesOf(q);
  const multi = Boolean(q.multipleAnswers) || correct.length > 1;
  return {
    id: newQuestionId(),
    type: "MCQ",
    prompt: q.prompt.trim(),
    choices: q.choices.map((c) => c.trim()),
    correctAnswer: correct[0],
    ...(multi ? { correctAnswers: correct, multipleAnswers: true } : {}),
    explanation: q.explanation || undefined,
    maxPoints: multi ? 2 : 1,
  };
}

/* ── AI generator output ────────────────────────────────────────────── */

export function generatedToTaskQuestion(q: GeneratedQuestion): TaskQuestion {
  const base = { id: newQuestionId("ai-q"), maxPoints: q.marks || 5, explanation: q.explanation };
  if (q.type === "MCQ" && q.options?.length) {
    const correct = q.options.findIndex((o) => o === q.correctAnswer);
    return { ...base, type: "MCQ", prompt: q.question, choices: [...q.options], correctAnswer: correct >= 0 ? correct : 0 };
  }
  if (q.type === "CODING") {
    // Everything coding-specific is kept: language, partly-complete starter code,
    // instructions, tests (including which are hidden) and the reference solution.
    return {
      ...base,
      type: "CODING",
      prompt: q.question,
      language: q.language,
      starterCode: q.starterCode ?? "",
      instructions: q.instructions,
      testCases: q.testCases ?? [],
      referenceSolution: q.referenceSolution,
    };
  }
  /* The "Medium" question type is stored as SHORT_ANSWER so existing records keep their meaning. */
  return { ...base, type: "SHORT_ANSWER", prompt: q.question, modelAnswer: q.correctAnswer || q.explanation };
}

export function quizItemToTaskQuestion(q: GeneratedQuizItem): TaskQuestion {
  return { ...quizToTaskQuestion(q), maxPoints: q.marks || (q.multipleAnswers ? 2 : 1) };
}

/** Copies template questions for reuse: same content, new ids. */
export const cloneTaskQuestions = (questions: TaskQuestion[]): TaskQuestion[] =>
  questions.map((q) => ({ ...structuredClone(q), id: newQuestionId() }));
