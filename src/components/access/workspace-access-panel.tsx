"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { listAccessUsers, ROLE_NAMES, type ManagedRole } from "@/lib/api/access-api";
import { setWorkspaceView } from "@/lib/access/use-access";
import type { ViewableWorkspace } from "@/lib/access/paths";
import { BTN_GHOST, CARD, INPUT, MUTED, Status, useLoad } from "@/components/staff/ui";
import { PageAccessModal } from "./page-picker";

const WORKSPACES: { view: ViewableWorkspace; name: string; href: string; note: string }[] = [
  { view: "staff", name: "Staff", href: "/staff", note: "Daily work, leads, fees and tasks" },
  { view: "head", name: "Head", href: "/head", note: "Batches, assessments and fee approvals" },
  { view: "instructor", name: "Tutor", href: "/instructor", note: "Batches, students and courses" },
  { view: "student", name: "Student", href: "/dashboard", note: "Shows your own account's learning data" },
];

export function WorkspaceAccessPanel({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [role, setRole] = useState("STAFF");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const load = useCallback(() => listAccessUsers(role, term), [role, term]);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className={BTN_GHOST}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to settings
      </button>

      <section className={CARD}>
        <h2 className="text-sm font-black text-slate-900 dark:text-white">Switch workspace</h2>
        <p className={`mt-1 text-xs ${MUTED}`}>
          Open any workspace with your administrator account. You stay signed in as yourself; nothing is done in another person&apos;s name.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKSPACES.map((w) => (
            <button
              key={w.view}
              type="button"
              onClick={() => {
                setWorkspaceView(w.view);
                router.push(w.href);
              }}
              className="cursor-pointer rounded-2xl border border-slate-200 p-4 text-left hover:border-[#2563EB] dark:border-slate-700"
            >
              <span className="flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white">
                {w.name} <ArrowRight className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              </span>
              <span className={`mt-1 block text-[11px] ${MUTED}`}>{w.note}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-sm font-black text-slate-900 dark:text-white">Page access by person</h2>
        <p className={`mt-1 text-xs ${MUTED}`}>Hide pages from one person, or give them admin pages. Changes apply to their next request.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <select className={`${INPUT} sm:w-40`} aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            {(Object.keys(ROLE_NAMES) as ManagedRole[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}
          </select>
          <input className={`${INPUT} sm:w-80`} aria-label="Search" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Status loading={loading && !data} error={error} empty={!!data && data.length === 0 && "No one found."} />
        <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
          {data?.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white">{u.name}</p>
                <p className={`break-all text-[11px] ${MUTED}`}>
                  {u.email}
                  {u.hidden || u.granted ? ` · ${u.granted} extra, ${u.hidden} hidden` : " · default pages"}
                </p>
              </div>
              <button type="button" className={BTN_GHOST} onClick={() => setEditing(u.id)}>Manage pages</button>
            </li>
          ))}
        </ul>
        {data && data.length === 100 ? <p className={`mt-2 text-[11px] ${MUTED}`}>Showing the first 100. Search to find others.</p> : null}
      </section>

      {editing ? <PageAccessModal userId={editing} onClose={() => setEditing(null)} onSaved={reload} /> : null}
    </div>
  );
}
