import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, decodeSession } from "@/lib/auth/session";
import { ACCESS_COOKIE, VIEW_COOKIE, readAccessCookie, within } from "@/lib/access/paths";

const PROTECTED_STUDENT_PREFIX = "/dashboard";
const PROTECTED_INSTRUCTOR_PREFIX = "/instructor";
const PROTECTED_ADMIN_PREFIX = "/admin";
const PROTECTED_HEAD_PREFIX = "/head";
const PROTECTED_STAFF_PREFIX = "/staff";

// Admin pages that staff share. The API still checks every request.
const STAFF_ADMIN_PATHS = ["/admin/events", "/admin/blog", "/admin/jobs", "/admin/success-stories", "/admin/syllabus", "/admin/courses"];
const STAFF_BLOCKED_PATHS = ["/admin/blog/permissions"];
const isStaffAdminPath = (pathname: string) =>
  STAFF_ADMIN_PATHS.some((p) => within(pathname, p)) && !STAFF_BLOCKED_PATHS.some((p) => within(pathname, p));

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  try {
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = decodeSession(sessionCookie);

    if (session?.status === "BLOCKED") {
      const url = new URL("/login?blocked=1", request.url);
      const res = NextResponse.redirect(url);
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }

    // Also check for Clerk session cookies if present
    const sessionToken = request.cookies.get("__session")?.value;
    const clientUat = request.cookies.get("__client_uat")?.value;
    const hasClerkSession = !!sessionToken || (!!clientUat && clientUat !== "0");

    const isAuthenticated = !!session || hasClerkSession;

    const isStudentRoute = pathname.startsWith(PROTECTED_STUDENT_PREFIX);
    const isInstructorRoute = pathname.startsWith(PROTECTED_INSTRUCTOR_PREFIX);
    const isAdminRoute = pathname.startsWith(PROTECTED_ADMIN_PREFIX);
    const isHeadRoute = pathname.startsWith(PROTECTED_HEAD_PREFIX);
    const isStaffRoute = pathname.startsWith(PROTECTED_STAFF_PREFIX);
    const isAuthPage = pathname === "/login" || pathname === "/register" || pathname === "/sign-up";

    const isProtected = isStudentRoute || isInstructorRoute || isAdminRoute || isHeadRoute || isStaffRoute;

    // 1. Unauthenticated users trying to access protected routes -> redirect to /login
    if (isProtected && !isAuthenticated) {
      const url = new URL("/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }

    // 2. Role-based routing (only if we have an explicit session object with a role)
    if (session) {
      const isSuperAdminEmail = session.email?.toLowerCase() === "lexonitservices@gmail.com";
      const isAdmin = session.role === "admin" || isSuperAdminEmail;

      const home =
        session.role === "instructor" ? "/instructor" : session.role === "head" ? "/head" : session.role === "staff" ? "/staff" : "/dashboard";

      // Pages an administrator has given this person. Routing only: the API decides.
      const given = readAccessCookie(request.cookies.get(ACCESS_COOKIE)?.value);
      const mayOpen = given.some((p) => within(pathname, p)) && !STAFF_BLOCKED_PATHS.some((p) => within(pathname, p));
      if (isAdminRoute && !isAdmin && !mayOpen && !(session.role === "staff" && isStaffAdminPath(pathname))) {
        return NextResponse.redirect(new URL(home, request.url));
      }

      if (
        isInstructorRoute &&
        session.role !== "instructor" &&
        !isAdmin
      ) {
        return NextResponse.redirect(new URL(home, request.url));
      }

      // The head workspace is for heads (admins may look in). This is only a
      // routing convenience: every head API is authorised on the server.
      if (isHeadRoute && session.role !== "head" && !isAdmin) {
        return NextResponse.redirect(new URL(home, request.url));
      }

      // Fee-collection staff workspace (admins may look in); the staff APIs are authorised server-side.
      if (isStaffRoute && session.role !== "staff" && !isAdmin) {
        return NextResponse.redirect(new URL(home, request.url));
      }

      // Allow admins and instructors to preview course learning UI
      const isLearningPlayer = pathname.startsWith("/dashboard/my-courses");

      const viewingAsStudent = request.cookies.get(VIEW_COOKIE)?.value === "student";
      if (isStudentRoute && !isLearningPlayer && isAdmin && !viewingAsStudent) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }

      if (isStudentRoute && !isLearningPlayer && session.role === "instructor") {
        return NextResponse.redirect(new URL("/instructor", request.url));
      }

      if (isStudentRoute && !isLearningPlayer && session.role === "head") {
        return NextResponse.redirect(new URL("/head", request.url));
      }

      if (isStudentRoute && !isLearningPlayer && session.role === "staff") {
        return NextResponse.redirect(new URL("/staff", request.url));
      }
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", pathname);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  } catch (err) {
    // Fail open safely so SSR pages never return 500
    console.error("[Proxy Middleware Error]", err);
    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)).*)",
  ],
};
