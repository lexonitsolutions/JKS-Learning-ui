"use client";

import { useEffect } from "react";
import { SESSION_EXPIRED_EVENT, isSessionExpired } from "@/lib/api/base-url";
import { readSessionCookie } from "@/lib/auth/clerk-session";
import { logoutMockSession } from "@/lib/auth/use-mock-auth";

const WORKSPACE = /^\/(dashboard|admin|staff|head|instructor)(\/|$)/;

/**
 * Sends the person to sign in once their sign-in can no longer be renewed.
 * Without this the page kept looking signed in while every request failed.
 */
export function SessionExpiry() {
  useEffect(() => {
    let done = false;
    const end = () => {
      if (done) return;
      const inWorkspace = WORKSPACE.test(window.location.pathname);
      if (!inWorkspace && !readSessionCookie()) return;
      done = true;
      logoutMockSession();
      if (inWorkspace) {
        const from = window.location.pathname + window.location.search;
        window.location.replace(`/login?expired=1&from=${encodeURIComponent(from)}`);
      }
    };
    if (isSessionExpired()) end();
    window.addEventListener(SESSION_EXPIRED_EVENT, end);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, end);
  }, []);
  return null;
}
