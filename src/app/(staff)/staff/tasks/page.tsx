"use client";

import { useState } from "react";
import { CalendarClock, CheckCircle2, ListTodo, Plus, RotateCcw, User, XCircle, Zap } from "lucide-react";
import { createTask, listTasks, updateTask, type StaffTask } from "@/lib/api/staff-work-api";
import { getTeam } from "@/lib/api/staff-ops-api";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { BTN, BTN_GHOST, CARD, ContactButtons, Field, INPUT, MUTED, Page, Status, errorText, useLoad } from "@/components/staff/ui";
import { CandidatePicker } from "@/components/staff/candidate-picker";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "No deadline";
const PRIORITY: Record<string, { label: string; pill: string; bar: string }> = {
  HIGH: { label: "High", pill: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900/60", bar: "bg-rose-500" },
  MEDIUM: { label: "Medium", pill: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/60", bar: "bg-amber-400" },
  LOW: { label: "Low", pill: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700", bar: "bg-slate-300 dark:bg-slate-600" },
};
const TABS = [
  { key: "OPEN", label: "Open", icon: ListTodo },
  { key: "DONE", label: "Completed", icon: CheckCircle2 },
  { key: "CANCELLED", label: "Cancelled", icon: XCircle },
] as const;

const EMPTY = { title: "", priority: "MEDIUM", dueAt: "", candidateName: "", candidatePhone: "", candidateUserId: "", assigneeId: "" };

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
        candidateUserId: form.candidateUserId || undefined,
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
      <form onSubmit={add} className={`${CARD} space-y-4`}>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-300">
            <Plus className="h-4 w-4" />
          </span>
          <h2 className="text-sm font-black text-slate-900 dark:text-white">New task</h2>
        </div>
        <Field name="Task">
          <input className={INPUT} required minLength={2} placeholder="e.g. Call back about the SAP ABAP batch timings" value={form.title} onChange={set("title")} />
        </Field>
        <div className={`grid items-start gap-3 sm:grid-cols-2 ${isAdmin ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          <Field name="Candidate">
            <CandidatePicker
              value={{ userId: form.candidateUserId || null, name: form.candidateName, phone: form.candidatePhone }}
              onChange={(c) => setForm((f) => ({ ...f, candidateUserId: c.userId ?? "", candidateName: c.name, candidatePhone: c.phone }))}
            />
          </Field>
          <Field name="Phone"><input className={INPUT} inputMode="tel" placeholder="Optional" value={form.candidatePhone} readOnly={!!form.candidateUserId} onChange={set("candidatePhone")} /></Field>
          <Field name="Deadline"><input className={INPUT} type="datetime-local" value={form.dueAt} onChange={set("dueAt")} /></Field>
          <Field name="Priority">
            <select className={INPUT} value={form.priority} onChange={set("priority")}>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </Field>
          {isAdmin ? <AssigneeField value={form.assigneeId} onChange={(assigneeId) => setForm({ ...form, assigneeId })} /> : null}
        </div>
        <div className="flex flex-col-reverse items-stretch gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <p className={`text-[11px] ${MUTED}`}>Pick a candidate to link the task to their student account.</p>
          <button type="submit" className={`${BTN} sm:min-w-[120px]`} disabled={saving}>
            <Plus className="h-3.5 w-3.5" /> {saving ? "Adding…" : "Add task"}
          </button>
        </div>
      </form>
      {formError ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p> : null}

      <div role="tablist" aria-label="Task status" className="inline-flex w-full rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-surface-secondary sm:w-auto">
        {TABS.map(({ key, label: tabLabel, icon: Icon }) => {
          const count = (data ?? []).filter((t) => t.status === key).length;
          const on = view === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setView(key)}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold transition-colors sm:flex-none sm:gap-1.5 sm:px-4 ${
                on ? "bg-[#2563EB] text-white shadow-sm shadow-blue-600/25" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="hidden h-3.5 w-3.5 sm:block" />
              {tabLabel}
              <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${on ? "bg-white/25" : "bg-slate-100 dark:bg-slate-800"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      <Status loading={loading && !data} error={error} empty={false} />
      {!!data && rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-12 text-center dark:border-slate-800 dark:bg-surface-secondary/60">
          <ListTodo className="h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">
            {view === "OPEN" ? "You're all caught up" : view === "DONE" ? "No completed tasks yet" : "No cancelled tasks"}
          </p>
          <p className={`mt-1 text-xs ${MUTED}`}>{view === "OPEN" ? "New tasks you add, and automatic ones for leads and fees, appear here." : "Tasks move here when their status changes."}</p>
        </div>
      ) : null}
      <ul className="space-y-3">
        {rows.map((t) => {
          const late = t.status === "OPEN" && !!t.dueAt && new Date(t.dueAt).getTime() < now;
          const pr = PRIORITY[t.priority] ?? PRIORITY.MEDIUM;
          return (
            <li key={t.id} className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-surface-secondary">
              <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${pr.bar}`} />
              <div className="flex flex-col gap-3 p-4 pl-5 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 space-y-2">
                  <p className={`text-sm font-bold text-slate-900 dark:text-white ${t.status !== "OPEN" ? "line-through decoration-slate-300 dark:decoration-slate-600" : ""}`}>{t.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className={`rounded-full px-2 py-0.5 font-bold ring-1 ${pr.pill}`}>{pr.label}</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${late ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                      <CalendarClock className="h-3 w-3" /> {when(t.dueAt)}{late ? " · overdue" : ""}
                    </span>
                    {t.candidateName ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-[#2563EB] dark:bg-blue-950/40 dark:text-blue-300">
                        <User className="h-3 w-3" /> {t.candidateName}
                      </span>
                    ) : null}
                    <span className={MUTED}>Assigned to {t.assigneeName}</span>
                    {t.sourceKey ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                        <Zap className="h-3 w-3" /> Automatic
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">
                  {t.candidatePhone ? <ContactButtons phone={t.candidatePhone} name={t.candidateName || "there"} about={t.title} /> : null}
                  {t.status === "OPEN" ? (
                    <>
                      <button type="button" className={BTN} onClick={() => change(t.id, "DONE")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark done
                      </button>
                      <button type="button" className={BTN_GHOST} onClick={() => change(t.id, "CANCELLED")}>Cancel</button>
                    </>
                  ) : (
                    <button type="button" className={BTN_GHOST} onClick={() => change(t.id, "OPEN")}>
                      <RotateCcw className="h-3.5 w-3.5" /> Reopen
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
