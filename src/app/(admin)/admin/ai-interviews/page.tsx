"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { listInterviewResults } from "@/lib/data/admin-interviews-api";
import { BTN_GHOST, CARD, INPUT, MUTED, Status, label, useLoad } from "@/components/staff/ui";

export default function AdminAiInterviewsPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState({ search: "", status: "", page: 1 });
  useEffect(() => {
    const t = setTimeout(() => setFilter((f) => (f.search === search.trim() ? f : { ...f, search: search.trim(), page: 1 })), 300);
    return () => clearTimeout(t);
  }, [search]);
  const load = useCallback(() => listInterviewResults(filter), [filter]);
  const { data, error, loading } = useLoad(load);

  return (
    <>
      <DashboardTopbar title="AI Interviews" subtitle="Every student's mock interview results." />
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={`${INPUT} sm:w-80`} aria-label="Search" placeholder="Search student name, email or technology" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className={`${INPUT} sm:w-48`} aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 1 })}>
            <option value="">All statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="INTERRUPTED">Interrupted</option>
          </select>
        </div>
        <Status loading={loading && !data} error={error} empty={!!data && data.items.length === 0 && "No interviews found."} />
        <ul className="space-y-3">
          {data?.items.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/ai-interviews/${r.id}`} className={`${CARD} flex flex-wrap items-center justify-between gap-3 hover:border-[#2563EB]`}>
                <div className="min-w-0">
                  <p className="break-words text-sm font-bold text-slate-900 dark:text-white">{r.student.name}</p>
                  <p className={`break-all text-[11px] ${MUTED}`}>{r.student.email}</p>
                  <p className={`text-[11px] ${MUTED}`}>
                    {r.technology} · {label(r.type)} · {r.experience}
                    {r.attemptNumber ? ` · attempt ${r.attemptNumber}` : ""} · {new Date(r.startedAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-[#2563EB] dark:text-blue-400">{r.overallScore === null ? "—" : `${r.overallScore}%`}</p>
                  <p className={`max-w-[220px] text-[11px] ${MUTED}`}>{r.readinessVerdict ?? label(r.status)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {data && data.totalPages > 1 ? (
          <div className="flex items-center justify-center gap-3">
            <button type="button" className={BTN_GHOST} disabled={data.page <= 1 || loading} onClick={() => setFilter({ ...filter, page: data.page - 1 })}>Previous</button>
            <span className={`text-xs ${MUTED}`}>Page {data.page} of {data.totalPages}</span>
            <button type="button" className={BTN_GHOST} disabled={data.page >= data.totalPages || loading} onClick={() => setFilter({ ...filter, page: data.page + 1 })}>Next</button>
          </div>
        ) : null}
      </div>
    </>
  );
}
