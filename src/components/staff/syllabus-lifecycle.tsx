"use client";

import { useCallback, useState } from "react";
import {
  linkSyllabusBatches,
  listSyllabusBatches,
  listSyllabusVersions,
  restoreSyllabusVersion,
  saveSyllabusDetails,
} from "@/lib/api/staff-ops-api";
import { BTN, BTN_GHOST, Field, INPUT, MUTED, Modal, Status, day, errorText, useLoad } from "./ui";

interface Template {
  id: string;
  title: string;
  prerequisites?: string[];
  durationWeeks?: number | null;
  status?: string | null;
  version?: number | null;
}

/** Publishing, prerequisites, duration, batch links and version history. */
export function SyllabusLifecycleModal({ template, onClose, onChanged }: { template: Template; onClose: () => void; onChanged: () => void }) {
  const [prerequisites, setPrerequisites] = useState((template.prerequisites ?? []).join("\n"));
  const [weeks, setWeeks] = useState(template.durationWeeks ? String(template.durationWeeks) : "");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(template.status === "DRAFT" ? "DRAFT" : "PUBLISHED");
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);
  const batches = useLoad(useCallback(() => listSyllabusBatches(template.id), [template.id]));
  const versions = useLoad(useCallback(() => listSyllabusVersions(template.id), [template.id]));
  const selected = picked ?? new Set(batches.data?.filter((b) => b.linked).map((b) => b.id) ?? []);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ text: done });
      batches.reload();
      versions.reload();
      onChanged();
    } catch (e) {
      setMessage({ text: errorText(e), failed: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={template.title} onClose={onClose}>
      <div className="space-y-4">
        {message ? (
          <p role="status" className={`text-xs font-semibold ${message.failed ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{message.text}</p>
        ) : null}
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              () =>
                saveSyllabusDetails(template.id, {
                  prerequisites: prerequisites.split("\n").map((x) => x.trim()).filter(Boolean),
                  durationWeeks: weeks ? Number(weeks) : undefined,
                  status,
                }),
              "Details saved.",
            );
          }}
        >
          <Field name="Prerequisites (one per line)"><textarea className={INPUT} rows={3} value={prerequisites} onChange={(e) => setPrerequisites(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field name="Duration (weeks)"><input className={INPUT} type="number" min={1} max={520} value={weeks} onChange={(e) => setWeeks(e.target.value)} /></Field>
            <Field name="Visibility">
              <select className={INPUT} value={status} onChange={(e) => setStatus(e.target.value as "DRAFT" | "PUBLISHED")}>
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft (hidden from students)</option>
              </select>
            </Field>
          </div>
          <button type="submit" className={BTN} disabled={busy}>Save details</button>
        </form>

        <section>
          <h3 className="mb-1 text-xs font-black text-slate-900 dark:text-white">Batches using this syllabus</h3>
          <Status loading={batches.loading && !batches.data} error={batches.error} empty={!!batches.data && batches.data.length === 0 && "No batches yet."} />
          <ul className="max-h-40 space-y-1 overflow-y-auto">
            {batches.data?.map((b) => (
              <li key={b.id}>
                <label className="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={selected.has(b.id)}
                    onChange={() => {
                      const next = new Set(selected);
                      if (next.has(b.id)) next.delete(b.id);
                      else next.add(b.id);
                      setPicked(next);
                    }}
                  />
                  {b.name}
                  <span className={MUTED}>{b.courseTitle}{b.linked && b.syllabusVersion ? ` · on v${b.syllabusVersion}` : ""}</span>
                </label>
              </li>
            ))}
          </ul>
          {batches.data?.length ? (
            <button type="button" className={`${BTN_GHOST} mt-2`} disabled={busy} onClick={() => run(() => linkSyllabusBatches(template.id, [...selected]), "Batches linked to the current version.")}>
              Save batch links
            </button>
          ) : null}
        </section>

        <section>
          <h3 className="mb-1 text-xs font-black text-slate-900 dark:text-white">Earlier versions</h3>
          <Status loading={versions.loading && !versions.data} error={versions.error} empty={!!versions.data && versions.data.length === 0 && "No earlier versions. One is saved each time the content changes."} />
          <ul className="space-y-1">
            {versions.data?.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 text-xs text-slate-800 dark:text-slate-200">
                <span>v{v.version} · {day(v.createdAt)}{v.savedByName ? ` · replaced by ${v.savedByName}` : ""}</span>
                <button type="button" className={BTN_GHOST} disabled={busy} onClick={() => run(() => restoreSyllabusVersion(template.id, v.version), `Version ${v.version} restored.`)}>
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
