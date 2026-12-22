"use client";

import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { TrackerOverview } from "@/components/tracker/tracker-overview";
import { TrackerWorkspace } from "@/components/tracker/tracker-workspace";
import { TrackerAiCheck } from "@/components/admin/tracker-ai-check";
import { TrackerProgressCard } from "@/components/tracker/tracker-progress-card";
import { exportStudentTrackers, listTrackers, type TrackerSummary } from "@/lib/data/tracker-api";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Admin view of one student's trackers: choose a course, review, edit, download. */
export function StudentTrackerPanel({ studentId, studentName }: { studentId: string; studentName: string }) {
  const [list, setList] = useState<TrackerSummary[] | null>(null);
  const [selected, setSelected] = useState<string>("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listTrackers({ kind: "admin", studentId })
      .then((l) => {
        if (cancelled) return;
        setList(l);
        setSelected((s) => s || (l.length === 1 ? l[0].enrollmentId : ""));
      })
      .catch((e) => {
        if (cancelled) return;
        setList([]);
        setError(errMsg(e));
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const choose = (id: string) => {
    if (dirty && !window.confirm("You have unsaved tracker changes. Switch without saving?")) return;
    setDirty(false);
    setSelected(id);
  };

  const downloadAll = async () => {
    setBusy(true);
    setError(null);
    try {
      await exportStudentTrackers(studentId, {}, `trackers ${studentName}`);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      {list && list.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Course
            <select value={selected} onChange={(e) => choose(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-surface-elevated dark:text-white">
              <option value="">All courses (summary)</option>
              {list.map((t) => (
                <option key={t.enrollmentId} value={t.enrollmentId}>{t.courseTitle}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={downloadAll} disabled={busy} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download all courses (.xlsx)
          </button>
        </div>
      )}
      {selected ? (
        <>
          <TrackerAiCheck key={`check-${selected}`} studentId={studentId} enrollmentId={selected} unsaved={dirty} />
          <TrackerWorkspace key={selected} scope={{ kind: "admin", studentId }} enrollmentId={selected} onDirtyChange={setDirty} />
        </>
      ) : (
        <>
        <TrackerProgressCard scope={{ kind: "admin", studentId }} title={`${studentName}'s progress score`} />
        <TrackerOverview list={list} action="Open tracker" emptyText="This student has no course enrollments to track." onOpen={(t) => choose(t.enrollmentId)} />
        </>
      )}
    </div>
  );
}
