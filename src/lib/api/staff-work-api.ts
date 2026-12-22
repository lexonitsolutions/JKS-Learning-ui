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
  /** Lead items only. */
  lead?: { status: import("@/lib/data/leads-api").LeadStatus; statusOptionId: string | null };
  /** Fee calls only. */
  fee?: { courseTitle: string; overdueRupees: number };
  /** Student items: a follow-up status can be logged. */
  enrollmentId?: string;
  followUpStatus?: string | null;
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
  | "ON_HOLD"
  /** Registered on the site, not enrolled in any course yet. */
  | "REGISTERED";

export interface Candidate {
  /** null for a registered student who has not enrolled yet. */
  enrollmentId: string | null;
  userId: string;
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
  /** Latest logged follow-up status and who logged it. */
  followUpStatus: string | null;
  followUpStatusAt: string | null;
  followUpStatusBy: string | null;
  enrolledAt: string;
  payments: {
    id?: string;
    amountCents: number;
    createdAt: string;
    paymentType: string | null;
    transactionRef?: string | null;
    notes?: string | null;
  }[];
  followUps: {
    id: string;
    outcome: string;
    notes: string | null;
    staffName: string;
    channel?: string | null;
    createdAt: string;
    nextFollowUpAt: string | null;
  }[];
}

/** Follow-up statuses a staff member can log against a student. */
export const STUDENT_FOLLOW_UP_STATUSES = [
  { value: "ATTENDING_CLASSES", label: "Attending classes", tone: "emerald" },
  { value: "IRREGULAR", label: "Irregular attendance", tone: "amber" },
  { value: "NEEDS_SUPPORT", label: "Needs support", tone: "amber" },
  { value: "PROMISED_TO_PAY", label: "Promised to pay", tone: "blue" },
  { value: "CALL_LATER", label: "Call later", tone: "blue" },
  { value: "UNREACHABLE", label: "Unreachable", tone: "rose" },
  { value: "NOT_INTERESTED", label: "Not interested", tone: "rose" },
  { value: "PLACEMENT_READY", label: "Placement ready", tone: "violet" },
  { value: "PLACED", label: "Placed", tone: "emerald" },
] as const;
export type StudentFollowUpStatus = (typeof STUDENT_FOLLOW_UP_STATUSES)[number]["value"];

export const logStudentStatus = (
  enrollmentId: string,
  input: { status: StudentFollowUpStatus; channel?: string; note?: string; nextFollowUpAt?: string },
) => request<{ id: string }>(`/staff/candidates/${enc(enrollmentId)}/status`, "POST", input);

export interface StaffProfile {
  staff: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    status: string | null;
    createdAt: string;
    canAssignLeads: boolean;
    managerId: string | null;
    department: string | null;
    bio: string | null;
    manager: { id: string; name: string; email: string; role: string } | null;
    reports: { id: string; name: string; role: string }[];
  };
  kpis: {
    assignedStudents: number;
    feeTotalCents: number;
    collectedCents: number;
    pendingCents: number;
    overdueStudents: number;
    totalLeads: number;
    openLeads: number;
    convertedLeads: number;
    followUpsTotal: number;
    followUpsMonth: number;
    followUpsWeek: number;
    promisedToPay: number;
    openTasks: number;
    overdueTasks: number;
    doneTasks: number;
    lastActiveAt: string | null;
  };
  leadStatus: Record<string, number>;
  studentStatus: Record<string, number>;
  activity: { date: string; count: number }[];
  students: Omit<Candidate, "payments" | "followUps">[];
  leads: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    interestedCourse: string;
    status: string;
    priority: string;
    source: string;
    followUpAt: string | null;
    lastContactedAt: string | null;
    createdAt: string;
  }[];
  tasks: StaffTask[];
  followUps: {
    id: string;
    studentName: string;
    outcome: string;
    channel: string | null;
    notes: string | null;
    promisedDate: string | null;
    nextFollowUpAt: string | null;
    createdAt: string;
  }[];
}

export const getStaffProfile = (staffId: string) => request<StaffProfile>(`/staff/team/${enc(staffId)}/profile`);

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
/** Searches one My day list on the server, or loads its next page. */
export const getMyDayQueue = (key: string, opts: { search?: string; skip?: number }) =>
  request<{ total: number; items: QueueItem[] }>(
    `/staff/my-day/${enc(key)}?${new URLSearchParams({ search: opts.search ?? "", skip: String(opts.skip ?? 0) })}`,
  );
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

// ── Fees collected by staff ──
export const PAYMENT_MODES = ["Cash", "UPI", "Bank Transfer", "Card / POS", "Cheque", "Other"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const recordStaffPayment = (
  enrollmentId: string,
  input: {
    amountCents: number;
    paymentMode: PaymentMode;
    paidAt?: string;
    transactionRef?: string;
    notes?: string;
    installmentItemId?: string;
  },
) =>
  request<{ invoice: { invoiceNumber: string }; enrollment: { paidAmountCents: number; outstandingBalanceCents: number } }>(
    `/staff/candidates/${enc(enrollmentId)}/payments`,
    "POST",
    input,
  );

// ── Existing students, for pickers ──
export interface CandidateMatch {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  courses: string[];
}
export const searchCandidates = (q: string) =>
  request<CandidateMatch[]>(`/staff/candidate-search?q=${encodeURIComponent(q)}`);

export interface FeeSummary {
  enrollmentId: string;
  student: { id: string; name: string; email: string; phone: string | null };
  courseTitle: string;
  assignedStaffId: string | null;
  agreedFeeCents: number;
  paidCents: number;
  pendingCents: number;
  installments: { id: string; dueDate: string; amountCents: number; paidAmountCents: number; status: string }[];
  payments: {
    id: string;
    amountCents: number;
    paidAt: string;
    type: string | null;
    method: string | null;
    invoiceNumber: string | null;
    transactionRef: string | null;
    notes: string | null;
    recordedBy: string;
  }[];
}
export const getFeeSummary = (enrollmentId: string) =>
  request<FeeSummary>(`/staff/candidates/${enc(enrollmentId)}/fees`);
