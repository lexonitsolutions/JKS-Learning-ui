import { staffRequest } from "./staff-work-api";

export interface ManagerOption {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "STAFF";
  department: string | null;
}

export interface StaffProfileUpdate {
  name?: string;
  email?: string;
  phone?: string;
  department?: string;
  bio?: string;
  managerId?: string | null;
  canAssignLeads?: boolean;
}

export const listManagerOptions = (excludeId?: string) =>
  staffRequest<ManagerOption[]>(`/admin/staff/managers${excludeId ? `?exclude=${encodeURIComponent(excludeId)}` : ""}`);

export const updateStaffProfile = (id: string, input: StaffProfileUpdate) =>
  staffRequest<StaffProfileUpdate & { id: string }>(`/admin/staff/${encodeURIComponent(id)}`, "PATCH", input);

/** Sets a new password. The current one is never sent back or shown. */
export const setStaffPassword = (id: string, password: string) =>
  staffRequest<{ reset: boolean }>(`/admin/staff/${encodeURIComponent(id)}/password`, "PATCH", { password });

export const ROLE_LABEL: Record<ManagerOption["role"], string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Admin",
  STAFF: "Staff",
};
