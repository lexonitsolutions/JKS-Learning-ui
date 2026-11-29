import { staffRequest as request, type Bill, type StaffMetrics } from "./staff-work-api";

/* Reports, handover, candidate history, applications and syllabus lifecycle. */

const enc = encodeURIComponent;

export interface DailySnapshot {
  metrics: StaffMetrics | null;
  completed: string[];
  pending: string[];
  openLeads: number;
  overdueCallbacks: number;
}
export interface DailyReport {
  id: string;
  staffName: string;
  reportDate: string;
  summary: string;
  blockers: string | null;
  snapshot: DailySnapshot;
}
export interface DailyDraft extends DailySnapshot {
  reportDate: string;
  saved: DailyReport | null;
}

export const getDailyDraft = () => request<DailyDraft | null>("/staff/daily-report");
export const submitDailyReport = (summary: string, blockers: string) =>
  request<DailyReport>("/staff/daily-report", "POST", { summary, blockers: blockers || undefined });
export const listDailyReports = () => request<DailyReport[]>("/staff/daily-reports");

export interface TeamMember {
  id: string;
  name: string;
  openLeads: number;
  openTasks: number;
  candidates: number;
}
export interface Handover {
  id: string;
  fromStaffName: string;
  toStaffName: string;
  note: string | null;
  leadsMoved: number;
  tasksMoved: number;
  candidatesMoved: number;
  createdByName: string;
  createdAt: string;
}
export interface Escalation {
  type: "UNASSIGNED_LEAD" | "MISSED_CALLBACK" | "OVERDUE_TASK";
  id: string;
  title: string;
  owner: string | null;
  since: string;
}

export const getTeam = () => request<TeamMember[]>("/staff/team");
export const listHandovers = () => request<Handover[]>("/staff/handovers");
export const handOver = (input: { fromStaffId: string; toStaffId: string; note?: string }) =>
  request<Handover>("/staff/handover", "POST", input);
export const listEscalations = () => request<Escalation[]>("/staff/escalations");

export interface TimelineEntry {
  at: string;
  kind: string;
  title: string;
  detail: string | null;
  by: string | null;
}
export const getTimeline = (enrollmentId: string) =>
  request<{ studentName: string; entries: TimelineEntry[] }>(`/staff/timeline/${enc(enrollmentId)}`);
export const addCandidateNote = (enrollmentId: string, note: string) =>
  request<unknown>(`/staff/timeline/${enc(enrollmentId)}/notes`, "POST", { note });

export const APPLICATION_STATUSES = ["INTERESTED", "APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export interface JobApplication {
  id: string;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  candidatePhone: string;
  status: ApplicationStatus;
  notes: string | null;
  updatedAt: string;
}
export const listApplications = (search?: string) =>
  request<JobApplication[]>(`/staff/applications${search ? `?search=${enc(search)}` : ""}`);
export const addApplication = (input: Record<string, unknown>) => request<JobApplication>("/staff/applications", "POST", input);
export const updateApplication = (id: string, status: ApplicationStatus) =>
  request<JobApplication>(`/staff/applications/${enc(id)}`, "PATCH", { status });
export const listJobOptions = () =>
  request<{ items: { id: string; title: string; companyName: string }[] }>("/admin/jobs?status=PUBLISHED&pageSize=48");

export const listBillableCourses = () => request<{ id: string; title: string; priceCents: number }[]>("/staff/billable-courses");
export const createProspectBill = (input: Record<string, unknown>) => request<Bill>("/staff/prospect-invoices", "POST", input);

export interface SyllabusVersion {
  id: string;
  version: number;
  title: string;
  savedByName: string | null;
  createdAt: string;
}
export interface SyllabusBatch {
  id: string;
  name: string;
  courseTitle: string | null;
  linked: boolean;
  syllabusVersion: number | null;
}
export const listSyllabusVersions = (id: string) => request<SyllabusVersion[]>(`/syllabus/templates/${enc(id)}/versions`);
export const restoreSyllabusVersion = (id: string, version: number) =>
  request<unknown>(`/syllabus/templates/${enc(id)}/versions/${version}/restore`, "POST", {});
export const listSyllabusBatches = (id: string) => request<SyllabusBatch[]>(`/syllabus/templates/${enc(id)}/batches`);
export const linkSyllabusBatches = (id: string, batchIds: string[]) =>
  request<SyllabusBatch[]>(`/syllabus/templates/${enc(id)}/batches`, "PUT", { batchIds });
export const saveSyllabusDetails = (
  id: string,
  input: { prerequisites: string[]; durationWeeks?: number; status: "DRAFT" | "PUBLISHED" },
) => request<unknown>(`/syllabus/templates/${enc(id)}`, "PATCH", input);
