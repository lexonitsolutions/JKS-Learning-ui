"use client";

import { useCallback, useState } from "react";
import { getPerformance, setAssignPermission, type StaffMetrics } from "@/lib/api/staff-work-api";
import { CARD, INPUT, MUTED, Page, Status, errorText, inrCents, useLoad } from "./ui";
import { DailyReportSection } from "./daily-report";
import { TeamOversight } from "./team-oversight";

const METRICS: { name: string; value: (m: StaffMetrics) => string | number }[] = [
  { name: "Leads handled", value: (m) => m.leadsHandled },
  { name: "Calls logged", value: (m) => m.calls },
  { name: "WhatsApp follow-ups", value: (m) => m.whatsapp },
  { name: "Fee follow-ups", value: (m) => m.feeFollowUps },
  { name: "Leads converted", value: (m) => m.conversions },
  { name: "Collected after follow-up", value: (m) => inrCents(m.collectedCents) },
  { name: "Tasks completed", value: (m) => m.tasksCompleted },
  { name: "Tasks pending", value: (m) => m.tasksPending },
  { name: "Follow-ups missed", value: (m) => m.followUpsMissed },
];

export function PerformanceView({ admin = false }: { admin?: boolean }) {
  const [days, setDays] = useState(1);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const load = useCallback(() => getPerformance(days), [days]);
  const { data, error, loading, reload } = useLoad(load);

  const toggle = async (m: StaffMetrics) => {
    setPermissionError(null);
    try {
      await setAssignPermission(m.staffId, !m.canAssignLeads);
      reload();
    } catch (e) {
      setPermissionError(errorText(e));
    }
  };

  return (
    <div className="w-full">
    <Page
      title={admin ? "Staff performance" : "My report"}
      subtitle="Calculated from logged contacts, tasks and payments."
      actions={
        <select className={INPUT} aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      }
    >
      <Status loading={loading && !data} error={error || permissionError} empty={!!data && data.staff.length === 0 && "No staff accounts yet."} />
      {data?.staff.map((m) => (
        <section key={m.staffId} className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-slate-900 dark:text-white">{m.name}</h2>
            {admin ? (
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={m.canAssignLeads} onChange={() => toggle(m)} />
                May assign leads to other staff
              </label>
            ) : null}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {METRICS.map((x) => (
              <div key={x.name}>
                <dt className={`text-[10px] font-bold uppercase ${MUTED}`}>{x.name}</dt>
                <dd className="text-lg font-black text-slate-900 dark:text-white">{x.value(m)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Page>
    {admin ? <TeamOversight /> : null}
    <div className="pt-4"><DailyReportSection /></div>
    </div>
  );
}
