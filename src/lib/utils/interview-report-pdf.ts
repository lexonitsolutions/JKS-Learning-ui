/** Builds a selectable-text PDF of a mock interview report with jsPDF. */
import type { InterviewReport } from "@/lib/data/ai-api";

export const SCORE_LABELS: Record<keyof InterviewReport["categoryScores"], string> = {
  communication: "Communication",
  technicalKnowledge: "Technical knowledge",
  problemSolving: "Problem solving",
  confidence: "Confidence and clarity",
  answerQuality: "Answer quality",
};

export function formatDuration(seconds?: number | null): string {
  if (seconds === null || seconds === undefined) return "Not recorded";
  const m = Math.floor(seconds / 60);
  return m ? `${m} min ${seconds % 60} sec` : `${seconds} sec`;
}

/** The built-in PDF fonts cover Latin-1 only; swap common typography and drop the rest. */
const latin = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/•/g, "-")
    .replace(/₹/g, "Rs ")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");

export async function downloadInterviewReportPdf(report: InterviewReport) {
  const { default: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const margin = 16;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const bottom = doc.internal.pageSize.getHeight() - margin;
  let y = margin;

  const write = (text: string, opts: { size?: number; bold?: boolean; color?: [number, number, number]; gap?: number } = {}) => {
    const size = opts.size ?? 10;
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(opts.color ?? [30, 41, 59]));
    const lineHeight = size * 0.46;
    for (const line of doc.splitTextToSize(latin(text), width) as string[]) {
      if (y + lineHeight > bottom) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y + lineHeight * 0.75);
      y += lineHeight;
    }
    y += opts.gap ?? 1.2;
  };
  const heading = (text: string) => {
    y += 3;
    if (y > bottom - 20) {
      doc.addPage();
      y = margin;
    }
    write(text, { size: 13, bold: true, color: [37, 99, 235], gap: 2 });
  };
  const list = (items: string[]) =>
    items.length ? items.forEach((i) => write(`-  ${i}`)) : write("Nothing to report.", { color: [100, 116, 139] });

  const s = report.session;
  write("JKS Learning - AI Mock Interview Report", { size: 17, bold: true, gap: 3 });
  write(`Student: ${report.studentName ?? "Student"}`, { bold: true });
  write(`Date: ${new Date(s.startedAt).toLocaleString("en-IN")}`);
  write(`Interview: ${s.technology} | ${s.type} | ${s.experience}`);
  if (s.attemptNumber) write(`Attempt number: ${s.attemptNumber}`);
  write(`Duration: ${formatDuration(s.durationSeconds)}${s.plannedMinutes ? ` (planned ${s.plannedMinutes} min)` : ""}`);
  write(`Questions asked: ${s.questionsAsked ?? report.answers.length} | Questions answered: ${s.questionsAnswered ?? report.answers.length}`);

  heading("Scores");
  write(`Overall score: ${report.overallScore} / 100`, { size: 12, bold: true });
  (Object.keys(SCORE_LABELS) as (keyof typeof SCORE_LABELS)[]).forEach((k) => {
    const v = report.categoryScores?.[k];
    if (typeof v === "number") write(`${SCORE_LABELS[k]}: ${v} / 100`);
  });
  if (report.readinessVerdict) write(`Verdict: ${report.readinessVerdict}`, { bold: true });

  heading("Strengths");
  list(report.strengths);
  heading("Weaknesses");
  list(report.weaknesses);
  heading("Improvement suggestions");
  list(Array.isArray(report.improvementPlan) ? report.improvementPlan : []);
  heading("Recommended topics to study");
  list(report.recommendedTopics);

  heading("Question-by-question analysis");
  report.answers.forEach((a, i) => {
    write(`Q${i + 1}. ${a.question}`, { bold: true });
    write(`Your answer: ${a.answer}`);
    write(`Score: ${a.score} / 100${a.feedback ? ` - ${a.feedback}` : ""}`, { color: [71, 85, 105], gap: 4 });
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${p} of ${pages}`, margin + width, bottom + 8, { align: "right" });
  }

  const slug = latin(report.studentName ?? "student").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  doc.save(`interview-report-${slug}${s.attemptNumber ? `-attempt-${s.attemptNumber}` : ""}.pdf`);
}
