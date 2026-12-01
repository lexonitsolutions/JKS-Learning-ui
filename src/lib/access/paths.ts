/* Page rules shared by the browser and proxy.ts, so no React or `document` here. */

export interface AccessDescription {
  hiddenPaths: string[];
  allowedAdminPaths: string[];
  granted: { key: string; label: string; path: string }[];
}

/** Remembers which workspace an administrator is currently looking at. */
export const VIEW_COOKIE = "jks_view";
/** Admin pages the signed-in user may open; read by proxy.ts for routing only. */
export const ACCESS_COOKIE = "jks_access";

export type ViewableWorkspace = "staff" | "head" | "instructor" | "student";

/** A workspace's front page is matched exactly, not as a prefix of its others. */
const ROOTS = ["/staff", "/head", "/instructor", "/dashboard"];

export const within = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

const covers = (pathname: string, base: string) =>
  ROOTS.includes(base) ? pathname === base : within(pathname, base);

/**
 * Whether a non-administrator may see this address. This only decides what to
 * show: the API enforces the same choices on every request.
 */
export function pathAllowed(pathname: string, access: Pick<AccessDescription, "hiddenPaths" | "allowedAdminPaths">) {
  if (within(pathname, "/admin")) {
    // Deciding who may publish blogs stays with administrators.
    if (within(pathname, "/admin/blog/permissions")) return false;
    return access.allowedAdminPaths.some((p) => within(pathname, p));
  }
  return !access.hiddenPaths.some((p) => covers(pathname, p));
}

export function readAccessCookie(raw: string | undefined | null): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(decodeURIComponent(raw));
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
