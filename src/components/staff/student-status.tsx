"use client";

import { useState } from "react";
import { logStudentStatus, STUDENT_FOLLOW_UP_STATUSES, type StudentFollowUpStatus } from "@/lib/api/staff-work-api";
import { BTN, Field, INPUT, Modal, errorText, label } from "@/components/staff/ui";

const TONE: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900",
  amber: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900",
  blue: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:ring-blue-900",
  rose: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900",
  violet: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:ring-violet-900",
  slate: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
};

export function followUpStatusLabel(value: string) {
  return STUDENT_FOLLOW_UP_STATUSES.find((s) => s.value === value)?.label ?? label(value);
}

/** A coloured chip for a logged follow-up status. */
export function FollowUpStatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-[11px] italic text-slate-400">Not logged</span>;
  const tone = STUDENT_FOLLOW_UP_STATUSES.find((s) => s.value === value)?.tone ?? "slate";
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1 ring-inset ${TONE[tone]}`}>
      {followUpStatusLabel(value)}
    </span>
  );
}

/** Log a follow-up status (call outcome, attendance, support) for one student. */
export function StudentStatusModal({
  enrollmentId,
  name,
  onClose,
  onSaved,
}: {
  enrollmentId: string;
  name: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<StudentFollowUpStatus>("ATTENDING_CLASSES");
  const [channel, setChannel] = useState("CALL");
  const [note, setNote] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await logStudentStatus(enrollmentId, {
        status,
        channel,
        note: note.trim() || undefined,
        nextFollowUpAt: next ? new Date(`${next}T10:00:00+05:30`).toISOString() : undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <Modal title={`Log status · ${name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <fieldset>
          <legend className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">Student status</legend>
          <div className="flex flex-wrap gap-1.5">
            {STUDENT_FOLLOW_UP_STATUSES.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={status === s.value}
                onClick={() => setStatus(s.value)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset transition ${
                  status === s.value ? `${TONE[s.tone]} ring-2` : "text-slate-600 ring-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field name="How you reached them">
            <select className={INPUT} value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="CALL">Phone call</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="EMAIL">Email</option>
              <option value="VISIT">In person</option>
            </select>
          </Field>
          <Field name="Next follow-up (optional)">
            <input type="date" className={INPUT} value={next} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setNext(e.target.value)} />
          </Field>
        </div>
        <Field name="Notes (optional)">
          <textarea className={`${INPUT} min-h-20`} maxLength={2000} placeholder="What was discussed, what was agreed" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
        <button type="submit" className={`${BTN} w-full`} disabled={saving}>{saving ? "Saving…" : "Save status"}</button>
      </form>
    </Modal>
  );
}
