"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeIndianRupee,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  Megaphone,
  Phone,
  PhoneCall,
  RefreshCw,
  Users,
} from "lucide-react";
import { getStaffProfile, type StaffProfile } from "@/lib/api/staff-work-api";
import { StaffProfileEditor } from "@/components/admin/staff-profile-editor";
import { CARD, MUTED, Status, day, inrCents, label, useLoad } from "@/components/staff/ui";
import { FollowUpStatusBadge, followUpStatusLabel } from "@/components/staff/student-status";
import { TableScroll } from "@/components/common/table-scroll";

type Tab = "students" | "leads" | "tasks" | "activity";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "ST";

const LEAD_TONE: Record<string, string> = {
  NEW: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  ASSIGNED: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  FOLLOW_UP: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  DEMO_SCHEDULED: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
  CONVERTED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  LOST: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

function Kpi({ icon: Icon, label: name, value, hint, tone }: { icon: typeof Users; label: string; value: string; hint?: string; tone: string }) {
  return (
    <div className={`${CARD} flex items-start gap-3`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className={`text-[10px] font-bold uppercase tracking-wide ${MUTED}`}>{name}</p>
        <p className="mt-0.5 truncate text-lg font-black text-slate-900 dark:text-white">{value}</p>
        {hint ? <p className={`text-[11px] ${MUTED}`}>{hint}</p> : null}
      </div>
    </div>
  );
}

function Breakdown({ title, data, tone }: { title: string; data: Record<string, number>; tone?: (k: string) => string }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((t, [, v]) => t + v, 0);
  return (
    <div className={CARD}>
      <p className="text-xs font-bold text-slate-900 dark:text-white">{title}</p>
      {total === 0 ? (
        <p className={`mt-3 text-[11px] ${MUTED}`}>Nothing yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {entries.map(([k, v]) => (
            <li key={k}>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>{label(k)}</span>
                <span className="tabular-nums">{v}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className={`h-full rounded-full ${tone?.(k) ?? "bg-[#2563EB]"}`} style={{ width: `${(v / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminStaffProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  // A fresh instance per staff member: no data, tab or search carries over
  // from the previously opened profile.
  return <StaffProfileScreen key={id} id={id} />;
}

function StaffProfileScreen({ id }: { id: string }) {
  const load = useCallback(() => getStaffProfile(id), [id]);
  const { data: loaded, error, loading, reload } = useLoad(load);
  // Never show a response that belongs to someone else.
  const data = loaded && loaded.staff.id === id ? loaded : null;
  const [tab, setTab] = useState<Tab>("students");
  const [q, setQ] = useState("");

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-4 sm:p-6 lg:p-8">
        <Link href="/admin/staff" className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> All staff
        </Link>
        <Status loading={loading} error={error} />
      </div>
    );
  }
  return <Profile data={data} tab={tab} setTab={setTab} q={q} setQ={setQ} loading={loading} reload={reload} />;
}

function Profile({
  data,
  tab,
  setTab,
  q,
  setQ,
  loading,
  reload,
}: {
  data: StaffProfile;
  tab: Tab;
  setTab: (t: Tab) => void;
  q: string;
  setQ: (s: string) => void;
  loading: boolean;
  reload: () => void;
}) {
  const { staff, kpis } = data;
  const term = q.trim().toLowerCase();
  const match = (...values: (string | null | undefined)[]) => !term || values.some((v) => v?.toLowerCase().includes(term));
  const students = useMemo(() => data.students.filter((s) => match(s.studentName, s.courseTitle, s.studentPhone, s.studentEmail)), [data.students, term]); // eslint-disable-line react-hooks/exhaustive-deps
  const leads = useMemo(() => data.leads.filter((l) => match(l.name, l.phone, l.interestedCourse)), [data.leads, term]); // eslint-disable-line react-hooks/exhaustive-deps
  const tasks = useMemo(() => data.tasks.filter((t) => match(t.title, t.candidateName)), [data.tasks, term]); // eslint-disable-line react-hooks/exhaustive-deps
  const collectionRate = kpis.feeTotalCents ? Math.round((kpis.collectedCents / kpis.feeTotalCents) * 100) : 0;
  const conversion = kpis.totalLeads ? Math.round((kpis.convertedLeads / kpis.totalLeads) * 100) : 0;
  const maxDay = Math.max(1, ...data.activity.map((a) => a.count));
  const blocked = staff.status === "BLOCKED";
  const [editing, setEditing] = useState(false);

  const TABS: [Tab, string, number][] = [
    ["students", "Assigned students", data.students.length],
    ["leads", "Leads", data.leads.length],
    ["tasks", "Tasks", data.tasks.length],
    ["activity", "Follow-up log", data.followUps.length],
  ];

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <Link href="/admin/staff" className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> All staff
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" onClick={reload} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E5EFF] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#164ad1]">
            Edit profile
          </button>
        </div>
      </div>
      {editing ? (
        <StaffProfileEditor staff={staff} onClose={() => setEditing(false)} onSaved={reload} />
      ) : null}

      {/* Header */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
        <div className="h-20 bg-gradient-to-r from-[#2563EB] via-indigo-500 to-cyan-500" />
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="-mt-10 flex items-end gap-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-blue-600 to-indigo-600 text-2xl font-black text-white shadow-lg dark:border-surface-secondary">
              {initials(staff.name)}
            </div>
            <div className="pb-1">
              <h1 className="flex flex-wrap items-center gap-2 text-xl font-black text-slate-900 dark:text-white">
                {staff.name}
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${blocked ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"}`}>
                  {blocked ? "Deactivated" : "Active"}
                </span>
                {staff.canAssignLeads ? (
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">Can assign leads</span>
                ) : null}
              </h1>
              <p className={`text-xs ${MUTED}`}>
                Staff{staff.department ? ` · ${staff.department}` : ""} · joined {day(staff.createdAt)} · last active {day(kpis.lastActiveAt)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Reports to{" "}
                {staff.manager ? (
                  staff.manager.role === "STAFF" ? (
                    <Link href={`/admin/staff/${staff.manager.id}`} className="font-bold text-[#1E5EFF] hover:underline">{staff.manager.name}</Link>
                  ) : (
                    <b>{staff.manager.name}</b>
                  )
                ) : (
                  <span className="italic text-slate-400">no manager set</span>
                )}
                {staff.reports.length ? (
                  <>
                    {" "}· manages{" "}
                    {staff.reports.map((r, i) => (
                      <span key={r.id}>
                        {i ? ", " : ""}
                        <Link href={`/admin/staff/${r.id}`} className="font-bold text-[#1E5EFF] hover:underline">{r.name}</Link>
                      </span>
                    ))}
                  </>
                ) : null}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <a href={`mailto:${staff.email}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              <Mail className="h-3.5 w-3.5" /> {staff.email}
            </a>
            {staff.phone ? (
              <a href={`tel:${staff.phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                <Phone className="h-3.5 w-3.5" /> {staff.phone}
              </a>
            ) : null}
          </div>
        </div>
        {staff.bio ? (
          <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <span className="mr-1 font-bold text-[#0B1F3A] dark:text-white">Responsibilities:</span>
            {staff.bio}
          </p>
        ) : null}
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Users} label="Assigned students" value={String(kpis.assignedStudents)} hint={`${kpis.overdueStudents} overdue`} tone="bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300" />
        <Kpi icon={BadgeIndianRupee} label="Collected" value={inrCents(kpis.collectedCents)} hint={`${collectionRate}% of ${inrCents(kpis.feeTotalCents)} · ${inrCents(kpis.pendingCents)} pending`} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" />
        <Kpi icon={Megaphone} label="Leads" value={`${kpis.openLeads} open`} hint={`${kpis.convertedLeads} converted of ${kpis.totalLeads} (${conversion}%)`} tone="bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300" />
        <Kpi icon={ClipboardCheck} label="Tasks" value={`${kpis.openTasks} open`} hint={`${kpis.overdueTasks} overdue · ${kpis.doneTasks} done`} tone="bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300" />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className={CARD}>
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-bold text-slate-900 dark:text-white">Follow-ups, last 14 days</p>
            <p className={`text-[11px] ${MUTED}`}>{kpis.followUpsWeek} this week · {kpis.followUpsMonth} this month</p>
          </div>
          <div className="mt-4 flex h-24 items-end gap-1">
            {data.activity.map((a) => (
              <div key={a.date} className="flex h-full flex-1 flex-col justify-end" title={`${a.date}: ${a.count}`}>
                <div className={`rounded-sm ${a.count ? "bg-[#2563EB]" : "bg-slate-100 dark:bg-slate-800"}`} style={{ height: a.count ? `${20 + (a.count / maxDay) * 80}%` : "8%" }} />
              </div>
            ))}
          </div>
          <div className={`mt-1 flex justify-between text-[10px] ${MUTED}`}>
            <span>{data.activity[0]?.date.slice(5)}</span>
            <span>Today</span>
          </div>
          <p className={`mt-3 flex items-center gap-1.5 text-[11px] ${MUTED}`}>
            <PhoneCall className="h-3.5 w-3.5" /> {kpis.followUpsTotal} follow-ups logged in total · {kpis.promisedToPay} promised to pay
          </p>
        </div>
        <Breakdown title="Students by admission status" data={data.studentStatus} tone={(k) => (k === "OVERDUE" ? "bg-rose-500" : k.includes("COMPLETED") ? "bg-emerald-500" : "bg-[#2563EB]")} />
        <Breakdown title="Leads by stage" data={data.leadStatus} tone={(k) => (k === "CONVERTED" ? "bg-emerald-500" : k === "LOST" ? "bg-slate-400" : "bg-violet-500")} />
      </div>

      {/* Tabs */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 overflow-x-auto" role="tablist">
            {TABS.map(([key, name, count]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  tab === key ? "bg-[#2563EB] text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {name} <span className={`ml-1 rounded-full px-1.5 text-[10px] ${tab === key ? "bg-white/20" : "bg-slate-100 dark:bg-slate-800"}`}>{count}</span>
              </button>
            ))}
          </div>
          {tab !== "activity" ? (
            <input
              aria-label="Filter"
              placeholder="Filter by name, phone, course"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:w-64"
            />
          ) : null}
        </div>

        {tab === "students" ? (
          students.length === 0 ? (
            <p className={`p-8 text-center text-xs ${MUTED}`}>No students assigned to {staff.name}.</p>
          ) : (
            <TableScroll>
              <table className="w-full min-w-[1080px] text-left text-xs">
                <thead>
                  <tr className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="sticky-l sticky-edge min-w-[220px] py-3 pl-4 pr-3">Student</th>
                    <th className="px-3 py-3">Course</th>
                    <th className="px-3 py-3">Admission</th>
                    <th className="px-3 py-3">Student status</th>
                    <th className="px-3 py-3 text-right">Fee</th>
                    <th className="px-3 py-3 text-right">Paid</th>
                    <th className="px-3 py-3 text-right">Pending</th>
                    <th className="px-3 py-3">Next due</th>
                    <th className="px-3 py-3">Next follow-up</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700 dark:text-slate-300 [&>tr>td]:border-b [&>tr>td]:border-slate-100 dark:[&>tr>td]:border-slate-800/80">
                  {students.map((s) => (
                    <tr key={s.enrollmentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="sticky-l sticky-edge min-w-[220px] py-3 pl-4 pr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{s.studentName}</p>
                        <p className={`text-[11px] ${MUTED}`}>{s.studentPhone ?? s.studentEmail}</p>
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-3" title={s.courseTitle}>{s.courseTitle}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{label(s.status)}</td>
                      <td className="px-3 py-3"><FollowUpStatusBadge value={s.followUpStatus} /></td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{inrCents(s.agreedFeeCents)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap text-emerald-700 dark:text-emerald-300">{inrCents(s.paidCents)}</td>
                      <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${s.pendingCents ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>{inrCents(s.pendingCents)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{day(s.nextDueDate)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{day(s.nextFollowUpAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          )
        ) : null}

        {tab === "leads" ? (
          leads.length === 0 ? (
            <p className={`p-8 text-center text-xs ${MUTED}`}>No leads with {staff.name}.</p>
          ) : (
            <TableScroll>
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead>
                  <tr className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="sticky-l sticky-edge min-w-[200px] py-3 pl-4 pr-3">Lead</th>
                    <th className="px-3 py-3">Interested in</th>
                    <th className="px-3 py-3">Stage</th>
                    <th className="px-3 py-3">Source</th>
                    <th className="px-3 py-3">Last contacted</th>
                    <th className="px-3 py-3">Callback</th>
                    <th className="px-3 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700 dark:text-slate-300 [&>tr>td]:border-b [&>tr>td]:border-slate-100 dark:[&>tr>td]:border-slate-800/80">
                  {leads.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="sticky-l sticky-edge min-w-[200px] py-3 pl-4 pr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{l.name}</p>
                        <p className={`text-[11px] ${MUTED}`}>{l.phone}</p>
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-3" title={l.interestedCourse}>{l.interestedCourse}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${LEAD_TONE[l.status] ?? LEAD_TONE.LOST}`}>{label(l.status)}</span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">{label(l.source)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{day(l.lastContactedAt)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{day(l.followUpAt)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{day(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          )
        ) : null}

        {tab === "tasks" ? (
          tasks.length === 0 ? (
            <p className={`p-8 text-center text-xs ${MUTED}`}>No tasks for {staff.name}.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((t) => {
                const overdue = t.status === "OPEN" && t.dueAt && new Date(t.dueAt) < new Date();
                return (
                  <li key={t.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                    <div className="flex min-w-0 items-start gap-2">
                      {t.status === "DONE" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <CalendarClock className={`mt-0.5 h-4 w-4 shrink-0 ${overdue ? "text-rose-500" : "text-slate-400"}`} />
                      )}
                      <div className="min-w-0">
                        <p className={`text-xs font-bold ${t.status === "DONE" ? "text-slate-400 line-through" : "text-slate-900 dark:text-white"}`}>{t.title}</p>
                        <p className={`text-[11px] ${MUTED}`}>
                          {t.candidateName ? `${t.candidateName} · ` : ""}
                          {t.dueAt ? `due ${day(t.dueAt)}` : "no due date"}
                          {t.completedAt ? ` · done ${day(t.completedAt)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${t.priority === "HIGH" ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : t.priority === "LOW" ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                        {label(t.priority)}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${overdue ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                        {overdue ? "Overdue" : label(t.status)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : null}

        {tab === "activity" ? (
          data.followUps.length === 0 ? (
            <p className={`p-8 text-center text-xs ${MUTED}`}>No follow-ups logged yet.</p>
          ) : (
            <ol className="space-y-3 p-4">
              {data.followUps.map((f) => (
                <li key={f.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {f.studentName} — {followUpStatusLabel(f.outcome)}
                      <span className={`font-normal ${MUTED}`}> · {day(f.createdAt)}{f.channel ? ` · ${label(f.channel)}` : ""}</span>
                    </p>
                    {f.notes ? <p className="text-slate-600 dark:text-slate-300">{f.notes}</p> : null}
                    {f.promisedDate || f.nextFollowUpAt ? (
                      <p className={MUTED}>
                        {f.promisedDate ? `Promised ${day(f.promisedDate)}` : ""}
                        {f.promisedDate && f.nextFollowUpAt ? " · " : ""}
                        {f.nextFollowUpAt ? `Next follow-up ${day(f.nextFollowUpAt)}` : ""}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )
        ) : null}
      </section>
    </div>
  );
}
