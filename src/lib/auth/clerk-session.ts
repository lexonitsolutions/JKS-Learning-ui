import { SESSION_COOKIE_NAME, decodeSession, type MockSession } from "./session";
import { roleFromApi } from "./use-mock-auth";

const SUPER_ADMIN_EMAIL = "lexonitservices@gmail.com";

/** The session this browser already holds, if any. */
export function readSessionCookie(): MockSession | null {
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  return decodeSession(match?.slice(SESSION_COOKIE_NAME.length + 1));
}

/**
 * The workspace role for someone signed in with Google.
 *
 * Only the API knows the role. Google says nothing about it, so until the API
 * answers, the role already held for this same email is kept. Assuming
 * "student" there moved staff, heads and tutors into the student workspace on
 * every page load.
 */
export function clerkRole(
  email: string,
  previous: MockSession | null,
  apiRole?: string,
): MockSession["role"] {
  if (email === SUPER_ADMIN_EMAIL) return "admin";
  if (apiRole) return roleFromApi(apiRole);
  // Never carry over a role left behind by a different account.
  return previous && previous.email.toLowerCase() === email ? previous.role : "student";
}
