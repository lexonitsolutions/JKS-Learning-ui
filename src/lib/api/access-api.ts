import { staffRequest as request } from "./staff-work-api";

export type ManagedRole = "STAFF" | "HEAD" | "INSTRUCTOR" | "STUDENT";

export interface PageFeature {
  key: string;
  label: string;
  group: string;
  path: string;
  roles: string[];
  grantable: boolean;
  sensitive?: boolean;
}

export interface PageAccess {
  hidden: string[];
  granted: string[];
}

export interface AccessUser {
  id: string;
  name: string;
  email: string;
  role: ManagedRole;
  hidden: number;
  granted: number;
}

export const ROLE_NAMES: Record<ManagedRole, string> = { STAFF: "Staff", HEAD: "Head", INSTRUCTOR: "Tutor", STUDENT: "Student" };

export const listPageFeatures = () => request<PageFeature[]>("/access/features");
export const listAccessUsers = (role: string, search: string) => {
  const q = new URLSearchParams();
  if (role) q.set("role", role);
  if (search) q.set("search", search);
  return request<AccessUser[]>(`/access/users?${q}`);
};
export const getPageAccess = (id: string) =>
  request<PageAccess & { id: string; name: string; email: string; role: ManagedRole }>(`/access/users/${encodeURIComponent(id)}`);
export const savePageAccess = (id: string, access: PageAccess) =>
  request<unknown>(`/access/users/${encodeURIComponent(id)}`, "PUT", { hidden: access.hidden, granted: access.granted });
