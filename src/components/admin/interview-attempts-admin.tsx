"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Search, XCircle } from "lucide-react";
import { INTERVIEW_ATTEMPTS_API, type AttemptsApi } from "@/lib/data/attempts-api";
import { ModalShell, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";
import { InterviewAllowanceCard } from "./interview-allowance-card";
import { InterviewDefaultAttempts } from "./interview-default-attempts";

type Requests = Awaited<ReturnType<AttemptsApi["fetchAttemptRequests"]>>;
type Allowances = Awaited<ReturnType<AttemptsApi["fetchAttemptAllowances"]>>;

const CARD =
  "overflow-hidden rounded-[20px] border border-white/70 bg-white/80 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:border-slate-800/80 dark:bg-surface-secondary/90 dark:shadow-none";
const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Requests for more attempts (mock interview or AI resume), and every student's limit. */
export function InterviewAttemptsAdmin({ api = INTERVIEW_ATTEMPTS_API }: { api?: AttemptsApi } = {}) {
  const [requests, setRequests] = useState<Requests | null>(null);
  const [students, setStudents] = useState<Allowances | null>(null);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [grants, setGrants] = useState<Record<string, number>>({});
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      setRequests(await api.fetchAttemptRequests());
    } catch (e) {
      setRequests([]);
      setError(msg(e));
    }
  }, [api]);

  const loadStudents = useCallback(async () => {
    try {
      setStudents(await api.fetchAttemptAllowances(search));
    } catch (e) {
      setStudents([]);
      setError(msg(e));
    }
  }, [search, api]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    const t = setTimeout(() => void loadStudents(), 300);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const decide = async (id: string, status: "APPROVED" | "REJECTED", requested: number) => {
    let note: string | undefined;
    if (status === "REJECTED") {
      const input = window.prompt("Optional note shown to the student:", "");
      if (input === null) return;
      note = input.trim() || undefined;
    }
    setWorking(id);
    setError(null);
    try {
      await api.reviewAttemptRequest(id, {
        status,
        reviewNote: note,
        ...(status === "APPROVED" ? { grantedAttempts: grants[id] ?? requested } : {}),
      });
      await Promise.all([loadRequests(), loadStudents()]);
    } catch (e) {
      setError(msg(e));
    } finally {
      setWorking(null);
    }
  };

  const pending = (requests ?? []).filter((r) => r.status === "PENDING");
  const decided = (requests ?? []).filter((r) => r.status !== "PENDING");

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      )}

      <InterviewDefaultAttempts api={api} onSaved={() => void loadStudents()} />

      <section className="space-y-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pending requests {requests ? `(${pending.length})` : ""}</h3>
        <div className={CARD}>
          {requests === null ? (
            <p className="flex items-center gap-2 p-5 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
          ) : pending.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No requests waiting.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {pending.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {r.student?.name ?? "Removed student"} <span className="font-normal text-slate-500">{r.student?.email}</span>
                      {r.kind === "PURCHASE" && (
                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200">
                          Purchase
                        </span>
                      )}
                    </p>
                    <p className="text-slate-500">
                      Asked for {r.requestedAttempts} · used {r.allowance.used} of {r.allowance.total} · {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </p>
                    {r.message && <p className="mt-1 text-slate-700 dark:text-slate-300">“{r.message}”</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                      Grant
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={grants[r.id] ?? r.requestedAttempts}
                        onChange={(e) => setGrants((g) => ({ ...g, [r.id]: Math.floor(Number(e.target.value) || 0) }))}
                        className={`${TPL_INPUT} !w-20 !py-1`}
                      />
                    </label>
                    <button type="button" disabled={working === r.id || !r.student} onClick={() => decide(r.id, "APPROVED", r.requestedAttempts)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button type="button" disabled={working === r.id} onClick={() => decide(r.id, "REJECTED", r.requestedAttempts)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-rose-900/60">
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Student attempt limits</h3>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search any student" aria-label="Search students" className={`${TPL_INPUT} !pl-9`} />
          </div>
        </div>
        <div className={`${CARD} overflow-x-auto`}>
          {students === null ? (
            <p className="p-5 text-sm text-slate-500">Loading…</p>
          ) : students.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">{search ? "No students match." : "No attempts recorded yet. Search to set a student's limit."}</p>
          ) : (
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 text-center">Total</th>
                  <th className="px-4 py-3 text-center">Used</th>
                  <th className="px-4 py-3 text-center">Remaining</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {students.map(({ student, allowance }) => (
                  <tr key={student.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{student.name}</div>
                      <div className="text-slate-500">{student.email}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">{allowance.total}</td>
                    <td className="px-4 py-3 text-center text-slate-700 dark:text-slate-300">{allowance.used}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">{allowance.remaining}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setEditing(student)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                        Edit limit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {decided.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-slate-500">Reviewed requests ({decided.length})</summary>
          <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
            {decided.map((r) => (
              <li key={r.id}>
                <b>{r.student?.name ?? "Removed student"}</b> · {r.status === "APPROVED" ? `approved (+${r.grantedAttempts})` : "rejected"} by {r.reviewedByName}
                {r.reviewedAt ? ` on ${new Date(r.reviewedAt).toLocaleDateString("en-IN")}` : ""}
                {r.reviewNote ? ` · ${r.reviewNote}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}

      {editing && (
        <ModalShell title={editing.name} subtitle={`${api.noun.charAt(0).toUpperCase()}${api.noun.slice(1)} attempt limit`} onClose={() => setEditing(null)} width="max-w-lg">
          <InterviewAllowanceCard api={api} studentId={editing.id} onChanged={() => void loadStudents()} />
        </ModalShell>
      )}
    </div>
  );
}
