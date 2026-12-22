import type { LeadStatus } from "@/lib/data/leads-api";
import { staffRequest } from "./staff-work-api";

/** A custom lead status. Each belongs to one pipeline stage. */
export interface LeadStatusOption {
  id: string;
  label: string;
  stage: LeadStatus;
  color: LeadStatusColor;
  createdByName: string;
  leadCount: number;
}

export const LEAD_STATUS_COLORS = ["slate", "blue", "violet", "amber", "emerald", "rose", "cyan"] as const;
export type LeadStatusColor = (typeof LEAD_STATUS_COLORS)[number];

/** The pipeline stages, in order. Reports and counts use these. */
export const LEAD_STAGES: { value: LeadStatus; label: string; color: LeadStatusColor }[] = [
  { value: "NEW", label: "New", color: "rose" },
  { value: "ASSIGNED", label: "Assigned", color: "amber" },
  { value: "FOLLOW_UP", label: "Follow up", color: "violet" },
  { value: "DEMO_SCHEDULED", label: "Demo scheduled", color: "blue" },
  { value: "CONVERTED", label: "Converted", color: "emerald" },
  { value: "LOST", label: "Lost", color: "slate" },
];

export const stageLabel = (s: LeadStatus) => LEAD_STAGES.find((x) => x.value === s)?.label ?? s;

export const CHIP: Record<LeadStatusColor, string> = {
  slate: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  blue: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300",
  violet: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300",
  amber: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  rose: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300",
  cyan: "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-300",
};

const BASE = "/admin/lead-statuses";
export const listLeadStatuses = () => staffRequest<LeadStatusOption[]>(BASE);
export const createLeadStatus = (input: { label: string; stage: LeadStatus; color?: LeadStatusColor }) =>
  staffRequest<LeadStatusOption>(BASE, "POST", input);
export const updateLeadStatusOption = (id: string, input: { label?: string; stage?: LeadStatus; color?: LeadStatusColor }) =>
  staffRequest<LeadStatusOption>(`${BASE}/${encodeURIComponent(id)}`, "PATCH", input);
export const deleteLeadStatus = (id: string, force = false) =>
  staffRequest<{ deleted: boolean; leadsCleared: number }>(`${BASE}/${encodeURIComponent(id)}${force ? "?force=true" : ""}`, "DELETE");
