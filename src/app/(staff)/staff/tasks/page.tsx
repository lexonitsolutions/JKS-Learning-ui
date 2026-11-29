"use client";

import { useState } from "react";
import { createTask, listTasks, updateTask, type StaffTask } from "@/lib/api/staff-work-api";
import { getTeam } from "@/lib/api/staff-ops-api";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { BTN, BTN_GHOST, CARD, ContactButtons, Field, INPUT, MUTED, Page, Status, errorText, useLoad } from "@/components/staff/ui";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "No deadline";
const EMPTY = { title: "", priority: "MEDIUM", dueAt: "", candidateName: "", candidatePhone: "", assigneeId: "" };

function AssigneeField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data, error } = useLoad(getTeam);
  return (
    <Field name="Assign to">
      <select className={INPUT} required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>{error ? "Could not load staff" : "Choose staff"}</option>
        {data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </Field>
  );
}

export default function StaffTasksPage() {
  const { data, error, loading, reload } = useLoad(listTasks);
  const isAdmin = useMockSession()?.role === "admin";
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [view, setView] = useState<StaffTask["status"]>("OPEN");
  const [now] = useState(() => Date.now());
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await createTask({
        title: form.title.trim(),
        priority: form.priority,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : undefined,
        candidateName: form.candidateName.trim() || undefined,
        candidatePhone: form.candidatePhone.trim() || undefined,
        assigneeId: form.assigneeId || undefined,
      });
      setForm({ ...EMPTY, assigneeId: form.assigneeId });
      reload();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const change = async (id: string, status: StaffTask["status"]) => {
    setFormError(null);
    try {
      await updateTask(id, status);
      reload();
    } catch (err) {
      setFormError(errorText(err));
    }
  };

  const rows = (data ?? []).filter((t) => t.status === view);

  return (
    <Page
      title={isAdmin ? "Staff tasks" : "My tasks"}
      subtitle="Calls, meetings and follow-ups with a deadline. Tasks for new leads, callbacks and overdue fees are added automatically."
    >
      <form onSubmit={add} className={`${CARD} grid items-end gap-3 sm:grid-cols-3 lg:grid-cols-6`}>
        <div className="sm:col-span-3 lg:col-span-2">
          <Field name="Task"><input className={INPUT} required minLength={2} value={form.title} onChange={set("title")} /></Field>
        </div>
        <Field name="Candidate"><input className={INPUT} value={form.candidateName} onChange={set("candidateName")} /></Field>
        <Field name="Phone"><input className={INPUT} inputMode="tel" value={form.candidatePhone} onChange={set("candidatePhone")} /></Field>
        <Field name="Deadline"><input className={INPUT} type="datetime-local" value={form.dueAt} onChange={set("dueAt")} /></Field>
        <Field name="Priority">
          <select className={INPUT} value={form.priority} onChange={set("priority")}>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </Field>
        {isAdmin ? <AssigneeField value={form.assigneeId} onChange={(assigneeId) => setForm({ ...form, assigneeId })} /> : null}
        <button type="submit" className={`${BTN} sm:col-span-3 lg:col-span-6 lg:justify-self-start`} disabled={saving}>Add task</button>
      </form>
      {formError ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p> : null}

      <div className="flex gap-2">
        {(["OPEN", "DONE", "CANCELLED"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={view === s} className={view === s ? BTN : BTN_GHOST} onClick={() => setView(s)}>
            {s === "OPEN" ? "Open" : s === "DONE" ? "Completed" : "Cancelled"}
          </button>
        ))}
      </div>

      <Status loading={loading && !data} error={error} empty={!!data && rows.length === 0 && "No tasks here."} />
      <ul className="space-y-3">
        {rows.map((t) => {
          const late = t.status === "OPEN" && !!t.dueAt && new Date(t.dueAt).getTime() < now;
          return (
            <li key={t.id} className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">{t.title}</p>
                <p className={`text-[11px] ${late ? "font-bold text-rose-600 dark:text-rose-400" : MUTED}`}>
                  {t.priority.toLowerCase()} priority · {when(t.dueAt)}{late ? " · overdue" : ""}
                  {t.candidateName ? ` · ${t.candidateName}` : ""} · {t.assigneeName}{t.sourceKey ? " · automatic" : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {t.candidatePhone ? <ContactButtons phone={t.candidatePhone} name={t.candidateName || "there"} about={t.title} /> : null}
                {t.status === "OPEN" ? (
                  <>
                    <button type="button" className={BTN} onClick={() => change(t.id, "DONE")}>Mark done</button>
                    <button type="button" className={BTN_GHOST} onClick={() => change(t.id, "CANCELLED")}>Cancel</button>
                  </>
                ) : (
                  <button type="button" className={BTN_GHOST} onClick={() => change(t.id, "OPEN")}>Reopen</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
