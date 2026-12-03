"use client";

import { useCallback, useEffect, useState } from "react";
import { createBill, listCandidates, updateCandidate, type Candidate, type CandidateStatus } from "@/lib/api/staff-work-api";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { fetchSessionUser } from "@/lib/auth/use-mock-auth";
import { BTN, BTN_GHOST, CARD, ContactButtons, INPUT, MUTED, Page, Status, day, errorText, inrCents, label, useLoad } from "@/components/staff/ui";
import { FeeRequestModal } from "@/components/staff/fee-request-modal";
import { TimelineModal } from "@/components/staff/timeline-modal";

const STATUSES: CandidateStatus[] = [
  "NEW_ADMISSION", "ACTIVE", "PARTIAL_PAYMENT", "FEE_PENDING", "OVERDUE",
  "PAYMENT_COMPLETED", "COURSE_COMPLETED", "DROPPED", "ON_HOLD",
];

export default function StaffCandidatesPage() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [scope, setScope] = useState("all");
  const [status, setStatus] = useState("ALL");
  const [meId, setMeId] = useState<string | null>(null);
  const [feeFor, setFeeFor] = useState<Candidate | null>(null);
  const [historyFor, setHistoryFor] = useState<Candidate | null>(null);
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);
  const session = useMockSession();

  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    void fetchSessionUser().then((me) => setMeId((me as { id?: string } | null)?.id ?? null));
  }, [session?.email]);

  const load = useCallback(() => listCandidates({ search: term || undefined, scope }), [term, scope]);
  const { data, error, loading, reload } = useLoad(load);
  const rows = (data ?? []).filter((c) => status === "ALL" || c.status === status);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setMessage(null);
    try {
      await action();
      setMessage({ text: done });
      reload();
    } catch (e) {
      setMessage({ text: errorText(e), failed: true });
    }
  };

  return (
    <Page title="Candidates" subtitle="Fee position, status and follow-up history for each admission.">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className={`${INPUT} sm:w-80`} aria-label="Search" placeholder="Search name, email, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={`${INPUT} sm:w-48`} aria-label="Assignment" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">All candidates</option>
          {session?.role === "staff" ? <option value="mine">Assigned to me</option> : null}
        </select>
        <select className={`${INPUT} sm:w-48`} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </div>
      {message ? (
        <p role="status" className={`text-xs font-semibold ${message.failed ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{message.text}</p>
      ) : null}
      <Status loading={loading && !data} error={error} empty={!!data && rows.length === 0 && "No candidates match."} />

      <ul className="space-y-3">
        {rows.map((c) => (
          <li key={c.enrollmentId} className={CARD}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-black text-slate-900 dark:text-white">{c.studentName}</p>
                <p className={`text-[11px] ${MUTED}`}>{c.courseTitle} · {c.studentPhone ?? c.studentEmail}</p>
                <p className={`text-[11px] ${MUTED}`}>
                  {label(c.status)} · {c.assignedStaffName ? `with ${c.assignedStaffName}` : "unassigned"}
                </p>
              </div>
              <ContactButtons phone={c.studentPhone} name={c.studentName} about={c.courseTitle} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              {[
                ["Total fee", inrCents(c.agreedFeeCents)],
                ["Paid", inrCents(c.paidCents)],
                ["Pending", inrCents(c.pendingCents)],
                ["Due date", day(c.nextDueDate)],
                ["Next follow-up", day(c.nextFollowUpAt)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className={`text-[10px] font-bold uppercase ${MUTED}`}>{k}</dt>
                  <dd className="font-bold text-slate-900 dark:text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {meId && session?.role === "staff" && !c.assignedStaffId ? (
                <button type="button" className={BTN} onClick={() => run(() => updateCandidate(c.enrollmentId, { assignedStaffId: meId }), "Assigned to you.")}>Assign to me</button>
              ) : null}
              <button type="button" className={BTN_GHOST} onClick={() => setHistoryFor(c)}>Activity and notes</button>
              <button type="button" className={BTN_GHOST} onClick={() => setFeeFor(c)}>Request fee change</button>
              {c.pendingCents > 0 ? (
                <button type="button" className={BTN_GHOST} onClick={() => run(() => createBill(c.enrollmentId), "Bill created. See Bills.")}>Bill pending amount</button>
              ) : null}
              <select
                className={`${INPUT} w-auto`}
                aria-label={`Set status of ${c.studentName}`}
                value={c.manualStatus ?? ""}
                onChange={(e) => run(() => updateCandidate(c.enrollmentId, { candidateStatus: (e.target.value || null) as "ON_HOLD" | "DROPPED" | null }), "Status updated.")}
              >
                <option value="">Automatic status</option>
                <option value="ON_HOLD">On hold</option>
                <option value="DROPPED">Dropped</option>
              </select>
              {c.nextInstallmentItemId ? <a className={BTN_GHOST} href="/staff/fees">Log follow-up</a> : null}
            </div>
            <details className="mt-3">
              <summary className={`cursor-pointer text-[11px] font-bold ${MUTED}`}>
                History: {c.payments.length} payment(s), {c.followUps.length} follow-up(s)
              </summary>
              <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                {c.payments.map((p) => (
                  <li key={p.createdAt}>{day(p.createdAt)} · paid {inrCents(p.amountCents)}{p.paymentType ? ` (${label(p.paymentType)})` : ""}</li>
                ))}
                {c.followUps.map((f) => (
                  <li key={f.id}>{day(f.createdAt)} · {f.staffName}: {label(f.outcome)}{f.notes ? ` — ${f.notes}` : ""}</li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>

      {historyFor ? (
        <TimelineModal enrollmentId={historyFor.enrollmentId} name={historyFor.studentName} onClose={() => setHistoryFor(null)} />
      ) : null}
      {feeFor ? (
        <FeeRequestModal
          target={{ type: "FEE_CHANGE", id: feeFor.enrollmentId, title: `${feeFor.studentName} · ${feeFor.courseTitle}`, currentCents: feeFor.agreedFeeCents }}
          onClose={() => setFeeFor(null)}
          onSent={() => setMessage({ text: "Sent to the course head for approval." })}
        />
      ) : null}
    </Page>
  );
}
