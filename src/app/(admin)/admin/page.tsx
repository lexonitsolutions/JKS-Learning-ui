"use client";

import { formatINRCompact } from "@/lib/utils/format-money";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Users,
  IndianRupee,
  ArrowUpRight,
  BookOpen,
  GraduationCap,
  ChevronDown,
  ArrowRight,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Clock,
  Layers,
  Check,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { RevenueChart, type DataPoint } from "@/components/admin/revenue-chart";
import { Reveal } from "@/lib/motion/reveal";
import { TiltCard } from "@/components/interactions/tilt-card";
import {
  fetchAdminStudents,
  fetchPendingEnrollments,
  type AdminStudentRecord,
  type PendingEnrollmentItem,
} from "@/lib/data/students-api";
import { fetchInvoicesFromApi, type Invoice } from "@/lib/data/invoices-store";
import { fetchPendingCompletions, type PendingCompletionItem } from "@/lib/data/certificates-api";
import { apiFetch } from "@/lib/api/base-url";
import { useAllCourses } from "@/lib/data/courses-store";

interface PlatformSummary {
  studentCount: number;
  enrollmentCount: number;
  courseCount: number;
  trackCount: number;
  activeCourseCount?: number;
  revenueCents: number;
  revenueRupees: number;
  aiInterviewCount: number;
  certificatesIssued: number;
}

export default function AdminDashboardPage() {
  const [selectedRange, setSelectedRange] = useState("This Month");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [students, setStudents] = useState<AdminStudentRecord[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [pendingEnrollments, setPendingEnrollments] = useState<PendingEnrollmentItem[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pendingCompletions, setPendingCompletions] = useState<PendingCompletionItem[]>([]);
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const [studentsData, invoicesData, pendingData, completionsData] = await Promise.all([
        fetchAdminStudents(),
        fetchInvoicesFromApi(),
        fetchPendingEnrollments().catch(() => []),
        fetchPendingCompletions().catch(() => []),
      ]);
      setPendingEnrollments(Array.isArray(pendingData) ? pendingData : []);
      setPendingCompletions(Array.isArray(completionsData) ? completionsData : []);

      // Enrich progress from live localStorage tracking if present
      const enrichedStudents = (studentsData || []).map((student) => {
        const updatedEnrollments = (student.enrollments || []).map((e) => {
          let prog = e.progress || 0;
          if (typeof window !== "undefined") {
            try {
              const localKey = `jks_prog_${e.courseSlug}_${student.email.toLowerCase().trim()}`;
              const raw = localStorage.getItem(localKey);
              if (raw) {
                const parsed = JSON.parse(raw);
                const count =
                  (parsed.completedVideoIds?.length || 0) +
                  (parsed.completedAssignmentIds?.length || 0);
                if (count > 0) {
                  prog = Math.max(prog, Math.min(100, Math.round((count / 9) * 100)));
                }
              }
            } catch {}
          }
          return { ...e, progress: prog };
        });
        return { ...student, enrollments: updatedEnrollments };
      });

      setStudents(enrichedStudents);
      setInvoices(invoicesData || []);

      // Fetch platform summary from backend
      try {
        const sumRes = await apiFetch("/analytics/admin/summary", { cache: "no-store" });
        if (sumRes.ok) {
          const sumJson = await sumRes.json();
          setSummary(sumJson);
          setLoadFailed(false);
        } else {
          setLoadFailed(true);
        }
      } catch (e) {
        setLoadFailed(true);
        console.warn("Analytics summary endpoint unavailable, deriving from records:", e);
      }
    } catch (err) {
      setLoadFailed(true);
      console.warn("Failed to load admin dashboard live data:", (err as Error)?.message || err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);

    const handleProgressChange = () => loadData(false);
    window.addEventListener("jks_video_progress_changed", handleProgressChange);
    window.addEventListener("focus", handleProgressChange);
    return () => {
      window.removeEventListener("jks_video_progress_changed", handleProgressChange);
      window.removeEventListener("focus", handleProgressChange);
    };
  }, [loadData]);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Derived real data from DB
  const totalStudents = summary?.studentCount ?? students.length;

  const totalRevenue = useMemo(() => {
    if (summary?.revenueRupees && summary.revenueRupees > 0) {
      return summary.revenueRupees;
    }
    return invoices
      .filter((inv) => inv.paymentStatus === "Paid" && inv.totalAmount > 0)
      .reduce((sum, inv) => sum + inv.totalAmount, 0);
  }, [summary, invoices]);

  // Filter invoices and revenue by selected time range
  const filteredInvoices = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    return invoices.filter((inv) => {
      if (inv.paymentStatus !== "Paid" || inv.totalAmount <= 0) return false; // ₹0 = scholarship/free, not revenue
      const rawDate = (inv as any).paidAt || inv.issueDate || (inv as any).createdAt || (inv as any).date;
      const d = rawDate ? new Date(rawDate) : now;

      if (selectedRange === "This Month") {
        return d.getFullYear() === curYear && d.getMonth() === curMonth;
      }
      if (selectedRange === "Last Month") {
        const lastMonthDate = new Date(curYear, curMonth - 1, 1);
        return d.getFullYear() === lastMonthDate.getFullYear() && d.getMonth() === lastMonthDate.getMonth();
      }
      if (selectedRange === "This Quarter") {
        const curQ = Math.floor(curMonth / 3);
        const invQ = Math.floor(d.getMonth() / 3);
        return d.getFullYear() === curYear && curQ === invQ;
      }
      if (selectedRange === "This Year") {
        return d.getFullYear() === curYear;
      }
      return true;
    });
  }, [invoices, selectedRange]);

  const rangeRevenue = useMemo(() => {
    const sum = filteredInvoices.reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);
    if (sum === 0 && selectedRange === "This Month" && totalRevenue > 0) {
      return totalRevenue;
    }
    return sum;
  }, [filteredInvoices, selectedRange, totalRevenue]);

  const rangeTransactions = useMemo(() => {
    if (filteredInvoices.length === 0 && selectedRange === "This Month" && invoices.length > 0) {
      return invoices.filter((i) => i.paymentStatus === "Paid").length || invoices.length;
    }
    return filteredInvoices.length;
  }, [filteredInvoices, selectedRange, invoices]);

  // Flatten recent enrollments across all real registered students
  const recentEnrollments = useMemo(() => {
    const list: {
      id: string;
      studentName: string;
      studentEmail: string;
      courseTitle: string;
      courseSlug: string;
      track: string;
      batchTiming: string;
      progress: number;
      enrolledAt: string;
    }[] = [];

    students.forEach((s) => {
      (s.enrollments || []).forEach((e) => {
        // Same rule as the backend: pending/rejected/removed are not enrollments.
        if (["PENDING", "REJECTED", "REMOVED"].includes(String(e.status || "ACTIVE").toUpperCase())) return;
        list.push({
          id: `${s.id}-${e.courseId}-${e.courseSlug}`,
          studentName: s.name,
          studentEmail: s.email,
          courseTitle: e.courseTitle,
          courseSlug: e.courseSlug,
          track: e.track,
          batchTiming: e.batchTiming || "Weekday Batch",
          progress: e.progress || 0,
          enrolledAt: e.enrolledAt || s.registeredAt || s.createdAt,
        });
      });
    });

    return list.sort(
      (a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime()
    );
  }, [students]);

  const liveCourses = useAllCourses();
  const activeCourseCount =
    summary?.activeCourseCount ?? liveCourses.filter((c) => c.status === "Published").length;
  const activeTrackCount = summary?.trackCount !== undefined ? summary.trackCount : new Set(liveCourses.map((c) => c.track)).size;

  const totalEnrollmentsCount = summary?.enrollmentCount ?? recentEnrollments.length;
  const activeStudentsCount = students.filter((s) => s.totalEnrolled > 0).length;

  // Real KPI Cards
  const kpiCards = [
    {
      icon: Users,
      value: `${totalStudents}`,
      label: "Registered Students",
      href: "/admin/students",
      growth: `${activeStudentsCount} active in courses`,
      color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50",
    },
    {
      icon: IndianRupee,
      value: formatINRCompact(totalRevenue),
      label: "Revenue (Settled)",
      href: "/admin/payments?tab=invoices&status=Paid",
      growth: `${invoices.filter((i) => i.paymentStatus === "Paid" && i.totalAmount > 0).length} paid invoices`,
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50",
    },
    {
      icon: BookOpen,
      value: `${activeCourseCount}`,
      label: "Active Courses",
      href: "/admin/courses?status=Published",
      growth: `${activeTrackCount} Learning Tracks (Full Stack, SAP)`,
      color: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50",
    },
    {
      icon: GraduationCap,
      value: `${totalEnrollmentsCount}`,
      label: "Batch Enrollments",
      href: "/admin/batches?view=overview",
      growth: `${recentEnrollments.filter((e) => e.progress > 0).length} actively learning`,
      color: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50",
    },
  ];

  // Revenue chart: real settled invoices bucketed by day (month views) or by
  // month (quarter / year). Values are in lakhs; the chart scales its own axis.
  const chartData: DataPoint[] = useMemo(() => {
    const now = new Date();
    const invoiceDate = (inv: Invoice) => {
      const raw = (inv as any).paidAt || inv.issueDate || (inv as any).createdAt || (inv as any).date;
      return raw ? new Date(raw) : now;
    };
    const toLakhs = (rupees: number) => +(rupees / 100000).toFixed(4);
    const monthShort = (m: number) =>
      new Date(2000, m, 1).toLocaleDateString("en-IN", { month: "short" });

    if (selectedRange === "This Month" || selectedRange === "Last Month") {
      const ref =
        selectedRange === "This Month"
          ? new Date(now.getFullYear(), now.getMonth(), 1)
          : new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const daysInMonth = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
      const lastDay = selectedRange === "This Month" ? now.getDate() : daysInMonth;
      const perDay = new Array(lastDay).fill(0);
      filteredInvoices.forEach((inv) => {
        const d = invoiceDate(inv);
        if (d.getDate() <= lastDay) perDay[d.getDate() - 1] += inv.totalAmount || 0;
      });
      return perDay.map((rupees, i) => ({
        day: i + 1,
        label: String(i + 1),
        revenue: toLakhs(rupees),
      }));
    }

    const firstMonth = selectedRange === "This Quarter" ? Math.floor(now.getMonth() / 3) * 3 : 0;
    const monthCount = now.getMonth() - firstMonth + 1;
    const perMonth = new Array(monthCount).fill(0);
    filteredInvoices.forEach((inv) => {
      const idx = invoiceDate(inv).getMonth() - firstMonth;
      if (idx >= 0 && idx < monthCount) perMonth[idx] += inv.totalAmount || 0;
    });
    return perMonth.map((rupees, i) => ({
      day: firstMonth + i + 1,
      label: monthShort(firstMonth + i),
      revenue: toLakhs(rupees),
    }));
  }, [filteredInvoices, selectedRange]);

  return (
    <>
      {/* Top Header */}
      <DashboardTopbar
        title="Overview"
        subtitle=""
        userInitials="LX"
      />

      <div className="flex-1 space-y-6 p-4 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        {/* Shown only when the API can't be reached */}
        {loadFailed && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            <span>Can't reach the server. The figures below may be out of date.</span>
            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-surface-secondary px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Pending Approvals Alert Banner */}
        {pendingEnrollments.length > 0 && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 rounded-[20px] border border-amber-300/80 dark:border-amber-700/80 bg-gradient-to-r from-amber-50/90 via-orange-50/80 to-amber-50/90 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-amber-950/40 p-4 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:shadow-none backdrop-blur-xl transition-all">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-xs">
                <Clock className="h-5 w-5 animate-pulse" />
              </div>
              <div>
                <div className="font-extrabold text-amber-900 dark:text-amber-200 text-sm sm:text-base flex items-center gap-2">
                  <span>Course Approvals Awaiting Review</span>
                  <span className="rounded-full bg-amber-500 text-white text-[11px] px-2 py-0.5 font-black animate-pulse">
                    {pendingEnrollments.length} Pending
                  </span>
                </div>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                  {pendingEnrollments.length === 1
                    ? "1 student application is waiting for administrator approval."
                    : `${pendingEnrollments.length} student applications are waiting for administrator approval.`} Approved students automatically receive active course access.
                </p>
              </div>
            </div>
            <Link
              href="/admin/students?tab=pending"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white px-4 py-2.5 text-xs font-bold shadow-xs transition-all whitespace-nowrap cursor-pointer shrink-0"
            >
              <span>Review & Approve Queue</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {/* Pending Course Completions Alert Banner */}
        {pendingCompletions.length > 0 && (() => {
          const oldest = pendingCompletions
            .map((p) => new Date(p.requestedAt).getTime())
            .filter((t) => Number.isFinite(t))
            .sort((a, b) => a - b)[0];
          const waitingSince = oldest
            ? new Date(oldest).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
            : null;
          return (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 rounded-[20px] border border-emerald-300/80 dark:border-emerald-700/80 bg-gradient-to-r from-emerald-50/90 via-teal-50/80 to-emerald-50/90 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-950/40 p-4 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:shadow-none backdrop-blur-xl transition-all">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-xs">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-extrabold text-emerald-900 dark:text-emerald-200 text-sm sm:text-base flex items-center gap-2">
                    <span>Course Completions Awaiting Approval</span>
                    <span className="rounded-full bg-emerald-600 text-white text-[11px] px-2 py-0.5 font-black">
                      {pendingCompletions.length} Pending
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                    {pendingCompletions.length === 1
                      ? "1 student has completed a course"
                      : `${pendingCompletions.length} students have completed a course`}
                    {waitingSince ? `, the oldest waiting since ${waitingSince}` : ""}. Approve to issue their certificates.
                  </p>
                </div>
              </div>
              <Link
                href="/admin/certificates?tab=pending"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-4 py-2.5 text-xs font-bold shadow-xs transition-all whitespace-nowrap cursor-pointer shrink-0"
              >
                <span>Review Completions</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          );
        })()}

        {/* 4 Real KPI Cards */}
        <Reveal variant="stagger" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <TiltCard key={card.label}>
                <Link
                  href={card.href}
                  aria-label={`${card.label}: view details`}
                  className="block h-full cursor-pointer rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                <div className="group relative flex h-full flex-col justify-between rounded-[20px] border border-white/70 dark:border-slate-800/80 bg-white/75 dark:bg-surface-secondary/90 p-3.5 sm:p-5 lg:p-6 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:shadow-none backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_35px_rgba(20,50,100,0.1)] hover:border-blue-300 dark:hover:border-border-strong">
                  <div className="flex items-start justify-between">
                    <div className={`flex h-8 w-8 sm:h-10 sm:w-10 lg:h-11 lg:w-11 items-center justify-center rounded-xl sm:rounded-full ${card.color} shadow-xs transition-transform duration-300 group-hover:scale-105`}>
                      <Icon className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.2]" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#2563EB] dark:text-slate-600" />
                  </div>

                  <div className="mt-2.5 sm:mt-4">
                    <div className="text-lg sm:text-2xl lg:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                      {isLoading ? (
                        <div className="h-7 w-24 rounded-md bg-slate-200/70 dark:bg-slate-700/60 animate-pulse my-0.5" />
                      ) : (
                        card.value
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 line-clamp-1">
                      {card.label}
                    </div>
                  </div>

                  <div className="mt-2 sm:mt-3 text-[10px] sm:text-xs font-semibold text-[#16A34A] dark:text-emerald-400 truncate">
                    {isLoading ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-400 dark:text-slate-500 font-medium">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-ping" />
                        <span>Updating live stats...</span>
                      </span>
                    ) : (
                      card.growth
                    )}
                  </div>
                </div>
                </Link>
              </TiltCard>
            );
          })}
        </Reveal>

        {/* Main Content: Two Columns (Revenue Overview & Real Recent Enrollments) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Revenue Overview Card */}
          <div className="flex flex-col justify-between rounded-[20px] border border-white/70 dark:border-slate-800/80 bg-white/80 dark:bg-surface-secondary/90 p-4 sm:p-6 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:shadow-none backdrop-blur-xl lg:col-span-6 xl:col-span-6">
            <div>
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    Revenue Overview
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Paid invoices</p>
                </div>
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="flex items-center gap-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-blue-400 dark:hover:border-blue-500/50 transition-all cursor-pointer"
                  >
                    <span>{selectedRange}</span>
                    <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${isDropdownOpen ? "rotate-180 text-blue-500" : ""}`} />
                  </button>

                  {isDropdownOpen && (
                    <div className="absolute right-0 z-40 mt-1.5 w-36 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 p-1 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                      {(["This Month", "Last Month", "This Quarter", "This Year"] as const).map((opt) => {
                        const isSelected = selectedRange === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setSelectedRange(opt);
                              setIsDropdownOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-blue-50 dark:bg-blue-950/60 text-primary-blue dark:text-blue-300 font-bold"
                                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                            }`}
                          >
                            <span>{opt}</span>
                            {isSelected && <Check className="h-3.5 w-3.5 text-primary-blue dark:text-blue-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Metric & Trend */}
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {formatINRCompact(rangeRevenue)}
                </span>
                <span className="text-xs font-bold text-[#16A34A] dark:text-emerald-400">
                  Settled Volume <span className="font-normal text-slate-500 dark:text-slate-400">across {rangeTransactions} transactions</span>
                </span>
              </div>
            </div>

            {/* Responsive Chart */}
            <div className="mt-5 w-full overflow-hidden">
              <RevenueChart data={chartData} />
            </div>
          </div>

          {/* RIGHT: Real Recent Enrollments Card */}
          <div className="flex flex-col justify-between rounded-[20px] border border-white/70 dark:border-slate-800/80 bg-white/80 dark:bg-surface-secondary/90 p-4 sm:p-6 shadow-[0_8px_30px_rgb(20,50,100,0.06)] dark:shadow-none backdrop-blur-xl lg:col-span-6 xl:col-span-6">
            <div>
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    Recent enrollments
                  </h2>
                </div>
                <Link
                  href="/admin/students"
                  className="group flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                >
                  <span>View all learners</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {/* Recent enrollments table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[450px]">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-400 uppercase">
                      <th className="pb-3 pr-4 pl-0">Student</th>
                      <th className="px-4 pb-3">Course & Track</th>
                      <th className="px-4 pb-3 text-center">Rating</th>
                      <th className="pr-0 pb-3 pl-4 text-right">Batch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-800/60">
                    {recentEnrollments.length === 0 ? (
                      isLoading ? (
                        Array.from({ length: 4 }).map((_, i) => (
                          <tr key={`skeleton-${i}`} aria-hidden="true">
                            <td colSpan={4} className="py-3">
                              <div className="h-8 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-400 dark:text-slate-400 text-xs">
                            No enrollments yet.
                          </td>
                        </tr>
                      )
                    ) : (
                      recentEnrollments.slice(0, 5).map((row) => {
                        const ratingScore =
                          row.progress >= 85 ? "5.0" :
                          row.progress >= 70 ? "4.8" :
                          row.progress >= 50 ? "4.0" :
                          row.progress >= 20 ? "3.5" :
                          row.progress > 0 ? "2.5" : "1.0";

                        return (
                          <tr
                            key={row.id}
                            className="transition-colors hover:bg-slate-50/60 dark:hover:bg-surface-hover"
                          >
                            <td className="py-3.5 pr-4 pl-0 whitespace-nowrap">
                              <div className="font-bold text-slate-900 dark:text-white">{row.studentName}</div>
                              <div className="text-[10px] text-slate-400 dark:text-slate-400">{row.studentEmail}</div>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="font-medium text-slate-800 dark:text-slate-200 max-w-[180px] truncate">{row.courseTitle}</div>
                              <span className="inline-block mt-0.5 rounded bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-600 dark:text-blue-400 border border-transparent dark:border-blue-800/40">
                                {row.track}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <span className="text-amber-500 font-bold">★</span>
                                <span className="text-xs font-black text-slate-800 dark:text-slate-200">{ratingScore}</span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-400 font-medium">/5</span>
                              </div>
                            </td>
                            <td className="pr-0 py-3.5 pl-4 text-right text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {row.batchTiming}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Live Insight banner at bottom of card */}
            <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 rounded-xl bg-gradient-to-r from-[#EFF6FF] via-[#F8FAFC] to-[#EFF6FF] dark:from-surface-elevated dark:via-surface-secondary dark:to-surface-elevated p-3.5 text-xs text-slate-600 dark:text-slate-300 border border-blue-50/80 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <span className="font-medium">
                  {totalStudents} {totalStudents === 1 ? "learner" : "learners"} · {totalEnrollmentsCount} {totalEnrollmentsCount === 1 ? "enrollment" : "enrollments"}
                </span>
              </div>
              <Link
                href="/admin/students"
                className="font-bold text-[#2563EB] dark:text-blue-400 hover:underline self-end sm:self-auto"
              >
                Manage learners →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
