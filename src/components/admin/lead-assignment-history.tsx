"use client";

import { useEffect, useState } from "react";
import { fetchLeadAssignments, type LeadAssignmentEntry } from "@/lib/data/leads-api";

function describe(e: LeadAssignmentEntry) {
  if (e.action === "SELF_ASSIGNED") return `${e.toStaffName} took this lead`;
  if (e.action === "UNASSIGNED") return `Unassigned from ${e.fromStaffName ?? "staff"}`;
  if (e.action === "REASSIGNED") return `Moved from ${e.fromStaffName ?? "staff"} to ${e.toStaffName}`;
  return `Assigned to ${e.toStaffName}`;
}

export function LeadAssignmentHistory({ leadId }: { leadId: string }) {
  const [rows, setRows] = useState<LeadAssignmentEntry[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchLeadAssignments(leadId)
      .then((r) => !cancelled && setRows(r))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [leadId]);

  if (error) return <p className="text-[11px] text-slate-400">Assignment history is unavailable.</p>;
  if (!rows) return <p className="text-[11px] text-slate-400">Loading assignment history…</p>;
  if (rows.length === 0) return <p className="text-[11px] text-slate-400">No assignment changes yet.</p>;

  return (
    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
      {rows.map((r) => (
        <li key={r.id}>
          <b>{describe(r)}</b>
          {r.action !== "SELF_ASSIGNED" && r.actorName ? ` by ${r.actorName}` : ""} ·{" "}
          {new Date(r.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
        </li>
      ))}
    </ul>
  );
}
