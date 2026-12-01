"use client";

import { useEffect, useState } from "react";
import { Download, Loader2, Search } from "lucide-react";
import {
  getTemplate,
  listTemplates,
  TEMPLATE_SOURCE_LABEL,
  type TemplateDetail,
  type TemplateSummary,
} from "@/lib/data/assessment-templates-api";
import type { TaskQuestion } from "@/lib/data/tasks-api";
import { cloneTaskQuestions } from "@/lib/data/question-convert";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "./modal-shell";
import { QUESTION_TYPE_LABEL } from "./question-list-editor";

interface Props {
  onClose: () => void;
  /** Receives independent copies of the chosen questions. */
  onImport: (questions: TaskQuestion[], template: TemplateDetail) => void;
  /** Only questions passing this can be imported (e.g. quizzes take MCQ only). */
  accepts?: (q: TaskQuestion) => boolean;
  /** Shown when some questions cannot be used here. */
  acceptsHint?: string;
}

/** Search saved question templates, preview one and import selected questions. */
export function TemplatePickerModal({ onClose, onImport, accepts = () => true, acceptsHint }: Props) {
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("");
  const [type, setType] = useState("");
  const [rows, setRows] = useState<TemplateSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<TemplateDetail | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(() => {
      listTemplates({ search, source, type })
        .then((r) => {
          if (stale) return;
          setRows(r);
          setError(null);
        })
        .catch((e) => {
          if (stale) return;
          setRows([]);
          setError(e instanceof Error ? e.message : "Could not load templates.");
        });
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [search, source, type]);

  const open = async (id: string) => {
    setOpening(id);
    setError(null);
    try {
      const t = await getTemplate(id);
      setDetail(t);
      setSelected(new Set(t.questions.map((q, i) => (accepts(q) ? i : -1)).filter((i) => i >= 0)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open that template.");
    } finally {
      setOpening(null);
    }
  };

  const toggle = (i: number) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const unusable = detail ? detail.questions.filter((q) => !accepts(q)).length : 0;

  return (
    <ModalShell
      title={detail ? detail.title : "Import from a template"}
      subtitle={detail ? `${detail.questionCount} questions` : "Saved from AI Studio, assessments, quizzes and course assignments."}
      onClose={onClose}
      footer={
        detail ? (
          <>
            <button type="button" onClick={() => setDetail(null)} className={TPL_BTN_GHOST}>
              Back
            </button>
            <button
              type="button"
              disabled={selected.size === 0}
              className={TPL_BTN}
              onClick={() => {
                onImport(cloneTaskQuestions(detail.questions.filter((_, i) => selected.has(i))), detail);
                onClose();
              }}
            >
              <Download className="h-3.5 w-3.5" /> Import {selected.size} question{selected.size === 1 ? "" : "s"}
            </button>
          </>
        ) : undefined
      }
    >
      {error && (
        <p role="alert" className="mb-3 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {detail ? (
        <div className="space-y-2">
          {unusable > 0 && (
            <p className="rounded-xl bg-amber-50 p-3 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
              {unusable} question(s) cannot be used here. {acceptsHint}
            </p>
          )}
          {detail.questions.map((q, i) => {
            const ok = accepts(q);
            return (
              <label
                key={q.id ?? i}
                className={`flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 ${ok ? "cursor-pointer" : "opacity-50"}`}
              >
                <input type="checkbox" disabled={!ok} checked={selected.has(i)} onChange={() => toggle(i)} className="mt-0.5 accent-[#2563EB]" />
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {QUESTION_TYPE_LABEL[q.type] ?? q.type} · {q.maxPoints ?? 1} marks
                  </span>
                  <span className="mt-0.5 block whitespace-pre-wrap font-semibold text-slate-900 dark:text-white">{q.prompt}</span>
                </span>
              </label>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, course or topic" aria-label="Search templates" className={`${TPL_INPUT} !pl-9`} />
            </div>
            <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="Filter by source" className={TPL_INPUT}>
              <option value="">All sources</option>
              {Object.entries(TEMPLATE_SOURCE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by question type" className={TPL_INPUT}>
              <option value="">All question types</option>
              {Object.entries(QUESTION_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {rows === null ? (
            <p className="flex items-center gap-2 py-6 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading templates…
            </p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No templates match.</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => void open(t.id)}
                    disabled={opening !== null}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-[#2563EB] hover:bg-blue-50/50 dark:border-slate-700 dark:hover:bg-surface-hover cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{t.title}</span>
                      <span className="block truncate text-[11px] text-slate-500">
                        {[TEMPLATE_SOURCE_LABEL[t.source], t.courseTitle, t.topic, `${t.questionCount} questions`].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {opening === t.id && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#2563EB]" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ModalShell>
  );
}
