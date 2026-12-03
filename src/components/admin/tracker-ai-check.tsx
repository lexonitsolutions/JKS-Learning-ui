"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { staffRequest } from "@/lib/api/staff-work-api";
import { BTN, CARD, MUTED, errorText } from "@/components/staff/ui";

interface Finding {
  sheet: string;
  cell: string;
  severity: "ERROR" | "WARNING";
  problem: string;
  suggestion: string;
}

interface CheckResult {
  checkedAt: string;
  courseTitle: string;
  truncated: boolean;
  rules: Finding[];
  ai: { verdict: "CORRECT" | "ISSUES" | "UNSURE"; summary: string; findings: Finding[] } | null;
  aiError: string | null;
}

const VERDICT = {
  CORRECT: { text: "AI found no problems", tone: "text-emerald-700 dark:text-emerald-300" },
  ISSUES: { text: "AI found problems", tone: "text-rose-700 dark:text-rose-300" },
  UNSURE: { text: "AI could not judge this content", tone: "text-amber-700 dark:text-amber-300" },
};

function Findings({ title, items }: { title: string; items: Finding[] }) {
  return (
    <div>
      <h4 className="text-xs font-black text-slate-900 dark:text-white">{title} ({items.length})</h4>
      {items.length === 0 ? <p className={`mt-1 text-xs ${MUTED}`}>Nothing found.</p> : null}
      <ul className="mt-1 space-y-2">
        {items.map((f, i) => (
          <li key={`${f.sheet}-${f.cell}-${i}`} className="text-xs text-slate-800 dark:text-slate-200">
            <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${f.severity === "ERROR" ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
              {f.severity === "ERROR" ? "Wrong" : "Check"}
            </span>
            <b>{[f.sheet, f.cell].filter(Boolean).join(" · ")}</b> {f.problem}
            {f.suggestion ? <span className={`block pl-1 ${MUTED}`}>{f.suggestion}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Admin: ask whether one course tracker's saved entries look right. */
export function TrackerAiCheck({ studentId, enrollmentId, unsaved }: { studentId: string; enrollmentId: string; unsaved: boolean }) {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await staffRequest<CheckResult>(`/tracker/admin/students/${encodeURIComponent(studentId)}/${encodeURIComponent(enrollmentId)}/ai-check`, "POST", {}));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BTN} onClick={run} disabled={busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} {busy ? "Checking…" : "AI check"}
        </button>
        <span className={`text-[11px] ${MUTED}`}>
          {unsaved ? "Save your changes first: the check reads the saved tracker." : "Checks whether the saved entries look right. Nothing is changed."}
        </span>
      </div>
      {error ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
      {result ? (
        <section className={`${CARD} space-y-4`} aria-live="polite">
          {result.ai ? (
            <div>
              <p className={`text-sm font-black ${VERDICT[result.ai.verdict].tone}`}>{VERDICT[result.ai.verdict].text}</p>
              {result.ai.summary ? <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{result.ai.summary}</p> : null}
            </div>
          ) : (
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{result.aiError}</p>
          )}
          <Findings title="Definite mistakes found by automatic checks" items={result.rules} />
          {result.ai ? <Findings title="AI review" items={result.ai.findings} /> : null}
          <p className={`text-[11px] ${MUTED}`}>
            {result.truncated ? "The tracker is large, so the AI reviewed only the first part. " : ""}
            AI can be wrong in both directions. Confirm each point before acting on it. Checked {new Date(result.checkedAt).toLocaleString("en-IN")}.
          </p>
        </section>
      ) : null}
    </div>
  );
}
