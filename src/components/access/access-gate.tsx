"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Eye, Loader2 } from "lucide-react";
import { setWorkspaceView, useAccess, useWorkspaceView } from "@/lib/access/use-access";
import { within } from "@/lib/access/paths";

const NAMES = { staff: "Staff", head: "Head", instructor: "Tutor", student: "Student" } as const;
const HOMES = { staff: "/staff", head: "/head", instructor: "/instructor", student: "/dashboard" } as const;
const STAFF_SHARED = ["/admin/events", "/admin/jobs", "/admin/courses", "/admin/syllabus", "/admin/success-stories", "/admin/blog"];

/** Tells an administrator they are looking at someone else's kind of workspace. */
function AdminViewBanner() {
  const pathname = usePathname();
  const router = useRouter();
  const view = useWorkspaceView();
  const inWorkspace = (Object.keys(HOMES) as (keyof typeof HOMES)[]).find((w) => within(pathname, HOMES[w]));
  // A few admin pages belong to the staff workspace too.
  const sharedStaffPage = view === "staff" && STAFF_SHARED.some((p) => within(pathname, p));
  const shown = inWorkspace ?? (sharedStaffPage ? view : null);
  if (!shown) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
      <span className="flex items-center gap-2">
        <Eye className="h-4 w-4" aria-hidden="true" /> You are viewing the {NAMES[shown]} workspace as administrator.
      </span>
      <button
        type="button"
        onClick={() => {
          setWorkspaceView(null);
          router.push("/admin");
        }}
        className="cursor-pointer rounded-lg bg-amber-900 px-3 py-1 text-white hover:bg-amber-800 dark:bg-amber-200 dark:text-amber-950"
      >
        Back to admin
      </button>
    </div>
  );
}

/**
 * Wraps a workspace's pages. A page this person does not have looks exactly like
 * a page that does not exist.
 */
export function AccessGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { ready, isAdmin, allows } = useAccess();

  if (!ready) return <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin text-slate-400" aria-label="Loading" />;
  if (!allows(pathname)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <p className="text-3xl font-black text-slate-900 dark:text-white">404</p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">This page could not be found.</p>
        <Link href="/auth-redirect" className="mt-5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
          Go to my workspace
        </Link>
      </div>
    );
  }
  return (
    <>
      {isAdmin ? <AdminViewBanner /> : null}
      {children}
    </>
  );
}
