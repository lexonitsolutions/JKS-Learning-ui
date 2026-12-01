"use client";

import { useState } from "react";
import { Download, Loader2, Table2 } from "lucide-react";
import { exportAllTrackers } from "@/lib/data/tracker-api";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

const LABEL = "block text-xs font-semibold text-slate-600 dark:text-slate-300";

/** Admin: export many students' trackers into one workbook. */
export function TrackerExportButton({
  studentIds,
  courses,
}: {
  studentIds: string[];
  courses: { id: string; title: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const [onlyShown, setOnlyShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (onlyShown && studentIds.length > 200) {
      setError("Filter the list to 200 students or fewer to export only those shown.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await exportAllTrackers({
        courseId: courseId || undefined,
        from: from || undefined,
        to: to || undefined,
        status: status || undefined,
        studentIds: onlyShown ? studentIds.join(",") : undefined,
      });
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={TPL_BTN_GHOST}>
        <Table2 className="h-3.5 w-3.5" /> Export trackers
      </button>
      {open && (
        <ModalShell
          title="Export student trackers"
          subtitle="One sheet per student and course."
          onClose={() => setOpen(false)}
          width="max-w-md"
          footer={
            <>
              <button type="button" onClick={() => setOpen(false)} className={TPL_BTN_GHOST}>Cancel</button>
              <button type="button" onClick={run} disabled={busy || (onlyShown && studentIds.length === 0)} className={TPL_BTN}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download .xlsx
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <label className={LABEL}>
              Course
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={`${TPL_INPUT} mt-1`}>
                <option value="">All courses</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={LABEL}>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${TPL_INPUT} mt-1`} /></label>
              <label className={LABEL}>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${TPL_INPUT} mt-1`} /></label>
            </div>
            <label className={LABEL}>
              Activity status
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${TPL_INPUT} mt-1`}>
                <option value="">All statuses</option>
                {["Not started", "In progress", "Completed", "Blocked"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={onlyShown} onChange={(e) => setOnlyShown(e.target.checked)} className="accent-[#2563EB]" />
              Only the {studentIds.length} students currently shown
            </label>
            {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
          </div>
        </ModalShell>
      )}
    </>
  );
}
