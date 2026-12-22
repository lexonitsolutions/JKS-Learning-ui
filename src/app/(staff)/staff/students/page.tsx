"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, History, IndianRupee, Phone } from "lucide-react";
import {
  createBill,
  listCandidates,
  STUDENT_FOLLOW_UP_STATUSES,
  updateCandidate,
  type Candidate,
  type CandidateStatus,
} from "@/lib/api/staff-work-api";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { fetchSessionUser } from "@/lib/auth/use-mock-auth";
import { BTN, BTN_GHOST, CARD, ContactButtons, INPUT, MUTED, Page, Status, day, errorText, inrCents, label, useLoad } from "@/components/staff/ui";
import { FeeRequestModal } from "@/components/staff/fee-request-modal";
import { TimelineModal } from "@/components/staff/timeline-modal";
import { FollowUpStatusBadge, StudentStatusModal, followUpStatusLabel } from "@/components/staff/student-status";
import { TableScroll } from "@/components/common/table-scroll";
import { FeeUpdateModal } from "@/components/staff/fee-update-modal";

const PAGE_SIZE = 50;
/** Rows of students who registered but have not enrolled have no enrollment. */
type EnrolledCandidate = Candidate & { enrollmentId: string };
const isEnrolled = (c: Candidate): c is EnrolledCandidate => !!c.enrollmentId;
const rowKey = (c: Candidate) => c.enrollmentId ?? `user-${c.userId}`;

const STATUSES: CandidateStatus[] = [
  "REGISTERED", "NEW_ADMISSION", "ACTIVE", "PARTIAL_PAYMENT", "FEE_PENDING", "OVERDUE",
  "PAYMENT_COMPLETED", "COURSE_COMPLETED", "DROPPED", "ON_HOLD",
];

const ADMISSION_STYLE: Partial<Record<CandidateStatus, string>> = {
  OVERDUE: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  FEE_PENDING: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  PARTIAL_PAYMENT: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  PAYMENT_COMPLETED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  COURSE_COMPLETED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  NEW_ADMISSION: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  REGISTERED: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
  ACTIVE: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
};

const COL1 = 240;
const NEUTRAL_PILL = "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 text-[11px] font-black text-[#2563EB] ring-1 ring-blue-100 dark:from-blue-950/60 dark:to-indigo-950/60 dark:text-blue-300 dark:ring-blue-900/60">
      {initials(name) || "?"}
    </span>
  );
}

function AdmissionPill({ status }: { status: CandidateStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold ${ADMISSION_STYLE[status] ?? NEUTRAL_PILL}`}>
      {label(status)}
    </span>
  );
}

/** Pending amount first, then how much of the fee is paid, as a bar. */
function FeeSummary({ c, align = "left" }: { c: Candidate; align?: "left" | "right" }) {
  const pct = c.agreedFeeCents > 0 ? Math.min(100, Math.round((c.paidCents / c.agreedFeeCents) * 100)) : 0;
  const done = c.pendingCents <= 0;
  return (
    <div className={`w-full ${align === "right" ? "text-right" : ""}`}>
      <p className={`text-[13px] font-black tabular-nums ${done ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
        {done ? "Paid in full" : `${inrCents(c.pendingCents)} due`}
      </p>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden>
        <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-[#2563EB]"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className={`mt-1 text-[10.5px] tabular-nums ${MUTED}`}>
        {inrCents(c.paidCents)} of {inrCents(c.agreedFeeCents)} paid{c.nextDueDate ? ` · due ${day(c.nextDueDate)}` : ""}
      </p>
    </div>
  );
}

function FollowUpSummary({ c }: { c: Candidate }) {
  if (!isEnrolled(c)) return <span className={`text-[11px] ${MUTED}`}>Not enrolled yet</span>;
  return (
    <div className="space-y-1">
      <FollowUpStatusBadge value={c.followUpStatus} />
      {c.followUpStatusAt ? (
        <p className={`whitespace-nowrap text-[10.5px] ${MUTED}`}>
          {day(c.followUpStatusAt)}
          {c.followUpStatusBy ? ` · ${c.followUpStatusBy}` : ""}
        </p>
      ) : null}
      {c.nextFollowUpAt ? (
        <p className="flex items-center gap-1 whitespace-nowrap text-[10.5px] font-semibold text-[#2563EB] dark:text-blue-400">
          <CalendarClock className="h-3 w-3" /> Next {day(c.nextFollowUpAt)}
        </p>
      ) : null}
    </div>
  );
}

const ICON_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white";
const LOG_BTN =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-bold text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-700";

export default function StaffCandidatesPage() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [scope, setScope] = useState("all");
  const [status, setStatus] = useState("ALL");
  const [followUp, setFollowUp] = useState("ALL");
  const [meId, setMeId] = useState<string | null>(null);
  const [feeFor, setFeeFor] = useState<EnrolledCandidate | null>(null);
  const [historyFor, setHistoryFor] = useState<EnrolledCandidate | null>(null);
  const [statusFor, setStatusFor] = useState<EnrolledCandidate | null>(null);
  const [payFor, setPayFor] = useState<EnrolledCandidate | null>(null);
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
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
  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (c) =>
          (status === "ALL" || c.status === status) &&
          (followUp === "ALL" || (followUp === "NONE" ? !c.followUpStatus : c.followUpStatus === followUp)),
      ),
    [data, status, followUp],
  );
  // Back to the first page whenever the list changes shape.
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = rows.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset paging when filters change
    setPage(0);
  }, [term, scope, status, followUp]);

  const summary = useMemo(() => {
    const all = data ?? [];
    const today = new Date().toISOString().slice(0, 10);
    return {
      // Same people as the admin Learners list: one per student account.
      students: new Set(all.map((c) => c.userId)).size,
      enrolments: all.filter(isEnrolled).length,
      registered: all.filter((c) => !isEnrolled(c)).length,
      pending: all.reduce((t, c) => t + c.pendingCents, 0),
      overdue: all.filter((c) => c.status === "OVERDUE").length,
      dueToday: all.filter((c) => c.nextFollowUpAt && c.nextFollowUpAt.slice(0, 10) <= today).length,
      notLogged: all.filter((c) => !c.followUpStatus).length,
    };
  }, [data]);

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

  const assigned = (c: Candidate) =>
    c.assignedStaffName ? (
      <span className="font-semibold text-slate-800 dark:text-slate-100">{c.assignedStaffId === meId ? "You" : c.assignedStaffName}</span>
    ) : isEnrolled(c) && meId && session?.role === "staff" ? (
      <button
        type="button"
        className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300"
        onClick={() => run(() => updateCandidate(c.enrollmentId, { assignedStaffId: meId }), "Assigned to you.")}
      >
        Assign to me
      </button>
    ) : (
      <span className="italic text-slate-400">Unassigned</span>
    );

  const actions = (c: Candidate, key: string, open: boolean, compact = false) =>
    isEnrolled(c) ? (
      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
        <button type="button" className={LOG_BTN} onClick={() => setStatusFor(c)}>
          <ClipboardList className="h-3.5 w-3.5" /> {compact ? "Log" : "Log status"}
        </button>
        {c.pendingCents > 0 ? (
          <button type="button" className={ICON_BTN} onClick={() => setPayFor(c)} aria-label={`Update fees for ${c.studentName}`} title="Update fees">
            <IndianRupee className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <button type="button" className={ICON_BTN} onClick={() => setHistoryFor(c)} aria-label={`Activity for ${c.studentName}`} title="Activity and notes">
          <History className="h-3.5 w-3.5" />
        </button>
        {compact ? null : (
          <button type="button" className={ICON_BTN} onClick={() => setExpanded(open ? null : key)} aria-label={`${open ? "Hide" : "Show"} details for ${c.studentName}`} title="Details">
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>
    ) : (
      <div className="flex justify-end">
        <ContactButtons phone={c.studentPhone} name={c.studentName} about="your JKS Learning registration" />
      </div>
    );

  const details = (c: Candidate) =>
    !isEnrolled(c) ? (
      <p className="text-[11px] text-slate-600 dark:text-slate-300">
        {c.studentName} registered on {day(c.enrolledAt)} ({c.studentEmail}) and has not enrolled in a course yet.
      </p>
    ) : (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <ContactButtons phone={c.studentPhone} name={c.studentName} about={c.courseTitle} />
          {c.pendingCents > 0 ? <button type="button" className={BTN} onClick={() => setPayFor(c)}>Update fees</button> : null}
          <button type="button" className={BTN_GHOST} onClick={() => setFeeFor(c)}>Request fee change</button>
          {c.pendingCents > 0 ? (
            <button type="button" className={BTN_GHOST} onClick={() => run(() => createBill(c.enrollmentId), "Bill created. See Invoices & Bills.")}>Bill pending amount</button>
          ) : null}
          {c.nextInstallmentItemId ? <a className={BTN_GHOST} href="/staff/fees">Log fee follow-up</a> : null}
          <select
            className={`${INPUT} w-full sm:w-auto`}
            aria-label={`Set admission status of ${c.studentName}`}
            value={c.manualStatus ?? ""}
            onChange={(e) => run(() => updateCandidate(c.enrollmentId, { candidateStatus: (e.target.value || null) as "ON_HOLD" | "DROPPED" | null }), "Admission status updated.")}
          >
            <option value="">Automatic admission status</option>
            <option value="ON_HOLD">On hold</option>
            <option value="DROPPED">Dropped</option>
          </select>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Follow-up log ({c.followUps.length})</p>
            {c.followUps.length === 0 ? (
              <p className={`text-[11px] ${MUTED}`}>Nothing logged yet. Use “Log status”.</p>
            ) : (
              <ol className="space-y-2 border-l border-slate-200 pl-3 dark:border-slate-700">
                {c.followUps.map((f) => (
                  <li key={f.id} className="text-[11px]">
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      {followUpStatusLabel(f.outcome)}
                      <span className={`font-normal ${MUTED}`}> · {day(f.createdAt)} · {f.staffName}{f.channel ? ` · ${label(f.channel)}` : ""}</span>
                    </p>
                    {f.notes ? <p className="text-slate-600 dark:text-slate-300">{f.notes}</p> : null}
                    {f.nextFollowUpAt ? <p className={MUTED}>Next follow-up {day(f.nextFollowUpAt)}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Payments ({c.payments.length})</p>
            {c.payments.length === 0 ? (
              <p className={`text-[11px] ${MUTED}`}>No payments yet.</p>
            ) : (
              <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                {c.payments.map((p) => (
                  <li key={p.id ?? p.createdAt}>
                    {day(p.createdAt)} · paid <b>{inrCents(p.amountCents)}</b>{p.paymentType ? ` (${label(p.paymentType)})` : ""}
                    {p.transactionRef ? <span className={MUTED}> · Ref {p.transactionRef}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );

  return (
    <Page title="Candidates" subtitle="Admissions, fee position and the follow-up status of every student.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          ["Students", String(summary.students)],
          ["Enrolments", String(summary.enrolments)],
          ["Registered, not enrolled", String(summary.registered)],
          ["Pending fees", inrCents(summary.pending)],
          ["Overdue", String(summary.overdue)],
        ].map(([k, v]) => (
          <div key={k} className={`${CARD} !p-4`}>
            <p className={`text-[10px] font-bold uppercase tracking-wide ${MUTED}`}>{k}</p>
            <p className="mt-1 truncate text-lg font-black tabular-nums text-slate-900 dark:text-white sm:text-xl">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-row">
        <input className={`${INPUT} sm:col-span-2 lg:w-80`} aria-label="Search" placeholder="Search name, email, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={`${INPUT} lg:w-44`} aria-label="Assignment" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">All students</option>
          {session?.role === "staff" ? <option value="mine">Assigned to me</option> : null}
        </select>
        <select className={`${INPUT} lg:w-48`} aria-label="Admission status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All admission statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <select className={`${INPUT} lg:w-52`} aria-label="Student status" value={followUp} onChange={(e) => setFollowUp(e.target.value)}>
          <option value="ALL">All student statuses</option>
          <option value="NONE">Not logged yet</option>
          {STUDENT_FOLLOW_UP_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      {message ? (
        <p role="status" className={`text-xs font-semibold ${message.failed ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{message.text}</p>
      ) : null}
      <Status loading={loading && !data} error={error} empty={!!data && rows.length === 0 && "No candidates match."} />

      {rows.length > 0 ? (
        <>
          {/* Desktop and wide tablets: a table with Student and Actions pinned. */}
          <TableScroll className="hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary lg:block">
            <table className="w-full min-w-[1080px] text-left text-xs">
              <thead>
                <tr className="whitespace-nowrap text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="sticky-l sticky-edge py-3.5 pl-4 pr-3" style={{ minWidth: COL1 }}>Student</th>
                  <th className="px-3 py-3.5">Course</th>
                  <th className="px-3 py-3.5">Follow-up</th>
                  <th className="px-3 py-3.5" style={{ minWidth: 190 }}>Fees</th>
                  <th className="px-3 py-3.5">Assigned to</th>
                  <th className="sticky-r py-3.5 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-slate-700 dark:text-slate-300 [&>tr>td]:border-b [&>tr>td]:border-slate-100 dark:[&>tr>td]:border-slate-800/80">
                {pageRows.map((c) => {
                  const key = rowKey(c);
                  const open = expanded === key;
                  return (
                    <Fragment key={key}>
                      <tr className={`align-top transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/30 ${open ? "bg-slate-50/70 dark:bg-slate-900/40" : ""}`}>
                        <td className="sticky-l sticky-edge py-3.5 pl-4 pr-3" style={{ minWidth: COL1 }}>
                          <button type="button" onClick={() => setExpanded(open ? null : key)} aria-expanded={open} className="group flex w-full items-center gap-2.5 text-left">
                            <Avatar name={c.studentName} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-bold text-slate-900 group-hover:text-[#2563EB] dark:text-white dark:group-hover:text-blue-400">{c.studentName}</span>
                              <span className={`block truncate text-[11px] ${MUTED}`}>{c.studentPhone ?? c.studentEmail}</span>
                            </span>
                            <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                          </button>
                        </td>
                        <td className="max-w-[240px] px-3 py-3.5">
                          <p className="line-clamp-2 font-semibold text-slate-800 dark:text-slate-100" title={c.courseTitle}>{c.courseTitle}</p>
                          <div className="mt-1.5"><AdmissionPill status={c.status} /></div>
                        </td>
                        <td className="px-3 py-3.5"><FollowUpSummary c={c} /></td>
                        <td className="px-3 py-3.5" style={{ minWidth: 190 }}><FeeSummary c={c} /></td>
                        <td className="px-3 py-3.5 whitespace-nowrap">{assigned(c)}</td>
                        <td className="sticky-r py-3.5 pl-3 pr-4">{actions(c, key, open)}</td>
                      </tr>
                      {open ? (
                        <tr className="bg-slate-50/70 dark:bg-slate-900/40">
                          <td colSpan={6} className="px-4 py-4">
                            <div className="sticky left-4 max-w-[min(1100px,calc(100vw-6rem))]">{details(c)}</div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>

          {/* Phones and tablets: one card per student. */}
          <ul className="space-y-3 lg:hidden">
            {pageRows.map((c) => {
              const key = rowKey(c);
              const open = expanded === key;
              return (
                <li key={key} className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
                  <button type="button" onClick={() => setExpanded(open ? null : key)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
                    <Avatar name={c.studentName} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">{c.studentName}</span>
                          <span className={`flex items-center gap-1 truncate text-[11px] ${MUTED}`}>
                            <Phone className="h-3 w-3 shrink-0" /> {c.studentPhone ?? c.studentEmail}
                          </span>
                        </span>
                        <AdmissionPill status={c.status} />
                      </span>
                      <span className="mt-2 line-clamp-2 block text-xs font-semibold text-slate-700 dark:text-slate-200">{c.courseTitle}</span>
                    </span>
                  </button>
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800 min-[480px]:grid-cols-2">
                    <FeeSummary c={c} />
                    <div className="flex items-start justify-between gap-2 min-[480px]:flex-col">
                      <FollowUpSummary c={c} />
                      <span className="text-[11px]">{assigned(c)}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/30">
                    <button type="button" onClick={() => setExpanded(open ? null : key)} className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {open ? "Hide details" : "Details"} <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {actions(c, key, open, true)}
                  </div>
                  {open ? <div className="border-t border-slate-100 p-4 dark:border-slate-800">{details(c)}</div> : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      {rows.length > PAGE_SIZE ? (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Showing <b className="text-slate-800 dark:text-slate-100">{currentPage * PAGE_SIZE + 1}–{Math.min(rows.length, (currentPage + 1) * PAGE_SIZE)}</b> of {rows.length}
          </span>
          <span className="flex items-center gap-1">
            <button type="button" className={BTN_GHOST} disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} aria-label="Previous page">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-bold text-slate-700 dark:text-slate-200">Page {currentPage + 1} of {pageCount}</span>
            <button type="button" className={BTN_GHOST} disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)} aria-label="Next page">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </span>
        </nav>
      ) : rows.length > 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Showing all {rows.length}.</p>
      ) : null}

      {payFor ? (
        <FeeUpdateModal
          enrollmentId={payFor.enrollmentId}
          studentName={payFor.studentName}
          onClose={() => setPayFor(null)}
          onSaved={() => reload()}
        />
      ) : null}

      {statusFor ? (
        <StudentStatusModal
          enrollmentId={statusFor.enrollmentId}
          name={statusFor.studentName}
          onClose={() => setStatusFor(null)}
          onSaved={() => {
            setMessage({ text: `Status logged for ${statusFor.studentName}.` });
            reload();
          }}
        />
      ) : null}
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
