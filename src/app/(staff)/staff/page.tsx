"use client";

import Link from "next/link";
import { getMyDay, type WorkQueue } from "@/lib/api/staff-work-api";
import { useAccess } from "@/lib/access/use-access";
import { BTN, BTN_GHOST, CARD, MUTED, Page, Status, useLoad } from "@/components/staff/ui";
import { LeadStatusManagerButton } from "@/components/crm/lead-status";
import { WorkQueueCard } from "@/components/staff/work-queue-card";

const GROUPS: { key: WorkQueue["group"]; name: string }[] = [
  { key: "LEADS", name: "My leads" },
  { key: "FEES", name: "My follow-ups" },
  { key: "STUDENTS", name: "My candidates" },
  { key: "EVENTS", name: "Events" },
  { key: "APPROVALS", name: "My pending approvals" },
  { key: "CONTENT", name: "Content and jobs" },
];
const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;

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
                  {queues.map((q) => <WorkQueueCard key={q.key} q={q} onChanged={reload} />)}
                </div>
              </div>
            );
          })}
        </>
      ) : null}
    </Page>
  );
}
