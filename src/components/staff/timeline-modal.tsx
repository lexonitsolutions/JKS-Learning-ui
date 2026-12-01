"use client";

import { useCallback, useState } from "react";
import { addCandidateNote, getTimeline } from "@/lib/api/staff-ops-api";
import { BTN, INPUT, MUTED, Modal, Status, errorText, label, useLoad } from "./ui";

export function TimelineModal({ enrollmentId, name, onClose }: { enrollmentId: string; name: string; onClose: () => void }) {
  const load = useCallback(() => getTimeline(enrollmentId), [enrollmentId]);
  const { data, error, loading, reload } = useLoad(load);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await addCandidateNote(enrollmentId, note.trim());
      setNote("");
      reload();
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Activity: ${name}`} onClose={onClose}>
      <form onSubmit={save} className="mb-4 space-y-2">
        <textarea className={INPUT} rows={2} required minLength={2} aria-label="Internal note" placeholder="Internal note (students never see this)" value={note} onChange={(e) => setNote(e.target.value)} />
        {saveError ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{saveError}</p> : null}
        <button type="submit" className={BTN} disabled={saving}>Add note</button>
      </form>
      <Status loading={loading && !data} error={error} empty={!!data && data.entries.length === 0 && "No activity yet."} />
      <ol className="space-y-3 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
        {data?.entries.map((x, i) => (
          <li key={`${x.at}-${i}`}>
            <p className="text-xs font-bold text-slate-900 dark:text-white">{x.title}</p>
            {x.detail ? <p className="whitespace-pre-line text-[11px] text-slate-700 dark:text-slate-300">{x.detail}</p> : null}
            <p className={`text-[10px] ${MUTED}`}>
              {new Date(x.at).toLocaleString("en-IN")} · {label(x.kind)}{x.by ? ` · ${x.by}` : ""}
            </p>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
