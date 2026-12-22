"use client";

import { useState } from "react";
import { cancelFeeRequest, decideFeeRequest, listFeeRequests, type FeeRequest } from "@/lib/api/staff-work-api";
import { BTN, BTN_GHOST, CARD, INPUT, MUTED, Page, SearchBox, Status, day, errorText, inrCents, useLoad } from "./ui";

const STATUS: Record<FeeRequest["status"], { text: string; tone: string }> = {
  PENDING_ADMIN: { text: "Waiting for admin", tone: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" },
  PENDING_HEAD: { text: "Waiting for course head", tone: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" },
  APPROVED: { text: "Approved and applied", tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  REJECTED: { text: "Rejected", tone: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" },
  CANCELLED: { text: "Withdrawn", tone: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

function RequestCard({ r, canWithdraw, onChanged }: { r: FeeRequest; canWithdraw: boolean; onChanged: () => void }) {
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = r.status === "PENDING_ADMIN" || r.status === "PENDING_HEAD";

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-black text-slate-900 dark:text-white">{r.studentName}</h2>
          <p className={`text-xs ${MUTED}`}>
            {r.courseTitle}
            {r.invoiceNumber ? ` · ${r.invoiceNumber}` : " · course fee"} · {r.requestedByName} · {day(r.createdAt)}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS[r.status].tone}`}>{STATUS[r.status].text}</span>
      </div>
      <p className="mt-3 text-sm font-black text-slate-900 dark:text-white">
        {inrCents(r.currentAmountCents)} → {inrCents(r.proposedAmountCents)}
      </p>
      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{r.reason}</p>

      <details className="mt-3">
        <summary className={`cursor-pointer text-[11px] font-bold ${MUTED}`}>History</summary>
        <ol className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
          {(r.history ?? []).map((h) => (
            <li key={`${h.at}-${h.action}`} className="text-[11px] text-slate-600 dark:text-slate-300">
              <b>{h.action.replace(/_/g, " ").toLowerCase()}</b> · {h.byName} · {new Date(h.at).toLocaleString("en-IN")} — {h.remarks}
            </li>
          ))}
        </ol>
      </details>

      {r.canDecide ? (
        <div className="mt-3 space-y-2">
          <textarea className={INPUT} rows={2} aria-label="Remarks" placeholder="Remarks (required)" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className={BTN} disabled={busy || remarks.trim().length < 3} onClick={() => run(() => decideFeeRequest(r.id, "APPROVE", remarks.trim()))}>
              Approve
            </button>
            <button type="button" className={BTN_GHOST} disabled={busy || remarks.trim().length < 3} onClick={() => run(() => decideFeeRequest(r.id, "REJECT", remarks.trim()))}>
              Reject
            </button>
          </div>
        </div>
      ) : null}
      {open && canWithdraw ? (
        <button type="button" className={`${BTN_GHOST} mt-3`} disabled={busy} onClick={() => run(() => cancelFeeRequest(r.id))}>
          Withdraw
        </button>
      ) : null}
      {r.status === "APPROVED" && r.type === "FEE_CHANGE" ? (
        <p className={`mt-2 text-[11px] ${MUTED}`}>Any unpaid instalments are re-spread to the new fee. Check the plan if the student has one.</p>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
    </article>
  );
}

export function ApprovalsView({ viewer }: { viewer: "staff" | "admin" | "head" }) {
  const { data, error, loading, reload } = useLoad(listFeeRequests);
  const [filter, setFilter] = useState<"OPEN" | "ALL">("OPEN");
  const [search, setSearch] = useState("");
  const words = search.trim().toLowerCase().split(/\s+/);
  const rows = (data ?? []).filter(
    (r) =>
      (filter === "ALL" || r.status.startsWith("PENDING")) &&
      words.every((w) => `${r.studentName} ${r.courseTitle} ${r.invoiceNumber ?? ""} ${r.requestedByName}`.toLowerCase().includes(w)),
  );

  return (
    <Page
      title="Fee approvals"
      subtitle="Staff request → course head approval → admin approval → applied."
      actions={
        <>
          <SearchBox className="w-full sm:w-64" label="Search requests" placeholder="Search name, course, invoice" value={search} onChange={setSearch} />
          <select className={`${INPUT} sm:!w-40`} aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value as "OPEN" | "ALL")}>
            <option value="OPEN">Open requests</option>
            <option value="ALL">All requests</option>
          </select>
        </>
      }
    >
      <Status loading={loading && !data} error={error} empty={!!data && rows.length === 0 && (search.trim() ? `No request matches "${search.trim()}".` : "No requests here.")} />
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map((r) => (
          <RequestCard key={r.id} r={r} canWithdraw={viewer === "staff"} onChanged={reload} />
        ))}
      </div>
    </Page>
  );
}
