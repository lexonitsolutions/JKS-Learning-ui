import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME, decodeSession } from "@/lib/auth/session";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { AmbientPageBackground } from "@/components/ui/ambient-page-background";
import { StudentPhoneGuard } from "@/components/common/student-phone-guard";
import { StudentAuthGuard } from "@/components/common/student-auth-guard";
import { AccessGate } from "@/components/access/access-gate";
import { TableCards } from "@/components/common/table-cards";
import { VIEW_COOKIE } from "@/lib/access/paths";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = decodeSession(sessionCookie);

  const sessionToken = cookieStore.get("__session")?.value;
  const clientUat = cookieStore.get("__client_uat")?.value;
  const hasClerkSession = !!sessionToken || (!!clientUat && clientUat !== "0");

  // 1. Unauthenticated users must log in before accessing the student dashboard
  if (!session && !hasClerkSession) {
    redirect("/login?from=/dashboard");
  }

  // 2. Blocked account redirection
  if (session?.status === "BLOCKED") {
    redirect("/login?blocked=1");
  }

  // 3. Role-based routing. Staff may open a course in the learning player
  // (the proxy allows it too) - "Continue to Course" must not bounce them into
  // their own workspace; everything else under /dashboard is student-only.
  const pathname = (await headers()).get("x-pathname") || "";
  const isLearningPlayer = pathname.startsWith("/dashboard/my-courses/");
  if (!isLearningPlayer) {
    const isAdmin = session?.role === "admin" || session?.email?.toLowerCase() === "lexonitservices@gmail.com";
    // An administrator may look at this workspace after choosing it in Settings.
    if (isAdmin && cookieStore.get(VIEW_COOKIE)?.value !== "student") {
      redirect("/admin");
    }
    if (session?.role === "instructor") {
      redirect("/instructor");
    }
    if (session?.role === "head") {
      redirect("/head");
    }
    if (session?.role === "staff") {
      redirect("/staff");
    }
  }

  return (
    <div className="relative flex min-h-screen text-slate-800 dark:text-slate-100 font-sans font-apple antialiased selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
      <AmbientPageBackground />
      <StudentAuthGuard />
      <DashboardSidebar role="student" />
      {session?.role === "admin" ? null : <StudentPhoneGuard />}
      <main className="relative flex flex-1 flex-col min-w-0">
        <AccessGate><TableCards />{children}</AccessGate>
      </main>
    </div>
  );
}

