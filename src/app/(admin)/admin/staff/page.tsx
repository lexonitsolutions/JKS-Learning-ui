"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, KeyRound, LayoutGrid, Loader2, Plus, Power, Settings2, Trash2, UserPlus } from "lucide-react";
import { Modal } from "@/components/staff/ui";
import { apiFetch, ApiError } from "@/lib/api/base-url";
import { PasswordInput } from "@/components/common/password-input";
import { NO_CHANGES, PageAccessModal } from "@/components/access/page-picker";
import { applyNewAccountAccess, NewAccountAccess } from "@/components/access/new-account-access";
import type { PageAccess } from "@/lib/api/access-api";
import { EmailInput } from "@/components/common/email-input";
import { StaffProfileEditor } from "@/components/admin/staff-profile-editor";

const CARD = "rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-surface-secondary sm:p-5";
const LABEL = "block min-w-0 space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300";
const INPUT =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: string | null;
  createdAt: string;
  managerId: string | null;
  managerName: string | null;
  department: string | null;
  followUpsTotal: number;
  followUpsThisMonth: number;
  promisedToPay: number;
  assignedLeads: number;
  lastActiveAt: string | null;
  recentFollowUps: {
    id: string;
    studentName: string;
    outcome: string;
    notes: string | null;
    promisedDate: string | null;
    createdAt: string;
  }[];
}

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

async function errorMessage(res: Response, fallback: string) {
  try {
    const body = await res.json();
    const m = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    return m || fallback;
  } catch {
    return fallback;
  }
}

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetFor, setResetFor] = useState<StaffMember | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [newAccess, setNewAccess] = useState<PageAccess>(NO_CHANGES);
  const [accessFor, setAccessFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<StaffMember | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/admin/staff", { cache: "no-store" });
      if (!res.ok) throw new ApiError(await errorMessage(res, "Could not load staff."), res.status);
      setStaff(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load staff.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (s: StaffMember, kind: "toggle" | "delete") => {
    const blocked = s.status === "BLOCKED";
    const prompt =
      kind === "delete"
        ? `Permanently delete ${s.name}? Their logged follow-ups stay on the students' records. This cannot be undone. Consider deactivating instead.`
        : blocked
          ? `Reactivate ${s.name}?`
          : `Deactivate ${s.name}? They will no longer be able to sign in.`;
    if (!window.confirm(prompt)) return;
    setBusyId(s.id);
    setError(null);
    setNotice(null);
    try {
      const res =
        kind === "delete"
          ? await apiFetch(`/admin/staff/${s.id}`, { method: "DELETE" })
          : await apiFetch(`/admin/staff/${s.id}/active`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ active: blocked }),
            });
      if (!res.ok) {
        const fallback = res.status === 403 ? "Only the super admin can do that." : "Could not update the account.";
        throw new Error(await errorMessage(res, fallback));
      }
      setNotice(kind === "delete" ? `Deleted ${s.name}.` : `${blocked ? "Reactivated" : "Deactivated"} ${s.name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the account.");
    } finally {
      setBusyId(null);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await apiFetch("/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, phone: form.phone.trim() || undefined, role: "STAFF" }),
      });
      if (!res.ok) {
        const fallback = res.status === 403 ? "Only the super admin can create staff accounts." : "Could not create the account.";
        throw new Error(await errorMessage(res, fallback));
      }
      const created = (await res.json()) as { id: string; email: string; emailSent?: boolean };
      const accessProblem = await applyNewAccountAccess(created.id, newAccess);
      setForm({ name: "", email: "", phone: "", password: "" });
      setNewAccess(NO_CHANGES);
      setShowForm(false);
      setNotice(
        created.emailSent
          ? `Account created. The sign-in details were emailed to ${created.email}.`
          : `Account created, but the email to ${created.email} could not be sent. Share the sign-in details yourself.`,
      );
      await load();
      if (accessProblem) setError(accessProblem);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create the account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Staff</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Staff accounts, the students and leads assigned to each, and their follow-up work. Open a profile for the full picture.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-700 sm:w-auto"
        >
          <Plus className="h-4 w-4" /> Add staff
        </button>
      </header>

      {showForm ? (
        <form onSubmit={create} className={`${CARD} grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-5`}>
          <label className={LABEL}>
            Full name
            <input className={INPUT} required minLength={2} placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className={LABEL}>
            Email
            <EmailInput className={INPUT} required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className={LABEL}>
            Mobile number
            <input className={INPUT} required type="tel" inputMode="tel" pattern="[+0-9][0-9 ()\-]{6,19}" title="Mobile number, digits only (optional + and spaces)" placeholder="Mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className={LABEL}>
            Password (min 5 characters)
            <PasswordInput className={INPUT} required minLength={5} maxLength={128} autoComplete="new-password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <button disabled={saving} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
            <UserPlus className="h-4 w-4" /> {saving ? "Creating…" : "Create account"}
          </button>
          <div className="sm:col-span-2 xl:col-span-5">
            <NewAccountAccess role="STAFF" value={newAccess} onChange={setNewAccess} />
          </div>
          {formError ? <p role="alert" className="text-xs font-semibold text-rose-600 sm:col-span-2 xl:col-span-5">{formError}</p> : null}
        </form>
      ) : null}

      {notice ? <p className="text-xs font-semibold text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}

      {accessFor ? <PageAccessModal userId={accessFor} onClose={() => setAccessFor(null)} /> : null}
      {resetFor ? <ResetPasswordModal staffId={resetFor.id} name={resetFor.name} onClose={() => setResetFor(null)} onDone={setNotice} /> : null}
      {editing ? <StaffProfileEditor staff={editing} onClose={() => setEditing(null)} onSaved={() => void load()} /> : null}

      <section className={CARD}>
        {loading ? (
          <Loader2 className="mx-auto my-6 h-4 w-4 animate-spin text-slate-500" />
        ) : staff.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No staff accounts yet. Use “Add staff”.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {staff.map((s) => (
              <li key={s.id} className="py-4 first:pt-1 last:pb-1">
                <div className="grid w-full grid-cols-4 items-center gap-x-2 gap-y-3 lg:flex lg:flex-wrap lg:gap-x-6">
                  <Link href={`/admin/staff/${s.id}`} className="group col-span-4 flex min-w-0 items-center gap-3 rounded-xl lg:min-w-[240px] lg:flex-1" title={`Open ${s.name}'s profile`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-black text-white">
                      {s.name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
                    </span>
                    <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 transition-colors group-hover:text-[#1E5EFF] dark:text-white">
                      {s.name}
                      {s.status === "BLOCKED" ? (
                        <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">Deactivated</span>
                      ) : null}
                    </p>
                    <p className="break-all text-xs text-slate-500">{s.email}{s.phone ? ` · ${s.phone}` : ""}</p>
                    <p className="text-[11px] text-slate-400">
                      {s.department ? `${s.department} · ` : ""}
                      {s.managerName ? `Reports to ${s.managerName} · ` : ""}
                      Last active {day(s.lastActiveAt)}
                    </p>
                    </div>
                  </Link>
                  <Stat label="Follow-ups (month)" value={s.followUpsThisMonth} />
                  <Stat label="Total" value={s.followUpsTotal} />
                  <Stat label="Promised to pay" value={s.promisedToPay} />
                  <Stat label="Open leads" value={s.assignedLeads} />
                  <div className="col-span-4 flex items-center justify-end gap-2">
                    <Link href={`/admin/staff/${s.id}`} className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700">
                      View profile <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditing(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    <ManageMenu
                      member={s}
                      busy={busyId === s.id}
                      onReset={() => setResetFor(s)}
                      onAccess={() => setAccessFor(s.id)}
                      onToggle={() => act(s, "toggle")}
                      onDelete={() => act(s, "delete")}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * The "Manage" dropdown on a staff row: account actions in a menu anchored
 * to the button (opens upwards near the bottom of the window). Closes on an
 * outside click, Escape, or after an action.
 */
function ManageMenu({
  member,
  busy,
  onReset,
  onAccess,
  onToggle,
  onDelete,
}: {
  member: StaffMember;
  busy: boolean;
  onReset: () => void;
  onAccess: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const blocked = member.status === "BLOCKED";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    const r = button.current?.getBoundingClientRect();
    setUp(!!r && window.innerHeight - r.bottom < 300 && r.top > 300);
    setOpen((o) => !o);
  };
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  const item =
    "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left outline-none transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-800/70 dark:focus-visible:bg-slate-800/70";

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
          open
            ? "border-[#2563EB] bg-blue-50 text-[#2563EB] dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300"
            : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        }`}
      >
        <Settings2 className="h-3.5 w-3.5" /> Manage
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={`Manage ${member.name}`}
          onKeyDown={onMenuKey}
          className={`absolute right-0 z-50 w-[272px] origin-top-right rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_18px_48px_-12px_rgba(11,31,58,0.28)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-[0_18px_48px_-12px_rgba(0,0,0,0.7)] ${
            up ? "bottom-full mb-2" : "top-full mt-2"
          }`}
          style={{ animation: "jks-menu-in .16s cubic-bezier(.2,.8,.2,1)" }}
        >
          <style>{`@keyframes jks-menu-in { from { opacity: 0; transform: translateY(${up ? 4 : -4}px) scale(.98); } to { opacity: 1; transform: none; } }`}</style>
          <div className="px-3 pb-2 pt-1.5">
            <p className="truncate text-xs font-black text-slate-900 dark:text-white">{member.name}</p>
            <p className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
              {blocked ? "Deactivated" : "Active"} · Joined {day(member.createdAt)}
            </p>
          </div>
          <div className="h-px bg-slate-100 dark:bg-slate-800" />
          <div className="py-1">
            <button type="button" role="menuitem" className={item} onClick={pick(onReset)}>
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">Reset password</span>
                <span className="block text-[10.5px] text-slate-500 dark:text-slate-400">Set a new sign-in password</span>
              </span>
            </button>
            <button type="button" role="menuitem" className={item} onClick={pick(onAccess)}>
              <LayoutGrid className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">Page access</span>
                <span className="block text-[10.5px] text-slate-500 dark:text-slate-400">Choose which pages they can open</span>
              </span>
            </button>
            <button type="button" role="menuitem" disabled={busy} className={item} onClick={pick(onToggle)}>
              <Power className={`mt-0.5 h-4 w-4 shrink-0 ${blocked ? "text-emerald-600" : "text-amber-600"}`} />
              <span>
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">{blocked ? "Reactivate account" : "Deactivate account"}</span>
                <span className="block text-[10.5px] text-slate-500 dark:text-slate-400">{blocked ? "Let them sign in again" : "Stop them signing in; keeps their records"}</span>
              </span>
            </button>
          </div>
          <div className="h-px bg-slate-100 dark:bg-slate-800" />
          <div className="pt-1">
            <button type="button" role="menuitem" disabled={busy} className={`${item} hover:!bg-rose-50 focus-visible:!bg-rose-50 dark:hover:!bg-rose-950/30 dark:focus-visible:!bg-rose-950/30`} onClick={pick(onDelete)}>
              <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>
                <span className="block text-xs font-bold text-rose-600 dark:text-rose-400">Delete account</span>
                <span className="block text-[10.5px] text-slate-500 dark:text-slate-400">Permanent; follow-ups stay on records</span>
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ResetPasswordModal({ staffId, name, onClose, onDone }: { staffId: string; name: string; onClose: () => void; onDone: (text: string) => void }) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFailure(null);
    try {
      const res = await apiFetch(`/admin/staff/${staffId}/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, "Could not reset the password."));
      onDone(`Password changed. Give ${name} the new password.`);
      onClose();
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "Could not reset the password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Reset password for ${name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <PasswordInput className={INPUT} required autoFocus minLength={5} maxLength={128} autoComplete="new-password" aria-label={`New password for ${name}`} placeholder="New password (min 5 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
        {failure ? <p role="alert" className="text-xs font-semibold text-rose-600">{failure}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-[11px] font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button disabled={saving} className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50">
            {saving ? "Saving…" : "Save new password"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <p className="text-base font-black text-slate-900 dark:text-white">{value}</p>
      <p className="text-[10px] uppercase leading-tight tracking-wide text-slate-500">{label}</p>
    </div>
  );
}
