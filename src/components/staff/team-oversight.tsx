"use client";

import { useState } from "react";
import { getTeam, handOver, listEscalations, listHandovers, type Escalation } from "@/lib/api/staff-ops-api";
import { BTN, CARD, Field, INPUT, MUTED, Status, day, errorText, useLoad } from "./ui";

const KIND: Record<Escalation["type"], string> = {
  UNASSIGNED_LEAD: "Unassigned over 24h",
  MISSED_CALLBACK: "Callback missed",
  OVERDUE_TASK: "Task overdue",
};

/** Admin: what has been left unattended, and moving an absent person's work. */
export function TeamOversight() {
  const escalations = useLoad(listEscalations);
  const team = useLoad(getTeam);
  const past = useLoad(listHandovers);
  const [form, setForm] = useState({ fromStaffId: "", toStaffId: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);
  const from = team.data?.find((m) => m.id === form.fromStaffId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await handOver({ ...form, note: form.note.trim() || undefined });
      setMessage({ text: `Moved ${r.leadsMoved} lead(s), ${r.tasksMoved} task(s) and ${r.candidatesMoved} candidate(s) to ${r.toStaffName}.` });
      setForm({ fromStaffId: "", toStaffId: "", note: "" });
      team.reload();
      past.reload();
      escalations.reload();
    } catch (err) {
      setMessage({ text: errorText(err), failed: true });
    } finally {
      setBusy(false);
    }
  };

  const pick = (key: "fromStaffId" | "toStaffId", name: string, exclude: string) => (
    <Field name={name}>
      <select className={INPUT} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
        <option value="" disabled>Choose staff</option>
        {team.data?.filter((m) => m.id !== exclude).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </Field>
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
      <section className={CARD}>
        <h2 className="text-sm font-black text-slate-900 dark:text-white">Needs attention{escalations.data ? ` (${escalations.data.length})` : ""}</h2>
        <Status loading={escalations.loading && !escalations.data} error={escalations.error} empty={!!escalations.data && escalations.data.length === 0 && "Nothing has been left unattended."} />
        <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {escalations.data?.map((x) => (
            <li key={`${x.type}-${x.id}`} className="py-2 text-xs text-slate-800 dark:text-slate-200">
              <b>{KIND[x.type]}</b> · {x.title} <span className={MUTED}>· {x.owner ?? "no owner"} · since {day(x.since)}</span>
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={submit} className={`${CARD} space-y-3`}>
        <h2 className="text-sm font-black text-slate-900 dark:text-white">Leave and handover</h2>
        <div className="grid items-end gap-3 sm:grid-cols-3">
          {pick("fromStaffId", "Staff who is away", form.toStaffId)}
          {pick("toStaffId", "Covered by", form.fromStaffId)}
          <Field name="Note (optional)"><input className={INPUT} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        </div>
        {from ? <p className={`text-xs ${MUTED}`}>Will move {from.openLeads} open lead(s), their open tasks ({from.openTasks}) and {from.candidates} candidate(s). This is not reversed automatically.</p> : null}
        <Status loading={false} error={team.error} />
        {message ? (
          <p role="status" className={`text-xs font-semibold ${message.failed ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{message.text}</p>
        ) : null}
        <button type="submit" className={BTN} disabled={busy || !form.fromStaffId || !form.toStaffId}>Hand over work</button>
        {past.data?.length ? (
          <ul className={`space-y-1 text-[11px] ${MUTED}`}>
            {past.data.slice(0, 5).map((h) => (
              <li key={h.id}>{day(h.createdAt)} · {h.fromStaffName} → {h.toStaffName} by {h.createdByName}{h.note ? ` · ${h.note}` : ""}</li>
            ))}
          </ul>
        ) : null}
      </form>
    </div>
  );
}
