"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Loader2, Pencil, Plus, Settings2, Trash2, X } from "lucide-react";
import type { LeadStatus } from "@/lib/data/leads-api";
import { setLeadStatus } from "@/lib/data/leads-api";
import {
  CHIP,
  LEAD_STAGES,
  LEAD_STATUS_COLORS,
  createLeadStatus,
  deleteLeadStatus,
  listLeadStatuses,
  stageLabel,
  updateLeadStatusOption,
  type LeadStatusColor,
  type LeadStatusOption,
} from "@/lib/api/lead-statuses-api";

/* ── One shared list of custom statuses for every picker on the page ── */

let cache: LeadStatusOption[] | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function refreshLeadStatuses() {
  loading = listLeadStatuses()
    .then((rows) => {
      cache = rows;
    })
    .catch(() => {
      cache = cache ?? [];
    })
    .finally(() => {
      loading = null;
      notify();
    });
  return loading;
}

export function useLeadStatuses() {
  const options = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => cache,
    () => null,
  );
  useEffect(() => {
    if (!cache && !loading) void refreshLeadStatuses();
  }, []);
  return options ?? [];
}

const OTHERS = "__others__";
const SELECT =
  "w-full min-w-[150px] cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold outline-none transition-colors focus:ring-2 focus:ring-[#1E5EFF]/30 disabled:cursor-wait disabled:opacity-60";

function chipFor(status: LeadStatus, option?: LeadStatusOption) {
  return CHIP[option?.color ?? LEAD_STAGES.find((s) => s.value === status)?.color ?? "slate"];
}

/** Read-only label: the custom status when set, otherwise the stage. */
export function LeadStatusBadge({ status, statusOptionId }: { status: LeadStatus; statusOptionId?: string | null }) {
  const options = useLeadStatuses();
  const option = statusOptionId ? options.find((o) => o.id === statusOptionId) : undefined;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${chipFor(status, option)}`}>
      {option?.label ?? stageLabel(status)}
    </span>
  );
}

/**
 * Status dropdown for one lead. Stages and the custom statuses inside each
 * stage are listed together; "Others…" adds a new status and applies it.
 */
export function LeadStatusSelect({
  leadId,
  status,
  statusOptionId,
  onChanged,
  className = "",
}: {
  leadId: string;
  status: LeadStatus;
  statusOptionId?: string | null;
  onChanged?: (next: { status: LeadStatus; statusOptionId: string | null }) => void;
  className?: string;
}) {
  const options = useLeadStatuses();
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const option = statusOptionId ? options.find((o) => o.id === statusOptionId) : undefined;
  const value = option ? `opt:${option.id}` : `stage:${status}`;

  const apply = async (next: { status?: LeadStatus; statusOptionId: string | null }) => {
    setSaving(true);
    setError(null);
    try {
      const saved = await setLeadStatus(leadId, next);
      onChanged?.({ status: saved.status, statusOptionId: saved.statusOptionId ?? null });
      void refreshLeadStatuses();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the status.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <select
        aria-label="Lead status"
        value={value}
        disabled={saving}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const v = e.target.value;
          if (v === OTHERS) setAdding(true);
          else if (v.startsWith("opt:")) void apply({ statusOptionId: v.slice(4) });
          else void apply({ status: v.slice(6) as LeadStatus, statusOptionId: null });
        }}
        className={`${SELECT} ${chipFor(status, option)}`}
      >
        {LEAD_STAGES.map((stage) => {
          const custom = options.filter((o) => o.stage === stage.value);
          return (
            <optgroup key={stage.value} label={stage.label}>
              <option value={`stage:${stage.value}`}>{stage.label}</option>
              {custom.map((o) => (
                <option key={o.id} value={`opt:${o.id}`}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          );
        })}
        <option value={OTHERS}>Others… (add a status)</option>
      </select>
      {saving ? <Loader2 className="pointer-events-none absolute right-6 top-1/2 h-3 w-3 -translate-y-1/2 animate-spin text-slate-400" /> : null}
      {error ? <p role="alert" className="mt-1 max-w-[220px] text-[10.5px] font-semibold text-rose-600">{error}</p> : null}
      {adding ? (
        <StatusFormModal
          title="Add a lead status"
          initial={{ label: "", stage: status === "NEW" ? "FOLLOW_UP" : status, color: "violet" }}
          submitLabel="Add and apply"
          onClose={() => setAdding(false)}
          onSubmit={async (input) => {
            const created = await createLeadStatus(input);
            await refreshLeadStatuses();
            setAdding(false);
            await apply({ statusOptionId: created.id });
          }}
        />
      ) : null}
    </div>
  );
}

/* ── Create / edit form ── */

const FIELD = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#1E5EFF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

function StatusFormModal({
  title,
  initial,
  submitLabel,
  onClose,
  onSubmit,
}: {
  title: string;
  initial: { label: string; stage: LeadStatus; color: LeadStatusColor };
  submitLabel: string;
  onClose: () => void;
  onSubmit: (input: { label: string; stage: LeadStatus; color: LeadStatusColor }) => Promise<void>;
}) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await onSubmit({ ...form, label: form.label.trim() });
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save the status.");
          } finally {
            setBusy(false);
          }
        }}
        className="w-full max-w-sm space-y-3 rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-surface-secondary sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-[#0B1F3A] dark:text-white">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
        </div>
        <label className="block space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          Status name
          <input autoFocus required minLength={2} maxLength={40} className={FIELD} placeholder="e.g. Wants weekend batch" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        </label>
        <label className="block space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          Counts as stage
          <select className={FIELD} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as LeadStatus })}>
            {LEAD_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <span className="block text-[10.5px] font-medium text-slate-500">Reports and counts use the stage.</span>
        </label>
        <div className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          Colour
          <div className="flex flex-wrap gap-1.5">
            {LEAD_STATUS_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={form.color === c}
                onClick={() => setForm({ ...form, color: c })}
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold capitalize transition ${CHIP[c]} ${form.color === c ? "ring-2 ring-[#1E5EFF] ring-offset-1 dark:ring-offset-slate-900" : ""}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {error ? <p role="alert" className="text-[11px] font-semibold text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5EFF] px-3 py-2 text-xs font-bold text-white hover:bg-[#164ad1] disabled:opacity-60">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ── Manage all custom statuses ── */

export function LeadStatusManagerButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-[#1E5EFF] hover:text-[#1E5EFF] dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200 ${className}`}>
        <Settings2 className="h-3.5 w-3.5" /> Lead statuses
      </button>
      {open ? <LeadStatusManager onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function LeadStatusManager({ onClose }: { onClose: () => void }) {
  const options = useLeadStatuses();
  const [editing, setEditing] = useState<LeadStatusOption | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const remove = async (o: LeadStatusOption) => {
    const msg = o.leadCount
      ? `${o.leadCount} lead${o.leadCount === 1 ? " uses" : "s use"} "${o.label}". Delete it and move ${o.leadCount === 1 ? "that lead" : "those leads"} back to the "${stageLabel(o.stage)}" stage?`
      : `Delete the status "${o.label}"?`;
    if (!window.confirm(msg)) return;
    setBusyId(o.id);
    setError(null);
    try {
      await deleteLeadStatus(o.id, o.leadCount > 0);
      await refreshLeadStatuses();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-surface-secondary sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black text-[#0B1F3A] dark:text-white">Lead statuses</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">Your own statuses, each counted under a pipeline stage. Changing or deleting needs admin or team-lead access.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {LEAD_STAGES.map((stage) => {
            const rows = options.filter((o) => o.stage === stage.value);
            return (
              <div key={stage.value}>
                <p className="mb-1.5 flex items-center gap-2 text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                  <span className={`inline-block h-2 w-2 rounded-full border ${CHIP[stage.color]}`} /> {stage.label}
                </p>
                {rows.length === 0 ? (
                  <p className="text-[11px] text-slate-400">No custom statuses.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {rows.map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={`truncate rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${CHIP[o.color]}`}>{o.label}</span>
                          <span className="shrink-0 text-[10.5px] text-slate-500">{o.leadCount} lead{o.leadCount === 1 ? "" : "s"}</span>
                        </span>
                        <span className="flex shrink-0 gap-1">
                          <button type="button" aria-label={`Edit ${o.label}`} onClick={() => setEditing(o)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1E5EFF] dark:hover:bg-slate-800"><Pencil className="h-3.5 w-3.5" /></button>
                          <button type="button" aria-label={`Delete ${o.label}`} disabled={busyId === o.id} onClick={() => void remove(o)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40">
                            {busyId === o.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {error ? <p role="alert" className="text-[11px] font-semibold text-rose-600">{error}</p> : null}
        </div>
        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <button type="button" onClick={() => setEditing("new")} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E5EFF] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#164ad1]">
            <Plus className="h-3.5 w-3.5" /> Add status
          </button>
        </div>
      </div>
      {editing ? (
        <StatusFormModal
          title={editing === "new" ? "Add a lead status" : `Edit "${editing.label}"`}
          initial={editing === "new" ? { label: "", stage: "FOLLOW_UP", color: "violet" } : { label: editing.label, stage: editing.stage, color: editing.color }}
          submitLabel={editing === "new" ? "Add status" : "Save changes"}
          onClose={() => setEditing(null)}
          onSubmit={async (input) => {
            if (editing === "new") await createLeadStatus(input);
            else await updateLeadStatusOption(editing.id, input);
            await refreshLeadStatuses();
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
