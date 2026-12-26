"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PhoneCall,
  WalletCards,
  BookOpen,
  ClipboardCheck,
  BrainCircuit,
  Award,
  CreditCard,
  User,
  Users,
  GraduationCap,
  BarChart3,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Megaphone,
  FileText,
  Calendar,
  Menu,
  X,
  Activity,
  FolderTree,
  Code2,
  ShieldCheck,
  UserCog,
  BriefcaseBusiness,
  Newspaper,
  Clapperboard,
  Table2,
  Trophy,
  type LucideIcon,
  ListChecks,
} from "lucide-react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { useAccess, useWorkspaceView } from "@/lib/access/use-access";
import { useMockSession, logoutMockSession, performLogout } from "@/lib/auth/use-mock-auth";
import { useClerk, useUser } from "@clerk/nextjs";
import { JksLogo } from "@/components/common/jks-logo";
import { HoldToReorder } from "@/components/dashboard/hold-to-reorder";
import { applyOrder, useNavPrefs, type NavWorkspace } from "@/lib/nav/nav-prefs";
import { ThemeToggle } from "@/components/common/theme-toggle";


interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

const STUDENT_MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/my-courses", label: "My Courses", icon: BookOpen },
  { href: "/dashboard/ai-interview", label: "AI Mock Interview", icon: BrainCircuit },
  { href: "/dashboard/playground", label: "Code Playground", icon: Code2 },
  { href: "/dashboard/resume-builder", label: "Resume Maker", icon: FileText, badge: "New" },
  { href: "/dashboard/assessments", label: "Assessments", icon: ClipboardCheck },
  { href: "/dashboard/quizzes", label: "Quizzes", icon: ListChecks },
  { href: "/dashboard/jobs", label: "Jobs", icon: BriefcaseBusiness, badge: "New" },
  { href: "/dashboard/tracker", label: "Student Tracker", icon: Table2 },
  { href: "/dashboard/blog", label: "Blog", icon: Newspaper },
];


const STUDENT_SEC_NAV: NavItem[] = [
  { href: "/dashboard/payments", label: "Invoices & Billing", icon: CreditCard },
  { href: "/dashboard/profile", label: "Profile", icon: User },
];

const ADMIN_MAIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/tutors", label: "Tutors", icon: GraduationCap },
  { href: "/admin/heads", label: "Heads", icon: UserCog },
  { href: "/admin/batches", label: "Batches", icon: FolderTree },
  { href: "/admin/students", label: "Learners", icon: Users },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/syllabus", label: "Syllabus", icon: FileText },
  { href: "/admin/events", label: "Events", icon: Calendar, badge: "New" },
  { href: "/admin/assessments", label: "Assessments", icon: ClipboardCheck },
  { href: "/admin/quizzes", label: "Quizzes", icon: ListChecks },
  { href: "/admin/ai-studio", label: "AI Studio", icon: Sparkles, badge: "New" },
  { href: "/admin/ai-interviews", label: "AI Interviews", icon: BrainCircuit },
  { href: "/admin/ai-access", label: "AI Access", icon: ShieldCheck },
  { href: "/admin/jobs", label: "Jobs", icon: BriefcaseBusiness },
  { href: "/admin/jobs-access", label: "Jobs Access", icon: ShieldCheck },
  { href: "/admin/blog", label: "Blog", icon: Newspaper },
  { href: "/admin/success-stories", label: "Success Stories", icon: Trophy },
  { href: "/admin/videos", label: "Videos & Reviews", icon: Clapperboard },
  { href: "/admin/certificates", label: "Certificates", icon: Award },
  { href: "/admin/activity-logs", label: "Activity log", icon: Activity },
  { href: "/admin/leads", label: "Leads & CRM", icon: Megaphone },
  { href: "/admin/staff", label: "Staff", icon: PhoneCall },
  { href: "/admin/staff-performance", label: "Staff performance", icon: BarChart3 },
  { href: "/admin/staff-tasks", label: "Staff tasks", icon: ClipboardCheck },
  { href: "/admin/approvals", label: "Fee approvals", icon: ShieldCheck },
];


const ADMIN_SEC_NAV: NavItem[] = [
  { href: "/admin/payments", label: "Invoices & Billing", icon: CreditCard },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];


const HEAD_MAIN_NAV: NavItem[] = [
  { href: "/head", label: "Overview", icon: LayoutDashboard },
  { href: "/head/batches", label: "Batches", icon: FolderTree },
  { href: "/head/assessments", label: "Assessments", icon: ClipboardCheck },
  { href: "/head/ai-studio", label: "AI Studio", icon: Sparkles },
  { href: "/head/approvals", label: "Fee approvals", icon: ShieldCheck },
];

const HEAD_SEC_NAV: NavItem[] = [];

const STAFF_MAIN_NAV: NavItem[] = [
  { href: "/staff", label: "My day", icon: LayoutDashboard },
  { href: "/staff/leads", label: "My leads", icon: Megaphone },
  { href: "/staff/students", label: "Candidates", icon: Users },
  { href: "/staff/fees", label: "Fee follow-ups", icon: PhoneCall },
  { href: "/staff/tasks", label: "Tasks", icon: ClipboardCheck },
  { href: "/staff/bills", label: "Invoices & Bills", icon: WalletCards },
  { href: "/staff/approvals", label: "Approvals", icon: ShieldCheck },
  { href: "/staff/reports", label: "Reports", icon: BarChart3 },
];

const STAFF_SEC_NAV: NavItem[] = [
  { href: "/admin/events", label: "Events", icon: Calendar },
  { href: "/admin/jobs", label: "Jobs", icon: BriefcaseBusiness },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/syllabus", label: "Syllabus", icon: FileText },
  { href: "/admin/success-stories", label: "Success Stories", icon: Trophy },
  { href: "/admin/blog", label: "Blog", icon: Newspaper },
];

const INSTRUCTOR_MAIN_NAV: NavItem[] = [
  { href: "/instructor", label: "Dashboard", icon: LayoutDashboard },
  { href: "/instructor/batches", label: "Batches", icon: FolderTree },
  { href: "/instructor/students", label: "Students", icon: Users },
  { href: "/instructor/courses", label: "Courses", icon: BookOpen },
  { href: "/instructor/syllabus", label: "Syllabus", icon: FileText },
  { href: "/instructor/assessments", label: "Assessments", icon: ClipboardCheck },
  { href: "/instructor/ai-studio", label: "AI Studio", icon: Sparkles, badge: "New" },
  { href: "/instructor/analytics", label: "Analytics", icon: BarChart3 },
];


const INSTRUCTOR_SEC_NAV: NavItem[] = [
  { href: "/instructor/profile", label: "Profile & Hours", icon: User },
  { href: "/instructor/settings", label: "Settings", icon: Settings },
];

const SIDEBAR_STORAGE_KEY = "jks_sidebar_collapsed";

export function DashboardSidebar({ role = "student" }: { role?: "student" | "admin" | "instructor" | "head" | "staff" }) {
  const pathname = usePathname();
  const session = useMockSession();
  const { ready, isAdmin: adminAccount, granted, allows } = useAccess();
  const view = useWorkspaceView();
  // On an /admin page, someone who is not an admin keeps their own navigation,
  // and so does an admin who is looking at the staff workspace.
  const shared = role === "admin" && STAFF_SEC_NAV.some((i) => pathname.startsWith(i.href));
  const workspace =
    role !== "admin"
      ? role
      : session && session.role !== "admin"
        ? session.role
        : shared && view === "staff"
          ? "staff"
          : "admin";
  const isStaff = workspace === "staff";
  const isAdmin = workspace === "admin";
  const isInstructor = workspace === "instructor";
  const isHead = workspace === "head";
  // Instructors and heads sign in with an API account (no Clerk profile), so they
  // share how their name, email and initials are resolved.
  const isStaffAccount = isInstructor || isHead || isStaff;

  const baseMain = isAdmin
    ? ADMIN_MAIN_NAV
    : isStaff
    ? STAFF_MAIN_NAV
    : isHead
    ? HEAD_MAIN_NAV
    : isInstructor
    ? INSTRUCTOR_MAIN_NAV
    : STUDENT_MAIN_NAV;
  const baseSec = isAdmin
    ? ADMIN_SEC_NAV
    : isStaff
    ? STAFF_SEC_NAV
    : isHead
    ? HEAD_SEC_NAV
    : isInstructor
    ? INSTRUCTOR_SEC_NAV
    : STUDENT_SEC_NAV;
  // Nothing is listed until it is known what this person may see, so a page
  // that is switched off never flashes into view.
  const visible = (items: NavItem[]) => (adminAccount ? items : ready ? items.filter((i) => allows(i.href)) : []);
  const { prefs: navPrefs, save: saveNavPrefs } = useNavPrefs(workspace as NavWorkspace);
  const mainItems = applyOrder(visible(baseMain), navPrefs.order);
  const secItems = applyOrder(
    [
      ...visible(baseSec),
      ...granted
        .filter((g) => ![...baseMain, ...baseSec].some((i) => i.href === g.path))
        .map((g) => ({
          href: g.path,
          label: g.label,
          icon: [...ADMIN_MAIN_NAV, ...ADMIN_SEC_NAV].find((i) => i.href === g.path)?.icon ?? ShieldCheck,
        })),
    ],
    navPrefs.order,
  );
  const rootHref = isAdmin ? "/admin" : isStaff ? "/staff" : isHead ? "/head" : isInstructor ? "/instructor" : "/dashboard";

  // The person's own choice (pinned), the 5-second idle rail, and a temporary
  // hover/focus "peek". The page makes room for the peek, so nothing is covered.
  const [pinnedCollapsed, setPinnedCollapsed] = useState(false);
  const [autoRailed, setAutoRailed] = useState(false);
  const [peek, setPeek] = useState(false);
  const isRail = pinnedCollapsed || autoRailed;
  const isCollapsed = isRail && !peek;
  const idleTimer = useRef<number | undefined>(undefined);
  const hoverTimer = useRef<number | undefined>(undefined);
  const pointerInside = useRef(false);
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);

  const { signOut } = useClerk();
  const { user: clerkUser } = useUser();

  // Listen to global open/close mobile nav events
  useEffect(() => {
    const handleOpen = () => setMobileOpen(true);
    const handleClose = () => setMobileOpen(false);
    window.addEventListener("jks_open_mobile_nav", handleOpen);
    window.addEventListener("jks_close_mobile_nav", handleClose);
    return () => {
      window.removeEventListener("jks_open_mobile_nav", handleOpen);
      window.removeEventListener("jks_close_mobile_nav", handleClose);
    };
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved !== null) {
        setPinnedCollapsed(saved === "true");
      }
    } catch {
      // Ignore localStorage errors
    }

    const readAvatar = () => {
      try {
        const stored = localStorage.getItem("jks_student_avatar_v2");
        setCustomAvatar(stored);
      } catch {}
    };
    readAvatar();
    window.addEventListener("storage", readAvatar);
    window.addEventListener("jks_avatar_updated", readAvatar);
    return () => {
      window.removeEventListener("storage", readAvatar);
      window.removeEventListener("jks_avatar_updated", readAvatar);
    };
  }, []);

  const toggleSidebar = () => {
    const next = !isCollapsed;
    window.clearTimeout(hoverTimer.current);
    setPeek(false);
    setAutoRailed(false);
    setPinnedCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore localStorage errors
    }
  };

  // Collapse to the icon rail after 5 seconds without any use of the sidebar.
  const armIdle = useCallback(() => {
    window.clearTimeout(idleTimer.current);
    if (!navPrefs.autoCollapse || pinnedCollapsed) return;
    idleTimer.current = window.setTimeout(() => {
      if (!pointerInside.current) setAutoRailed(true);
    }, 5000);
  }, [navPrefs.autoCollapse, pinnedCollapsed]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- turning auto-collapse off brings the full sidebar back
    if (!navPrefs.autoCollapse) setAutoRailed(false);
    armIdle();
    return () => window.clearTimeout(idleTimer.current);
  }, [armIdle, navPrefs.autoCollapse]);

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  const onAsideEnter = () => {
    pointerInside.current = true;
    window.clearTimeout(idleTimer.current);
    window.clearTimeout(hoverTimer.current);
    if (isRail) hoverTimer.current = window.setTimeout(() => setPeek(true), 140);
  };
  const onAsideLeave = () => {
    pointerInside.current = false;
    window.clearTimeout(hoverTimer.current);
    if (peek) hoverTimer.current = window.setTimeout(() => setPeek(false), 220);
    armIdle();
  };
  const onAsideFocus = () => {
    window.clearTimeout(idleTimer.current);
    if (isRail) setPeek(true);
  };
  const onAsideBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (!pointerInside.current) {
      setPeek(false);
      armIdle();
    }
  };

  const handleLogout = async () => {
    await performLogout(signOut);
  };

  const clerkEmail = clerkUser?.primaryEmailAddress?.emailAddress || clerkUser?.emailAddresses?.[0]?.emailAddress;
  const clerkName = clerkUser?.fullName || [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") || clerkUser?.username;

  const userEmail = isAdmin
    ? (session?.email && session.email !== "admin@jkslearning.dev" ? session.email : "lexonitservices@gmail.com")
    : isStaffAccount
    ? (session?.email ?? "")
    : (clerkEmail || session?.email || "");

  const userName = isAdmin
    ? (session?.name && session.name !== "John Doe" && session.name !== "Ava Desai" ? session.name : "Lexon Administrator")
    : isStaffAccount
    ? (session?.name ?? (isStaff ? "Staff" : isHead ? "Head" : "Tutor"))
    : (clerkName || session?.name || "Student");

  const userAvatarUrl =
    customAvatar ||
    clerkUser?.imageUrl ||
    (userEmail
      ? `https://ui-avatars.com/api/?name=${encodeURIComponent(userName || userEmail)}&background=2563eb&color=fff&bold=true&size=128`
      : undefined);

  const userInitials = isAdmin
    ? "AD"
    : isStaffAccount
    ? (session?.initials ?? (isStaff ? "ST" : isHead ? "HD" : "TU"))
    : (session?.initials ?? (clerkName ? clerkName.slice(0, 2).toUpperCase() : "ST"));

  const userRole = isAdmin ? "Administrator" : isStaff ? "Staff" : isHead ? "Head" : isInstructor ? "Tutor" : "Student";


  // "/admin/staff" is active on /admin/staff and /admin/staff/..., never on
  // /admin/staff-tasks: only whole path segments count.
  const isOnPath = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Press and hold an item, then drag it up or down to reorder its group. The
  // order is saved per workspace, to this browser and the account.
  const [liveMain, setLiveMain] = useState<string[] | null>(null);
  const [liveSec, setLiveSec] = useState<string[] | null>(null);
  const liveRef = useRef<{ main: string[] | null; sec: string[] | null }>({ main: null, sec: null });
  const commitOrder = () => {
    const main = liveRef.current.main ?? mainItems.map((i) => i.href);
    const sec = liveRef.current.sec ?? secItems.map((i) => i.href);
    if (liveRef.current.main || liveRef.current.sec) saveNavPrefs({ order: [...main, ...sec], autoCollapse: navPrefs.autoCollapse });
    liveRef.current = { main: null, sec: null };
    setLiveMain(null);
    setLiveSec(null);
  };
  const renderSortable = (items: NavItem[], group: "main" | "sec", className: string) => {
    const live = group === "main" ? liveMain : liveSec;
    const values = live ?? items.map((i) => i.href);
    const byHref = new Map(items.map((i) => [i.href, i] as const));
    const ordered = values.map((h) => byHref.get(h)).filter((i): i is NavItem => !!i);
    return (
      <Reorder.Group
        as="div"
        axis="y"
        values={values}
        onReorder={(next: string[]) => {
          liveRef.current[group] = next;
          (group === "main" ? setLiveMain : setLiveSec)(next);
        }}
        className={className}
      >
        {ordered.map((item) => (
          <HoldToReorder key={item.href} value={item.href} onCommit={commitOrder} className={isCollapsed ? "flex justify-center" : ""}>
            {renderNavItem(item)}
          </HoldToReorder>
        ))}
      </Reorder.Group>
    );
  };

  const renderNavItem = (item: NavItem) => {
    {
      const isCoursesNav = ((isAdmin || isStaff) && item.href === "/admin/courses") || (isInstructor && item.href === "/instructor/courses");
      const isCoursesActive = isOnPath(item.href);
      const coursesBaseHref = isInstructor ? "/instructor/courses" : "/admin/courses";
      const active = item.href === pathname || (item.href !== rootHref && isOnPath(item.href));
      const isHovered = hoveredHref === item.href;

      if (isCoursesNav && !isCollapsed) {
        const isMainActive = isCoursesActive && pathname === coursesBaseHref;
        return (
          <div key={item.href} className="space-y-1">
            <div
              className="relative"
              onMouseEnter={() => setHoveredHref(item.href)}
              onMouseLeave={() => setHoveredHref(null)}
            >
              {/* Smooth hover indicator */}
              {isHovered && !isMainActive && (
                <motion.div
                  layoutId="sidebar-hover-pill"
                  className="absolute inset-0 rounded-xl bg-slate-100/90 dark:bg-slate-800/60 pointer-events-none"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                />
              )}

              {/* Active selection indicator */}
              {isMainActive && (
                <motion.div
                  layoutId="sidebar-active-pill"
                  className="absolute inset-0 rounded-xl bg-nav-item-active-bg shadow-sm shadow-blue-500/25 pointer-events-none"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}

              <Link draggable={false}
                href={item.href}
                className={`relative z-10 group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isMainActive
                    ? "text-nav-item-active-text font-semibold"
                    : "text-nav-item hover:text-nav-item-hover-text"
                }`}
              >
                <div className="flex items-center gap-3">
                  <item.icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isMainActive
                        ? "text-nav-item-active-text"
                        : "text-nav-item-icon group-hover:text-nav-item-hover-text"
                    }`}
                  />
                  <span className="nav-label-in truncate whitespace-nowrap">{item.label}</span>
                </div>
              </Link>
            </div>

            {/* Sub-menu under Courses */}
            <div className="pl-6 pr-1 py-0.5 space-y-1 border-l-2 border-border-subtle ml-4">
              <Link draggable={false}
                href={coursesBaseHref}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-all duration-200 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  pathname === coursesBaseHref
                    ? "bg-nav-sub-active-bg text-nav-sub-active-text font-bold shadow-xs"
                    : "text-nav-item hover:bg-nav-item-hover-bg hover:text-nav-item-hover-text"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                <span>All Courses</span>
              </Link>

              <Link draggable={false}
                href={`${coursesBaseHref}/new`}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-all duration-200 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  pathname === `${coursesBaseHref}/new`
                    ? "bg-nav-sub-active-bg text-nav-sub-active-text font-bold shadow-xs"
                    : "text-nav-item hover:bg-nav-item-hover-bg hover:text-nav-item-hover-text"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                  <span>Upload / New</span>
                </div>
                <span className="rounded bg-nav-item-active-bg px-1.5 py-0.5 text-[10px] font-bold text-nav-item-active-text leading-none">
                  +
                </span>
              </Link>
            </div>
          </div>
        );
      }

      const isSoon = item.badge === "Soon";

      if (isSoon) {
        return (
          <div key={item.href} className={`relative group flex items-center justify-center ${isCollapsed ? "w-10 h-10 mx-auto" : "w-full"}`}>
            <div
              className={`relative flex items-center select-none cursor-not-allowed opacity-55 transition-all duration-200 ${
                isCollapsed
                  ? "h-10 w-10 justify-center rounded-xl"
                  : "w-full gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px]"
              } text-text-muted hover:bg-nav-item-hover-bg/50`}
              title={`${item.label} (Feature Coming Soon — Disabled)`}
            >
              <item.icon
                className={`shrink-0 text-text-muted ${
                  isCollapsed ? "h-[19px] w-[19px]" : "h-4 w-4"
                }`}
              />
              {!isCollapsed && (
                <>
                  <span className="nav-label-in truncate whitespace-nowrap flex-1 font-medium text-text-muted">{item.label}</span>
                  <span className="rounded-md bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/30 px-1.5 py-0.5 text-[10px] font-bold leading-none">
                    Soon
                  </span>
                </>
              )}
            </div>

            {/* Premium Floating Tooltip in Minimized Mode */}
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 ml-3.5 -translate-y-1/2 z-50 hidden rounded-xl bg-slate-950/95 px-3 py-2 text-xs font-semibold text-white shadow-2xl backdrop-blur-md border border-slate-800 group-hover:flex items-center gap-2 whitespace-nowrap animate-in fade-in-50 zoom-in-95 duration-150">
                <span>{item.label}</span>
                <span className="rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold">
                  Coming Soon
                </span>
                <div className="absolute right-full top-1/2 -mr-1 -translate-y-1/2 border-[5px] border-transparent border-r-slate-950" />
              </div>
            )}
          </div>
        );
      }

      return (
        <div
          key={item.href}
          className={`relative group flex items-center justify-center ${isCollapsed ? "w-10 h-10 mx-auto" : "w-full"}`}
          onMouseEnter={() => setHoveredHref(item.href)}
          onMouseLeave={() => setHoveredHref(null)}
        >
          {/* Smooth hover indicator */}
          {isHovered && !active && (
            <motion.div
              layoutId="sidebar-hover-pill"
              className="absolute inset-0 rounded-xl bg-slate-100/90 dark:bg-slate-800/60 pointer-events-none"
              transition={{ type: "spring", stiffness: 450, damping: 35 }}
            />
          )}

          {/* Active selection indicator */}
          {active && (
            <motion.div
              layoutId="sidebar-active-pill"
              className={
                isCollapsed
                  ? "absolute inset-0 rounded-xl bg-gradient-to-tr from-[#2563EB] to-[#3B82F6] shadow-md shadow-blue-500/30 scale-105 pointer-events-none"
                  : "absolute inset-0 rounded-xl bg-nav-item-active-bg shadow-sm shadow-blue-500/25 pointer-events-none"
              }
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
            />
          )}

          <Link draggable={false}
            href={item.href}
            className={`relative z-10 flex items-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              isCollapsed
                ? "h-10 w-10 justify-center rounded-xl"
                : "w-full gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px]"
            } ${
              active
                ? isCollapsed
                  ? "text-white"
                  : "text-nav-item-active-text font-semibold"
                : "text-nav-item hover:text-nav-item-hover-text active:scale-95"
            }`}
          >
            <item.icon
              className={`shrink-0 transition-colors ${
                isCollapsed ? "h-[19px] w-[19px]" : "h-4 w-4"
              } ${
                active
                  ? isCollapsed ? "text-white" : "text-nav-item-active-text"
                  : "text-nav-item-icon group-hover:text-nav-item-hover-text"
              }`}
            />
            {!isCollapsed && (
              <>
                <span className="nav-label-in truncate whitespace-nowrap flex-1 font-medium">{item.label}</span>
                {item.badge && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-primary-blue/10 dark:bg-primary-blue/20 text-primary-ink"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </Link>

          {/* Premium Floating Tooltip in Minimized Mode */}
          {isCollapsed && (
            <div className="pointer-events-none absolute left-full top-1/2 ml-3.5 -translate-y-1/2 z-50 hidden rounded-xl bg-slate-950/95 px-3 py-2 text-xs font-semibold text-white shadow-2xl backdrop-blur-md border border-slate-800 group-hover:flex items-center gap-2 whitespace-nowrap animate-in fade-in-50 zoom-in-95 duration-150">
              <span>{item.label}</span>
              {item.badge && (
                <span className="rounded bg-blue-500/30 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">
                  {item.badge}
                </span>
              )}
              <div className="absolute right-full top-1/2 -mr-1 -translate-y-1/2 border-[5px] border-transparent border-r-slate-950" />
            </div>
          )}
        </div>
      );
    }
  };

  return (
    <>
      {/* Holds the sidebar's place in the page. Same width, speed and easing as the sidebar. */}
      <div
        className={`hidden md:block shrink-0 transition-[width] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none print:hidden ${
          isCollapsed ? "w-[80px]" : "w-[260px]"
        }`}
        aria-hidden="true"
      />

      {/* Desktop Fixed Sidebar (Permanently Docked to Viewport Left - Never Moves on Scroll) */}
      <aside
        onMouseEnter={onAsideEnter}
        onMouseLeave={onAsideLeave}
        onFocus={onAsideFocus}
        onBlur={onAsideBlur}
        data-peek={isRail && !isCollapsed ? "true" : undefined}
        className={`hidden shrink-0 flex-col md:flex fixed top-0 left-0 bottom-0 h-screen transition-[width,padding] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none print:hidden ${
          isRail && !isCollapsed ? "z-[60]" : "z-40"
        } ${isCollapsed ? "w-[80px] p-2 md:p-2.5" : "w-[260px] p-3 md:p-3.5"}`}
      >
      <div className={`relative flex h-full flex-col rounded-[22px] border border-[var(--nav-border)] bg-[var(--nav-surface)] backdrop-blur-2xl transition-shadow duration-300 overflow-hidden ${
        isRail && !isCollapsed
          ? "shadow-[0_24px_60px_-12px_rgba(11,31,58,0.28)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)]"
          : "shadow-[0_12px_36px_-6px_rgba(20,50,100,0.08),0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-[0_12px_36px_-6px_rgba(0,0,0,0.6)]"
      }`}>
        {/* Header: Logo & Toggle */}
        <div
          className={`flex h-[68px] shrink-0 items-center border-b border-border-subtle transition-all duration-300 ${
            isCollapsed ? "justify-center px-1" : "items-center px-4"
          }`}
        >
          {!isCollapsed ? (
            <div className="nav-label-in flex items-center justify-between w-full gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {/* Minimize/Collapse icon placed on the LEFT */}
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-surface-hover hover:text-slate-700 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  <PanelLeftClose className="h-4 w-4 stroke-[2]" />
                </button>

                {/* Logo without long overlapping subtitle - redirects to home page */}
                <JksLogo size="sm" href="/" />
              </div>

              {/* Compact Role Badge on the right */}
              <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 shrink-0">
                {isAdmin ? "Admin" : isStaff ? "Staff" : isHead ? "Head" : isInstructor ? "Tutor" : "Student"}
              </span>
            </div>
          ) : (
            <div className="relative group flex items-center justify-center">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#2563EB] to-[#60A5FA] text-white shadow-md shadow-blue-500/25 ring-1 ring-white/40 hover:scale-105 active:scale-95 transition-all cursor-pointer"
              >
                <span className="font-extrabold text-xs tracking-tight">JKS</span>
                <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white ring-2 ring-white dark:ring-slate-900">
                  <PanelLeftOpen className="h-2.5 w-2.5 stroke-[2.5]" />
                </span>
              </button>

              {/* Tooltip on Emblem */}
              <div className="pointer-events-none absolute left-full top-1/2 ml-3.5 -translate-y-1/2 z-50 hidden rounded-xl bg-slate-950/95 px-3 py-1.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md border border-slate-800 group-hover:flex items-center gap-1.5 whitespace-nowrap animate-in fade-in-50 zoom-in-95 duration-150">
                <Sparkles className="h-3 w-3 text-amber-400" />
                <span>Click to Expand Sidebar</span>
                <div className="absolute right-full top-1/2 -mr-1 -translate-y-1/2 border-[5px] border-transparent border-r-slate-950" />
              </div>
            </div>
          )}
        </div>

        {/* Navigation Items */}
        <nav
          className={`flex-1 overflow-y-auto overflow-x-hidden transition-all duration-300 ${
            isCollapsed
              ? "space-y-1.5 py-3 px-1.5 scrollbar-none flex flex-col items-center"
              : "space-y-1 py-3 px-3 scrollbar-subtle"
          }`}
        >
          {/* Main Section */}
          {renderSortable(mainItems, "main", isCollapsed ? "space-y-1.5 w-full flex flex-col items-center" : "space-y-1")}

          {/* Section Divider */}
          <div className={`my-2 flex items-center justify-center w-full ${isCollapsed ? "px-1" : "px-2"}`}>
            <div className={`h-px bg-slate-200/80 dark:bg-slate-800/80 transition-all ${isCollapsed ? "w-8" : "w-full"}`} />
          </div>

          {/* Secondary Section */}
          {renderSortable(secItems, "sec", isCollapsed ? "space-y-1.5 w-full flex flex-col items-center" : "space-y-1")}
        </nav>

        {/* Footer: User Profile & Quick Actions */}
        <div
          className={`shrink-0 border-t border-slate-100/70 dark:border-slate-800/80 transition-all duration-300 ${
            isCollapsed ? "flex flex-col items-center gap-2 p-2" : "p-2.5"
          }`}
        >
          {!isCollapsed ? (
            <div className="nav-label-in rounded-2xl border border-slate-100/90 dark:border-slate-800 bg-gradient-to-b from-slate-50/80 to-white/90 dark:from-slate-900/80 dark:to-slate-900/40 p-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                {userAvatarUrl ? (
                  <img
                    src={userAvatarUrl}
                    alt={userName}
                    className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : null}
                {!userAvatarUrl && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-slate-900 to-slate-700 dark:from-blue-600 dark:to-indigo-600 text-xs font-bold text-white shadow-xs ring-1 ring-white dark:ring-slate-800">
                    {userInitials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-bold text-slate-900 dark:text-white leading-tight">
                    {userName}
                  </div>
                  <div className="truncate text-[11px] text-text-muted">
                    {userEmail}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-all active:scale-95 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {/* Minimized User Avatar */}
              <div className="relative group">
                <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-slate-900 to-slate-700 dark:from-blue-600 dark:to-indigo-600 text-xs font-bold text-white shadow-sm ring-2 ring-white/90 dark:ring-slate-800 hover:ring-blue-400 cursor-pointer transition-all overflow-hidden">
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt={userName}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : null}
                  <span className={userAvatarUrl ? "sr-only" : ""}>{userInitials}</span>
                </div>

                {/* Profile Tooltip */}
                <div className="pointer-events-none absolute left-full bottom-0 ml-3.5 z-50 hidden rounded-xl bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-md border border-slate-800 group-hover:block whitespace-nowrap animate-in fade-in-50 zoom-in-95 duration-150">
                  <div className="text-xs font-bold text-white">{userName}</div>
                  <div className="text-[11px] text-slate-400">{userEmail}</div>
                  <div className="mt-1 inline-flex items-center rounded-md bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
                    {userRole}
                  </div>
                  <div className="absolute right-full bottom-3 -mr-1 border-[5px] border-transparent border-r-slate-950" />
                </div>
              </div>

              {/* Minimized Logout Button */}
              <div className="relative group">
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Log out"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 transition-all active:scale-90 cursor-pointer"
                >
                  <LogOut className="h-4 w-4 stroke-[2]" />
                </button>

                {/* Logout Tooltip */}
                <div className="pointer-events-none absolute left-full top-1/2 ml-3.5 -translate-y-1/2 z-50 hidden rounded-xl bg-slate-950/95 px-3 py-1.5 text-xs font-semibold text-rose-300 shadow-2xl backdrop-blur-md border border-slate-800 group-hover:flex items-center gap-1.5 whitespace-nowrap animate-in fade-in-50 zoom-in-95 duration-150">
                  <LogOut className="h-3 w-3 text-rose-400" />
                  <span>Log out</span>
                  <div className="absolute right-full top-1/2 -mr-1 -translate-y-1/2 border-[5px] border-transparent border-r-slate-950" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>

      {/* Mobile Floating Menu Launcher (Visible on screens < md) */}
      <div className="md:hidden fixed bottom-5 left-5 z-40 print:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-xl shadow-blue-600/35 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer ring-2 ring-white/80 dark:ring-slate-800"
        >
          <Menu className="h-6 w-6 stroke-[2.2]" />
        </button>
      </div>

      {/* Unified Responsive Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[100] md:hidden flex">
            {/* Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              aria-hidden
            />

            {/* Sliding Drawer Container */}
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 26, stiffness: 280 }}
              className="relative z-10 flex h-full w-[290px] max-w-[85vw] flex-col bg-white dark:bg-surface-secondary shadow-2xl border-r border-slate-200 dark:border-slate-800"
            >
              {/* Header inside drawer */}
              <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <JksLogo size="sm" href="/" />
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    {isAdmin ? "Admin" : isStaff ? "Staff" : isHead ? "Head" : isInstructor ? "Tutor" : "Student"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ThemeToggle />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-surface-hover hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Navigation items scrollable list */}
              <nav className="flex-1 overflow-y-auto space-y-1 p-3">
                <div className="space-y-1">
                  {mainItems.map((item) => {
                    const active =
                      item.href === pathname ||
                      (item.href !== rootHref && pathname.startsWith(item.href));
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                          active
                            ? "bg-[#EFF6FF] dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 font-bold shadow-xs"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-surface-hover hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`h-4 w-4 shrink-0 transition-colors ${active ? "text-[#2563EB]" : "text-slate-400"}`} />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className="rounded-md bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/30 px-1.5 py-0.5 text-[10px] font-bold leading-none">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>

                {secItems.length > 0 && (
                  <>
                    <div className="my-2.5 border-t border-slate-100 dark:border-slate-800" />
                    <div className="space-y-1">
                      {secItems.map((item) => {
                        const active = pathname.startsWith(item.href);
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            className={`group flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium transition-all ${
                              active
                                ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                                : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-surface-hover hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <Icon className="h-4 w-4 shrink-0" />
                              <span>{item.label}</span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </nav>

              {/* Bottom Profile & Logout Card */}
              <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white shadow-xs">
                    {userInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-white">{userName}</div>
                    <div className="truncate text-[11px] text-slate-400">{userEmail}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 shadow-xs transition-colors hover:text-rose-600 hover:border-rose-200 dark:hover:text-rose-400 dark:hover:border-rose-800 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log out</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
