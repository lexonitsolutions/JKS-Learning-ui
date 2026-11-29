"use client";

import { useCallback, useEffect, useState } from "react";
import {
  APPLICATION_STATUSES,
  addApplication,
  listApplications,
  listJobOptions,
  updateApplication,
  type ApplicationStatus,
} from "@/lib/api/staff-ops-api";
import { BTN, CARD, ContactButtons, Field, INPUT, MUTED, Page, Status, day, errorText, label, useLoad } from "@/components/staff/ui";

const EMPTY = { jobId: "", candidateName: "", candidatePhone: "", notes: "" };

export default function JobApplicationsPage() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const load = useCallback(() => listApplications(term || undefined), [term]);
  const { data, error, loading, reload } = useLoad(load);
  const jobs = useLoad(listJobOptions);
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    try {
      await addApplication({ ...form, notes: form.notes.trim() || undefined });
      setForm({ ...EMPTY, jobId: form.jobId });
      reload();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const change = async (id: string, status: ApplicationStatus) => {
    setProblem(null);
    try {
      await updateApplication(id, status);
      reload();
    } catch (err) {
      setProblem(errorText(err));
    }
  };

  return (
    <Page title="Job applications" subtitle="Track which candidates you have put forward and where each one stands.">
      <form onSubmit={add} className={`${CARD} grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5`}>
        <Field name="Published job">
          <select className={INPUT} required value={form.jobId} onChange={(e) => setForm({ ...form, jobId: e.target.value })}>
            <option value="" disabled>Choose a job</option>
            {jobs.data?.items?.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.companyName}</option>)}
          </select>
        </Field>
        <Field name="Candidate"><input className={INPUT} required minLength={2} value={form.candidateName} onChange={(e) => setForm({ ...form, candidateName: e.target.value })} /></Field>
        <Field name="Phone"><input className={INPUT} required minLength={10} inputMode="tel" value={form.candidatePhone} onChange={(e) => setForm({ ...form, candidatePhone: e.target.value })} /></Field>
        <Field name="Notes (optional)"><input className={INPUT} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        <button type="submit" className={BTN} disabled={saving}>Add application</button>
      </form>
      <Status loading={false} error={problem || jobs.error} />
      <input className={`${INPUT} sm:w-80`} aria-label="Search" placeholder="Search candidate, phone, company" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Status loading={loading && !data} error={error} empty={!!data && data.length === 0 && "No applications tracked yet."} />
      <ul className="space-y-3">
        {data?.map((a) => (
          <li key={a.id} className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{a.candidateName}</p>
              <p className={`text-[11px] ${MUTED}`}>{a.jobTitle} · {a.companyName} · updated {day(a.updatedAt)}{a.notes ? ` · ${a.notes}` : ""}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ContactButtons phone={a.candidatePhone} name={a.candidateName} about={`${a.jobTitle} at ${a.companyName}`} />
              <select className={`${INPUT} w-auto`} aria-label={`Status of ${a.candidateName}`} value={a.status} onChange={(e) => change(a.id, e.target.value as ApplicationStatus)}>
                {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}
