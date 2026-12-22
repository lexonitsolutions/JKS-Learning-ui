import { apiFetch } from "@/lib/api/base-url";

export interface BackendLeadNote {
  id: string;
  leadId?: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export type LeadStatus = "NEW" | "ASSIGNED" | "FOLLOW_UP" | "DEMO_SCHEDULED" | "CONVERTED" | "LOST";

export interface LeadAssignmentEntry {
  id: string;
  action: "ASSIGNED" | "REASSIGNED" | "UNASSIGNED" | "SELF_ASSIGNED";
  fromStaffName: string | null;
  toStaffName: string | null;
  actorName: string | null;
  createdAt: string;
}

export type LeadSource =
  | "WALK_IN"
  | "META_ADS"
  | "GOOGLE_ADS"
  | "CHATBOT"
  | "REFERRAL"
  | "WEBSITE"
  | "EVENT"
  | "COURSE_REGISTRATION"
  | "ENQUIRY"
  | "WHATSAPP"
  | "PHONE_CALL"
  | "SOCIAL_MEDIA"
  | "MANUAL";

export interface BackendLead {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  interestedCourse: string;
  source: LeadSource;
  followUpAt?: string | null;
  lastContactedAt?: string | null;
  status: LeadStatus;
  /** Custom status (see lead-statuses-api), if one is set. */
  statusOptionId?: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH";
  counselorId?: string | null;
  counselor?: {
    id: string;
    name: string;
    email: string;
  } | null;
  notes?: BackendLeadNote[];
  createdAt: string;
  updatedAt: string;
}

export async function fetchAdminLeads(): Promise<BackendLead[]> {
  try {
    const res = await apiFetch("/admin/leads", {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch (err) {
    console.warn("Failed to fetch leads from backend:", err);
  }
  return [];
}

async function leadRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await apiFetch(`/admin/leads${path}`, {
    ...init,
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    throw new Error(message || `Request failed (${res.status}).`);
  }
  return (await res.json()) as T;
}

export const updateLeadStatus = (id: string, status: LeadStatus, note?: string) =>
  leadRequest<BackendLead>(`/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, note }) });

/** Sets a custom status (which carries its own stage), or a plain stage with statusOptionId null. */
export const setLeadStatus = (id: string, input: { status?: LeadStatus; statusOptionId: string | null; note?: string }) =>
  leadRequest<BackendLead>(`/${id}/status`, { method: "PATCH", body: JSON.stringify(input) });

export const addLeadNote = (id: string, note: string) =>
  leadRequest<BackendLeadNote>(`/${id}/notes`, { method: "POST", body: JSON.stringify({ note }) });

export const fetchLeadAssignees = () => leadRequest<{ id: string; name: string; email: string }[]>("/assignees");

/** Admin: assign or reassign; a null staffId unassigns. */
export const assignLeads = (leadIds: string[], staffId: string | null) =>
  leadRequest<{ updated: number; skipped: number }>("/assign", {
    method: "POST",
    body: JSON.stringify({ leadIds, staffId }),
  });

/** Staff: assign unassigned leads to themselves. */
export const claimLeads = (leadIds: string[]) =>
  leadRequest<{ updated: number; skipped: number }>("/claim", { method: "POST", body: JSON.stringify({ leadIds }) });

export const fetchLeadAssignments = (id: string) => leadRequest<LeadAssignmentEntry[]>(`/${id}/assignments`);
