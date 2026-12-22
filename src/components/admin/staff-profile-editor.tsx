"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronsUpDown, KeyRound, Loader2, Search, X } from "lucide-react";
import { PasswordInput } from "@/components/common/password-input";
import {
  ROLE_LABEL,
  listManagerOptions,
  setStaffPassword,
  updateStaffProfile,
  type ManagerOption,
} from "@/lib/api/admin-staff-api";

const FIELD =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-[#1E5EFF] focus:ring-2 focus:ring-[#1E5EFF]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const LABEL = "block space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300";
const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

/** Searchable picker of admins and staff. Shows the saved manager when it opens. */
export function ManagerPicker({
  staffId,
  value,
  onChange,
}: {
  staffId: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [options, setOptions] = useState<ManagerOption[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    listManagerOptions(staffId)
      .then(setOptions)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load managers."));
  }, [staffId]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const selected = options?.find((o) => o.id === value) ?? null;
  const term = q.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      (options ?? []).filter(
        (o) => !term || o.name.toLowerCase().includes(term) || o.email.toLowerCase().includes(term) || (o.department ?? "").toLowerCase().includes(term),
      ),
    [options, term],
  );
  const choose = (id: string | null) => {
    onChange(id);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={`${FIELD} flex items-center justify-between gap-2 text-left`}
      >
        {selected ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0B1F3A] text-[10px] font-black text-white">{initials(selected.name)}</span>
            <span className="min-w-0">
              <span className="block truncate font-bold">{selected.name}</span>
              <span className="block truncate text-[10.5px] text-slate-500">{ROLE_LABEL[selected.role]}{selected.department ? ` · ${selected.department}` : ""}</span>
            </span>
          </span>
        ) : (
          <span className="text-slate-400">{options ? (value ? "Saved manager is no longer active" : "No manager") : "Loading managers…"}</span>
        )}
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>
      {error ? <p className="mt-1 text-[10.5px] font-semibold text-rose-600">{error}</p> : null}
      {open ? (
        <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl animate-in fade-in slide-in-from-top-1 duration-100 dark:border-slate-700 dark:bg-slate-900">
          <div className="relative border-b border-slate-100 p-2 dark:border-slate-800">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(filtered.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered[active]) choose(filtered[active].id);
                } else if (e.key === "Escape") setOpen(false);
              }}
              placeholder="Search by name, email or department"
              aria-label="Search managers"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-7 pr-2 text-xs outline-none focus:border-[#1E5EFF] dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <ul id={listId} role="listbox" className="max-h-60 overflow-y-auto p-1">
            <li role="option" aria-selected={!value} onClick={() => choose(null)} className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-[#F5F8FF] dark:text-slate-300 dark:hover:bg-slate-800">
              No manager {!value ? <Check className="h-3.5 w-3.5 text-[#1E5EFF]" /> : null}
            </li>
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-[11px] text-slate-500">{options ? "Nobody matches." : "Loading…"}</li>
            ) : (
              filtered.map((o, i) => (
                <li
                  key={o.id}
                  role="option"
                  aria-selected={o.id === value}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(o.id)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 ${i === active ? "bg-[#F5F8FF] dark:bg-slate-800" : ""}`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-black text-slate-700 dark:bg-slate-800 dark:text-slate-200">{initials(o.name)}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-[#0B1F3A] dark:text-white">{o.name}</span>
                      <span className="block truncate text-[10.5px] text-slate-500">{ROLE_LABEL[o.role]} · {o.email}</span>
                    </span>
                  </span>
                  {o.id === value ? <Check className="h-3.5 w-3.5 shrink-0 text-[#1E5EFF]" /> : null}
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export interface EditableStaff {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  department?: string | null;
  bio?: string | null;
  managerId?: string | null;
  canAssignLeads?: boolean | null;
}

/** Edit a staff member's details, manager and lead permission; set a new password. */
export function StaffProfileEditor({ staff, onClose, onSaved }: { staff: EditableStaff; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: staff.name,
    email: staff.email,
    phone: staff.phone ?? "",
    department: staff.department ?? "",
    bio: staff.bio ?? "",
    managerId: staff.managerId ?? null,
    canAssignLeads: !!staff.canAssignLeads,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ text: string; failed?: boolean } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateStaffProfile(staff.id, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
        bio: form.bio.trim(),
        managerId: form.managerId,
        canAssignLeads: form.canAssignLeads,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the profile.");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (password.length < 5) {
      setPwMessage({ text: "Use at least 5 characters.", failed: true });
      return;
    }
    setPwBusy(true);
    setPwMessage(null);
    try {
      await setStaffPassword(staff.id, password);
      setPassword("");
      setPwMessage({ text: `Password changed. Share the new password with ${staff.name} privately.` });
    } catch (err) {
      setPwMessage({ text: err instanceof Error ? err.message : "Could not change the password.", failed: true });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-150 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Edit ${staff.name}`}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl animate-in slide-in-from-bottom-4 duration-200 dark:border-slate-800 dark:bg-surface-secondary sm:rounded-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[10.5px] font-black uppercase tracking-wider text-[#1E5EFF]">Edit profile</p>
            <h2 className="text-base font-black text-[#0B1F3A] dark:text-white">{staff.name}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
        </header>
        <form onSubmit={save} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>Full name<input required minLength={2} maxLength={80} className={FIELD} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className={LABEL}>Email<input required type="email" maxLength={160} className={FIELD} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className={LABEL}>Phone<input inputMode="tel" maxLength={20} className={FIELD} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" /></label>
            <label className={LABEL}>Department<input maxLength={80} className={FIELD} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Admissions, Accounts, …" /></label>
          </div>
          <div className={LABEL}>
            Manager
            <ManagerPicker staffId={staff.id} value={form.managerId} onChange={(managerId) => setForm({ ...form, managerId })} />
          </div>
          <label className={LABEL}>
            About / responsibilities
            <textarea rows={3} maxLength={600} className={FIELD} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="What this person looks after" />
          </label>
          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
            <input type="checkbox" className="mt-0.5" checked={form.canAssignLeads} onChange={(e) => setForm({ ...form, canAssignLeads: e.target.checked })} />
            <span>
              <span className="block font-bold text-[#0B1F3A] dark:text-white">Team lead</span>
              <span className="text-[11px] text-slate-500">May assign leads to other staff and manage lead statuses.</span>
            </span>
          </label>
          {error ? <p role="alert" className="text-[11px] font-semibold text-rose-600">{error}</p> : null}

          <div className="rounded-xl border border-dashed border-slate-200 p-3 dark:border-slate-700">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500"><KeyRound className="h-3.5 w-3.5" /> Password</p>
            <p className="mt-0.5 text-[11px] text-slate-500">The current password is never shown. Set a new one here; it takes effect at once.</p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <div className="flex-1">
                <PasswordInput className={FIELD} minLength={5} maxLength={128} autoComplete="new-password" aria-label={`New password for ${staff.name}`} placeholder="New password (min 5)" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <button type="button" disabled={pwBusy || !password} onClick={() => void changePassword()} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                {pwBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Set password
              </button>
            </div>
            {pwMessage ? <p role="status" className={`mt-1.5 text-[11px] font-semibold ${pwMessage.failed ? "text-rose-600" : "text-emerald-600"}`}>{pwMessage.text}</p> : null}
          </div>

          <div className="sticky bottom-0 -mx-5 flex justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 dark:border-slate-800 dark:bg-surface-secondary">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5EFF] px-4 py-2 text-xs font-bold text-white hover:bg-[#164ad1] disabled:opacity-60">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
