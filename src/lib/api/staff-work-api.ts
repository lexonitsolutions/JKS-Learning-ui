import { apiFetch, ApiError } from "./base-url";

/* Staff work management. Every permission is enforced by the API. */

export interface DuplicateLead {
  id: string;
  name: string;
  status: string;
  assignedTo: string | null;
}

export class DuplicateLeadError extends ApiError {
  constructor(message: string, readonly duplicates: DuplicateLead[]) {
    super(message, 409);
  }
}

export async function staffRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await apiFetch(path, {
    method,
    cache: "no-store",
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message: string =
      (Array.isArray(data?.message) ? data.message.join(" ") : data?.message) || `Request failed (${res.status}).`;
    if (Array.isArray(data?.duplicates)) throw new DuplicateLeadError(message, data.duplicates);
    throw new ApiError(message, res.status);
  }
  // Some endpoints answer with an empty body when there is nothing to return.
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

const request = staffRequest;

export interface QueueItem {
  id: string;
  title: string;
  detail: string;
  phone?: string | null;
  href: string;
}

export interface WorkQueue {
  key: string;
  label: string;
  group: "LEADS" | "FEES" | "EVENTS" | "STUDENTS" | "CONTENT" | "APPROVALS";
  priority: "HIGH" | "MEDIUM" | "LOW";
  count: number;
  items: QueueItem[];
}

export interface MyDay {
  headline: {
    myLeads: number;
    unassignedLeads: number;
    todaysEnquiries: number;
    pendingCollectionsRupees: number;
    tasksDueToday: number;
    overdueTasks: number;
    pendingApprovals: number;
    completedToday: number;
  };
  queues: WorkQueue[];
}

export interface StaffTask {
  id: string;
  title: string;
  details: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "OPEN" | "DONE" | "CANCELLED";
  dueAt: string | null;
  assigneeName: string;
  candidateName: string | null;
  candidatePhone: string | null;
  completedAt: string | null;
  sourceKey?: string | null;
}

export type CandidateStatus =
  | "NEW_ADMISSION"
  | "ACTIVE"
  | "PARTIAL_PAYMENT"
  | "FEE_PENDING"
  | "OVERDUE"
  | "PAYMENT_COMPLETED"
  | "COURSE_COMPLETED"
  | "DROPPED"
  | "ON_HOLD";

export interface Candidate {
  enrollmentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string | null;
  courseTitle: string;
  status: CandidateStatus;
  manualStatus: "ON_HOLD" | "DROPPED" | null;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  agreedFeeCents: number;
  paidCents: number;
  pendingCents: number;
  nextDueDate: string | null;
  nextInstallmentItemId: string | null;
  nextFollowUpAt: string | null;
  payments: { amountCents: number; createdAt: string; paymentType: string | null }[];
  followUps: {
    id: string;
    outcome: string;
    notes: string | null;
    staffName: string;
    createdAt: string;
    nextFollowUpAt: string | null;
  }[];
}

export interface Bill {
  id: string;
  invoiceNumber: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  studentAddress: string | null;
  courseTitle: string;
  batchTiming: string | null;
  totalCents: number;
  status: "PAID" | "PENDING" | "REFUNDED" | "CANCELLED";
  createdAt: string;
}

export interface FeeRequest {
  id: string;
  type: "FEE_CHANGE" | "INVOICE_AMOUNT";
  invoiceNumber: string | null;
  studentName: string;
  courseTitle: string;
  currentAmountCents: number;
  proposedAmountCents: number;
  reason: string;
  status: "PENDING_ADMIN" | "PENDING_HEAD" | "APPROVED" | "REJECTED" | "CANCELLED";
  requestedByName: string;
  history: { action: string; byName: string; remarks: string; at: string }[] | null;
  createdAt: string;
  canDecide: boolean;
}

export interface StaffMetrics {
  staffId: string;
  name: string;
  canAssignLeads: boolean;
  leadsHandled: number;
  calls: number;
  whatsapp: number;
  feeFollowUps: number;
  conversions: number;
  collectedCents: number;
  tasksCompleted: number;
  tasksPending: number;
  followUpsMissed: number;
}

export interface Performance {
  days: number;
  teamEventRegistrationsConfirmed: number;
  staff: StaffMetrics[];
}

export interface MyLead {
  id: string;
  name: string;
  phone: string;
  interestedCourse: string;
  status: string;
  followUpAt: string | null;
  lastContactedAt: string | null;
}

const enc = encodeURIComponent;

export const getMyDay = () => request<MyDay>("/staff/my-day");
export const getMyLeads = () => request<MyLead[]>("/staff/my-leads");
export const createLead = (input: Record<string, unknown>) => request<{ id: string }>("/staff/leads", "POST", input);
export const logLeadContact = (id: string, input: { channel: string; note: string; followUpAt?: string }) =>
  request<unknown>(`/staff/leads/${enc(id)}/contact`, "POST", input);

export const listTasks = () => request<StaffTask[]>("/staff/tasks");
export const createTask = (input: Record<string, unknown>) => request<StaffTask>("/staff/tasks", "POST", input);
export const updateTask = (id: string, status: StaffTask["status"]) =>
  request<StaffTask>(`/staff/tasks/${enc(id)}`, "PATCH", { status });

export const listCandidates = (opts: { search?: string; scope?: string }) => {
  const q = new URLSearchParams();
  if (opts.search) q.set("search", opts.search);
  if (opts.scope) q.set("scope", opts.scope);
  const s = q.toString();
  return request<Candidate[]>(`/staff/candidates${s ? `?${s}` : ""}`);
};
export const updateCandidate = (
  enrollmentId: string,
  input: { candidateStatus?: "ON_HOLD" | "DROPPED" | null; assignedStaffId?: string | null },
) => request<unknown>(`/staff/candidates/${enc(enrollmentId)}`, "PATCH", input);

export const listBills = (search?: string) => request<Bill[]>(`/staff/invoices${search ? `?search=${enc(search)}` : ""}`);
export const createBill = (enrollmentId: string, amountCents?: number) =>
  request<Bill>("/staff/invoices", "POST", { enrollmentId, amountCents });
export const updateBill = (id: string, input: Record<string, string>) =>
  request<Bill>(`/staff/invoices/${enc(id)}`, "PATCH", input);

export const listFeeRequests = () => request<FeeRequest[]>("/approvals");
export const createFeeRequest = (input: {
  type: FeeRequest["type"];
  enrollmentId?: string;
  invoiceId?: string;
  proposedAmountCents: number;
  reason: string;
}) => request<FeeRequest>("/approvals", "POST", input);
export const decideFeeRequest = (id: string, decision: "APPROVE" | "REJECT", remarks: string) =>
  request<FeeRequest>(`/approvals/${enc(id)}/decision`, "POST", { decision, remarks });
export const cancelFeeRequest = (id: string) => request<unknown>(`/approvals/${enc(id)}/cancel`, "POST", {});

export const getPerformance = (days: number) => request<Performance>(`/staff/performance?days=${days}`);
export const setAssignPermission = (staffId: string, canAssignLeads: boolean) =>
  request<unknown>(`/staff/team/${enc(staffId)}/permissions`, "PATCH", { canAssignLeads });

export const markRegistration = (id: string, input: { attendance?: "ATTENDED" | "NO_SHOW" | null; confirmed?: boolean }) =>
  request<unknown>(`/admin/events/registrations/${enc(id)}`, "PATCH", input);
