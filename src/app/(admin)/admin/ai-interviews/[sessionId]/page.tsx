"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { getInterviewResult, type ResultDetail } from "@/lib/data/admin-interviews-api";
import { SCORE_LABELS, downloadInterviewReportPdf, formatDuration } from "@/lib/utils/interview-report-pdf";
import { BTN, BTN_GHOST, CARD, MUTED, Status, errorText, label, useLoad } from "@/components/staff/ui";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN") : "Not finished");
const HEADING = "text-sm font-black text-slate-900 dark:text-white";
const TEXT = "whitespace-pre-wrap break-words text-xs text-slate-700 dark:text-slate-300";

function Bullets({ title, items }: { title: string; items: string[] | null | undefined }) {
  return (
    <section className={CARD}>
      <h2 className={HEADING}>{title}</h2>
      {items?.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-4">
          {items.map((x, i) => <li key={i} className={TEXT}>{x}</li>)}
        </ul>
      ) : (
        <p className={`mt-2 text-xs ${MUTED}`}>None recorded.</p>
      )}
    </section>
  );
}

function DownloadButton({ data, report }: { data: ResultDetail; report: NonNullable<ResultDetail["report"]> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      await downloadInterviewReportPdf({
        overallScore: report.overallScore,
        readinessVerdict: report.readinessVerdict,
        categoryScores: {
          technicalKnowledge: 0, problemSolving: 0, communication: 0, answerQuality: 0, confidence: 0,
          ...report.categoryScores,
        },
        strengths: report.strengths ?? [],
        weaknesses: report.weaknesses ?? [],
        recommendedTopics: report.recommendedTopics ?? [],
        improvementPlan: report.improvementPlan ?? [],
        studentName: data.student.name,
        session: data.session,
        answers: data.answers,
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className={BTN} disabled={busy} onClick={download}>
        <Download className="h-3.5 w-3.5" /> {busy ? "Preparing…" : "Download PDF"}
      </button>
      {error ? <p role="alert" className="w-full text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
    </>
  );
}

function Result({ data }: { data: ResultDetail }) {
  const { student, session, report, answers } = data;
  const facts: [string, string][] = [
    ["Status", label(session.status)],
    ["Technology", session.technology],
    ["Interview type", label(session.type)],
    ["Experience", session.experience],
    ["Started", when(session.startedAt)],
    ["Completed", when(session.completedAt)],
    ["Time taken", formatDuration(session.durationSeconds)],
    ["Planned time", session.plannedMinutes ? `${session.plannedMinutes} min` : "Not recorded"],
    ["Questions answered", `${session.questionsAnswered} of ${session.questionsAsked}`],
    ["Attempt", session.attemptNumber ? String(session.attemptNumber) : "Not recorded"],
    ["Resume used", session.hasResume === null ? "Not recorded" : session.hasResume ? "Yes" : "No"],
  ];

  return (
    <>
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-black text-slate-900 dark:text-white">{student.name}</h2>
            <p className={`break-all text-xs ${MUTED}`}>{student.email}{student.phone ? ` · ${student.phone}` : ""}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className={BTN_GHOST} href={`/admin/students/${student.id}`}>Student profile</Link>
            {report ? <DownloadButton data={data} report={report} /> : null}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className={`text-[10px] font-bold uppercase ${MUTED}`}>{k}</dt>
              <dd className="break-words text-xs font-bold text-slate-900 dark:text-white">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {report ? (
        <>
          <section className={CARD}>
            <h2 className={HEADING}>Performance evaluation</h2>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="text-4xl font-black text-[#2563EB] dark:text-blue-400">{report.overallScore}%</span>
              <span className="min-w-0 text-sm font-bold text-slate-800 dark:text-slate-200">{report.readinessVerdict}</span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(Object.keys(SCORE_LABELS) as (keyof typeof SCORE_LABELS)[]).map((key) => {
                const score = report.categoryScores?.[key];
                return (
                  <div key={key}>
                    <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300">
                      <span>{SCORE_LABELS[key]}</span>
                      <b>{typeof score === "number" ? `${score}%` : "Not scored"}</b>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full bg-[#2563EB]" style={{ width: `${Math.min(100, Math.max(0, score ?? 0))}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            <Bullets title="Strengths" items={report.strengths} />
            <Bullets title="Weaknesses" items={report.weaknesses} />
            <Bullets title="Recommended topics" items={report.recommendedTopics} />
            <Bullets title="Improvement plan" items={report.improvementPlan} />
          </div>
        </>
      ) : (
        <p role="status" className={`${CARD} text-xs font-semibold text-amber-700 dark:text-amber-300`}>
          {session.status === "COMPLETED"
            ? "The AI evaluation for this interview is not available."
            : session.status === "IN_PROGRESS"
              ? "This interview has not been finished, so there is no score or feedback yet."
              : "This interview was interrupted before it could be scored."}
        </p>
      )}

      <section className="space-y-3">
        <h2 className={HEADING}>Questions and answers</h2>
        {answers.length === 0 ? <p className={`text-xs ${MUTED}`}>No answers were submitted.</p> : null}
        {answers.map((a, i) => (
          <article key={`${a.order}-${i}`} className={CARD}>
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 whitespace-pre-wrap break-words text-xs font-bold text-slate-900 dark:text-white">
                {i + 1}. {a.question}
              </p>
              {/* Answers are only scored when the interview is evaluated. */}
              <span className="shrink-0 text-xs font-black text-[#2563EB] dark:text-blue-400">{report ? `${a.score}%` : "Not scored"}</span>
            </div>
            {a.topic ? <p className={`mt-1 text-[11px] ${MUTED}`}>{a.topic}</p> : null}
            <h3 className={`mt-3 text-[10px] font-bold uppercase ${MUTED}`}>Answer</h3>
            <p className={TEXT}>{a.answer || "No answer given."}</p>
            {a.feedback ? (
              <>
                <h3 className={`mt-3 text-[10px] font-bold uppercase ${MUTED}`}>AI feedback</h3>
                <p className={TEXT}>{a.feedback}</p>
              </>
            ) : null}
          </article>
        ))}
        {session.unansweredQuestion ? (
          <p className={`${CARD} ${TEXT}`}><b>Unanswered:</b> {session.unansweredQuestion}</p>
        ) : null}
      </section>
    </>
  );
}

export default function AdminInterviewResultPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const load = useCallback(() => getInterviewResult(sessionId), [sessionId]);
  const { data, error, loading, reload } = useLoad(load);
  // Opening another notification keeps this page mounted; never show the previous record meanwhile.
  const current = data && data.id === sessionId ? data : null;

  return (
    <>
      <DashboardTopbar title="Interview result" subtitle={current ? `${current.student.name} · ${current.session.technology}` : "AI mock interview"} />
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-4 p-4 sm:p-6 lg:p-8">
        <Link href="/admin/ai-interviews" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline dark:text-blue-400">
          <ArrowLeft className="h-3.5 w-3.5" /> All interviews
        </Link>
        <Status loading={loading && !current} error={error} />
        {error ? <button type="button" className={BTN_GHOST} onClick={reload}>Try again</button> : null}
        {current && !error ? <Result data={current} /> : null}
      </div>
    </>
  );
}
