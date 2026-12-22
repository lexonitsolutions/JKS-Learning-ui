"use client";

import Link from "next/link";
import { useState } from "react";
import { getMyDay, type WorkQueue } from "@/lib/api/staff-work-api";
import { useAccess } from "@/lib/access/use-access";
import { BTN, BTN_GHOST, CARD, ContactButtons, MUTED, Page, Status, useLoad } from "@/components/staff/ui";
import { LeadStatusManagerButton, LeadStatusSelect } from "@/components/crm/lead-status";

const GROUPS: { key: WorkQueue["group"]; name: string }[] = [
  { key: "LEADS", name: "My leads" },
  { key: "FEES", name: "My follow-ups" },
  { key: "STUDENTS", name: "My candidates" },
  { key: "EVENTS", name: "Events" },
  { key: "APPROVALS", name: "My pending approvals" },
  { key: "CONTENT", name: "Content and jobs" },
];
const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
const TONE: Record<WorkQueue["priority"], string> = {
  HIGH: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  MEDIUM: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  LOW: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

function Queue({ q }: { q: WorkQueue }) {
  const [open, setOpen] = useState(false);
  // Status changes are shown at once; the next refresh re-sorts the queues.
  const [changed, setChanged] = useState<Record<string, NonNullable<WorkQueue["items"][number]["lead"]>>>({});
  return (
    <section className={CARD}>
      <button type="button" className="flex w-full items-center justify-between gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="text-sm font-black text-slate-900 dark:text-white">{q.label}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${TONE[q.priority]}`}>{q.count}</span>
      </button>
      {open ? (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {q.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <Link href={i.href} className="text-xs font-bold text-slate-900 hover:underline dark:text-white">{i.title}</Link>
                <p className={`text-[11px] ${MUTED}`}>{i.detail}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {i.lead ? (
                  <LeadStatusSelect
                    leadId={i.id}
                    status={(changed[i.id] ?? i.lead).status}
                    statusOptionId={(changed[i.id] ?? i.lead).statusOptionId}
                    onChanged={(next) => setChanged((c) => ({ ...c, [i.id]: next }))}
                  />
                ) : null}
                {i.phone ? <ContactButtons phone={i.phone} name={i.title} about={i.detail.split(" · ")[0]} /> : null}
              </div>
            </li>
          ))}
          {q.count > q.items.length ? <li className={`pt-2 text-[11px] ${MUTED}`}>Showing the first {q.items.length} of {q.count}.</li> : null}
        </ul>
      ) : null}
    </section>
  );
}

export default function StaffMyDayPage() {
  const { allows } = useAccess();
  const { data, error, loading, reload } = useLoad(getMyDay);
  const h = data?.headline;
  const active = (data?.queues ?? []).filter((q) => q.count > 0);
  const priorities = [...active].sort((a, b) => RANK[a.priority] - RANK[b.priority]).slice(0, 3);

  return (
    <Page
      title="My day"
      subtitle="What needs your attention today, most urgent first."
      actions={
        <>
          {[
            ["/staff/leads", "Add lead"],
            ["/staff/tasks", "New task"],
            ["/staff/bills", "Create bill"],
            ["/admin/events/new", "Create event"],
            ["/admin/jobs/new", "Post job"],
          ]
            .filter(([href]) => allows(href))
            .map(([href, name], i) => (
              <Link key={href} href={href} className={i === 0 ? BTN : BTN_GHOST}>{name}</Link>
            ))}
          <button type="button" className={BTN_GHOST} onClick={reload} disabled={loading}>Refresh</button>
        </>
      }
    >
      <Status loading={loading && !data} error={error} />
      {h ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { name: "Today's enquiries", value: h.todaysEnquiries, hint: `${h.unassignedLeads} unassigned · ${h.myLeads} mine`, href: "/staff/leads" },
              { name: "Pending collections", value: `₹${h.pendingCollectionsRupees.toLocaleString("en-IN")}`, hint: "Overdue instalments", href: "/staff/fees" },
              { name: "Tasks due today", value: h.tasksDueToday, hint: `${h.overdueTasks} overdue · ${h.completedToday} done today`, href: "/staff/tasks" },
              { name: "Pending approvals", value: h.pendingApprovals, hint: "Requests you raised", href: "/staff/approvals" },
            ].filter((k) => allows(k.href)).map((k) => (
              <Link key={k.name} href={k.href} className={`${CARD} block hover:border-[#2563EB]`}>
                <p className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>{k.name}</p>
                <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{k.value}</p>
                <p className={`mt-0.5 text-[11px] ${MUTED}`}>{k.hint}</p>
              </Link>
            ))}
          </div>

          {priorities.length ? (
            <p className="text-xs text-slate-700 dark:text-slate-300">
              <b>Start with:</b> {priorities.map((q) => `${q.label} (${q.count})`).join(", then ")}.
            </p>
          ) : (
            <p className={`text-xs ${MUTED}`}>Nothing is waiting. You are up to date.</p>
          )}

          {GROUPS.map((g) => {
            const queues = active.filter((q) => q.group === g.key).sort((a, b) => RANK[a.priority] - RANK[b.priority]);
            if (!queues.length) return null;
            return (
              <div key={g.key}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className={`text-xs font-black uppercase tracking-wide ${MUTED}`}>{g.name}</h2>
                  {g.key === "LEADS" ? <LeadStatusManagerButton /> : null}
                </div>
                <div className="grid items-start gap-3 lg:grid-cols-2">
                  {queues.map((q) => <Queue key={q.key} q={q} />)}
                </div>
              </div>
            );
          })}
        </>
      ) : null}
    </Page>
  );
}
