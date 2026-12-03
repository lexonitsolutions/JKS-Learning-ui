"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { fetchSessionUser, useMockSession } from "@/lib/auth/use-mock-auth";
import { ACCESS_COOKIE, pathAllowed, VIEW_COOKIE, type AccessDescription, type ViewableWorkspace } from "./paths";

interface State {
  /** The account the answer belongs to. */
  email: string;
  role: string;
  access: AccessDescription;
}

const NONE: AccessDescription = { hiddenPaths: [], allowedAdminPaths: [], granted: [] };
const REFRESH_MS = 30_000;

let state: State | null = null;
let fetchedAt = 0;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

const setCookie = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=${value ? 60 * 60 * 24 * 7 : 0}; SameSite=Lax`;
};

/** Asks the API what this account may see. Shared by every caller on the page. */
function refresh(email: string) {
  if (pending) return pending;
  pending = fetchSessionUser()
    .then((me) => {
      // When the API cannot be reached nothing is hidden here; it still refuses
      // hidden pages' requests itself.
      state = {
        email: me?.email.toLowerCase() ?? email,
        role: me?.role ?? "",
        access: me?.access ?? NONE,
      };
      fetchedAt = me ? Date.now() : 0;
      if (me) setCookie(ACCESS_COOKIE, encodeURIComponent(JSON.stringify(state.access.allowedAdminPaths)));
      listeners.forEach((fn) => fn());
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function useAccess() {
  const session = useMockSession();
  const email = session?.email.toLowerCase() ?? "";
  const snapshot = useSyncExternalStore(subscribe, () => state, () => null);
  const current = snapshot && (!email || snapshot.email === email) ? snapshot : null;
  const isAdmin = session?.role === "admin" || current?.role === "admin";

  useEffect(() => {
    // Re-checked now and then, so a page switched off disappears without a new sign-in.
    if (!current || Date.now() - fetchedAt > REFRESH_MS) void refresh(email);
  });

  const allows = useCallback(
    (pathname: string) => isAdmin || (!!current && pathAllowed(pathname, current.access)),
    [isAdmin, current],
  );

  return {
    ready: isAdmin || !!current,
    isAdmin,
    granted: isAdmin ? [] : (current?.access.granted ?? []),
    allows,
  };
}

/* ── The administrator's workspace view ── */

const viewListeners = new Set<() => void>();
const readView = (): ViewableWorkspace | null => {
  const match = document.cookie.match(new RegExp(`(?:^|; )${VIEW_COOKIE}=([a-z]+)`));
  const value = match?.[1];
  return value === "staff" || value === "head" || value === "instructor" || value === "student" ? value : null;
};

export function setWorkspaceView(view: ViewableWorkspace | null) {
  setCookie(VIEW_COOKIE, view ?? "");
  viewListeners.forEach((fn) => fn());
}

export function useWorkspaceView() {
  return useSyncExternalStore(
    (fn) => {
      viewListeners.add(fn);
      return () => void viewListeners.delete(fn);
    },
    readView,
    () => null,
  );
}
