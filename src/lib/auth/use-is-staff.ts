"use client";

import { useMockSession } from "./use-mock-auth";

/**
 * For hiding actions staff are not allowed to take (deletes). Display only: the
 * API refuses those requests whatever the browser shows.
 */
export function useIsStaff() {
  return useMockSession()?.role === "staff";
}
