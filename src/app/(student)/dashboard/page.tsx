"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  PlayCircle,
  Flame,
  ArrowRight,
  Sparkles,
  Zap,
  CheckCircle2,
  Tag,
  ChevronLeft,
  ChevronRight,
  Gift,
  Clock,
  ExternalLink,
  BookOpen,
  Copy,
  Check,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { TiltCard } from "@/components/interactions/tilt-card";
import { Reveal } from "@/lib/motion/reveal";
import { useMediaQuery } from "@/lib/motion/use-media-query";
import {
  useAllCourses,
  courseAccess,
  type CourseAccess,
  useStudentCourseAccess,
  useStudentOwnedCourses,
  enrollStudentCourse,
} from "@/lib/data/courses-store";
import { ENROLLMENT_STATUS, isClosedAccess } from "@/components/common/enrollment-status";
import { useStudentBookmarks } from "@/lib/data/bookmarks-store";
import { CourseCheckoutModal } from "@/components/dashboard/course-checkout-modal";
import { mapFullCourseToCatalog, type CatalogCourse } from "@/app/(student)/dashboard/courses/page";
import {
  fetchStudentEnrollments,
  getExactStudentCourseProgress,
  type EnrolledCourseItem,
} from "@/lib/data/enrollments-api";
import { CourseThumbnail } from "@/components/common/course-thumbnail";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { useWorkspaceView } from "@/lib/access/use-access";
import { useUser } from "@clerk/nextjs";

import { useHeroBanners } from "@/lib/data/hero-banners-store";
import { TrackerProgressCard } from "@/components/tracker/tracker-progress-card";
import { LatestCoursesRail } from "@/components/dashboard/latest-courses-rail";
import { StudentOverview, StudentRecentActivity, useStudentAssessments } from "@/components/dashboard/student-overview";

const ME_SCOPE = { kind: "me" } as const;

export default function StudentDashboardPage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  // Phones and tablets swipe between offers; desktop keeps the arrows.
  const isTouchLayout = useMediaQuery("(max-width: 1023px)");
  const [enrolledToast, setEnrolledToast] = useState<string | null>(null);
  const [checkoutCourse, setCheckoutCourse] = useState<CatalogCourse | null>(null);

  const session = useMockSession();
  const isStudentOnHold = session?.status === "ON_HOLD";
  const { user: clerkUser, isLoaded: isClerkLoaded } = useUser();

  const email = (
    clerkUser?.primaryEmailAddress?.emailAddress ||
    clerkUser?.emailAddresses?.[0]?.emailAddress ||
    session?.email ||
    ""
  ).toLowerCase().trim();
  const isAdmin = email === "lexonitservices@gmail.com" || session?.role === "admin";

  const allCourses = useAllCourses();
  const ownedCourses = useStudentOwnedCourses(email);
  const accessBySlug = useStudentCourseAccess(email);
  const [liveEnrollments, setLiveEnrollments] = useState<EnrolledCourseItem[]>([]);
  const [enrollmentsLoaded, setEnrollmentsLoaded] = useState(false);
  const assessments = useStudentAssessments(email);
  const displayName =
    clerkUser?.fullName || clerkUser?.firstName || session?.name || email.split("@")[0] || "there";
  const { isBookmarked, toggleBookmark } = useStudentBookmarks(email);

  useEffect(() => {
    let isMounted = true;
    async function loadLiveEnrollments() {
      if (!email) return;
      try {
        const data = await fetchStudentEnrollments(email);
        const active = data.filter((c: any) => c.status !== "REMOVED");
        const enriched = active.map((c) => {
          const exact = getExactStudentCourseProgress(c.slug, email);
          const prog = Math.max(c.progress || 0, exact.overallPercent || 0);
          return {
            ...c,
            progress: prog,
            isCompleted: prog >= 100,
          };
        });
        if (isMounted) setLiveEnrollments(enriched);
      } catch (err) {
        console.error("Failed to load dashboard enrollments:", err);
      } finally {
        if (isMounted) setEnrollmentsLoaded(true);
      }
    }
    loadLiveEnrollments();
    const handleProgress = () => loadLiveEnrollments();
    window.addEventListener("jks_video_progress_changed", handleProgress);
    window.addEventListener("focus", handleProgress);
    return () => {
      isMounted = false;
      window.removeEventListener("jks_video_progress_changed", handleProgress);
      window.removeEventListener("focus", handleProgress);
    };
  }, [email]);

  const enrolledList = useMemo(() => {
    const list: Array<{
      slug: string;
      title: string;
      track: string;
      thumbnail?: string;
      progress: number;
      access: CourseAccess;
    }> = [];
    const seen = new Set<string>();

    for (const item of liveEnrollments) {
      if (!seen.has(item.slug)) {
        seen.add(item.slug);
        list.push({
          slug: item.slug,
          title: item.title,
          track: item.track,
          thumbnail: item.thumbnail,
          progress: item.progress || 0,
          access: courseAccess(item.status),
        });
      }
    }

    for (const owned of ownedCourses) {
      if (!seen.has(owned.slug)) {
        seen.add(owned.slug);
        const exact = getExactStudentCourseProgress(owned.slug, email);
        list.push({
          slug: owned.slug,
          title: owned.title,
          track: owned.track,
          thumbnail: owned.thumbnail,
          progress: exact.overallPercent || 0,
          access: accessBySlug[owned.slug] ?? "checking",
        });
      }
    }

    return list;
  }, [liveEnrollments, ownedCourses, email, accessBySlug]);

  const allEnrolledSlugs = useMemo(() => enrolledList.map((c) => c.slug), [enrolledList]);
  const catalogCourses = useMemo(() => allCourses.map(mapFullCourseToCatalog), [allCourses]);

  // Latest non-enrolled courses for discovery
  const latestNonEnrolledCourses = useMemo(() => {
    const nonEnrolled = catalogCourses.filter(
      (c) => !c.isBundle && !allEnrolledSlugs.includes(c.slug)
    );
    // The shelf scrolls, so it can offer more than one row's worth.
    return nonEnrolled.slice(0, 12);
  }, [catalogCourses, allEnrolledSlugs]);

  const { activeBanners } = useHeroBanners();

  // Auto-play slideshow every 5.5 seconds (pauses when user hovers)
  useEffect(() => {
    if (isPaused || activeBanners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % activeBanners.length);
    }, 5500);
    return () => clearInterval(interval);
  }, [isPaused, activeBanners.length]);

  const safeSlideIndex = activeBanners.length > 0 ? currentSlide % activeBanners.length : 0;
  const activeOffer = activeBanners[safeSlideIndex] || activeBanners[0];

  // An administrator is sent to their own workspace unless they chose to look at
  // this one from Settings.
  const workspaceView = useWorkspaceView();
  const leaving = isAdmin && workspaceView !== "student";
  useEffect(() => {
    if (leaving && !document.cookie.includes("jks_view=student")) {
      window.location.replace("/admin");
    }
  }, [leaving]);

  if (leaving) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <p className="text-xs font-semibold text-slate-400">Opening Admin Workspace...</p>
        </div>
      </div>
    );
  }

  const studentName =
    clerkUser?.fullName ||
    clerkUser?.firstName ||
    session?.name ||
    "Learner";

  const studentInitials =
    clerkUser?.firstName && clerkUser?.lastName
      ? `${clerkUser.firstName[0]}${clerkUser.lastName[0]}`.toUpperCase()
      : session?.initials ||
        (studentName !== "Learner" ? studentName.slice(0, 2).toUpperCase() : "ST");

  const handleQuickEnroll = (course: CatalogCourse) => {
    if (isStudentOnHold) {
      setEnrolledToast("Your account is currently on hold. Course enrollment is temporarily disabled.");
      setTimeout(() => setEnrolledToast(null), 5000);
      return;
    }
    setCheckoutCourse(course);
  };

  return (
    <>
      <DashboardTopbar
        title={
          // Until Clerk has loaded the name is unknown; don't flash "Learner".
          isClerkLoaded || session?.name ? `Welcome back, ${studentName} 👋` : "Welcome back 👋"
        }
        mobileTitle={
          isClerkLoaded || session?.name ? `Hi, ${studentName.split(" ")[0]} 👋` : "Hi 👋"
        }
        subtitle="Let's keep the momentum going."
        userInitials={studentInitials}
      />

      <div className="flex-1 space-y-6 p-4 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        {/* On-Hold Alert Banner */}
        {isStudentOnHold && (
          <div className="flex items-center gap-3.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 shadow-sm dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200">
              <Clock className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <h4 className="font-extrabold text-sm text-amber-950 dark:text-amber-100">
                Student Account On Hold
              </h4>
              <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                Your student account is currently on hold. You can still browse the platform and view your enrolled history, but new course enrollments and active learning access are temporarily suspended. Please reach out to your counselor or administration to reactivate your access.
              </p>
            </div>
          </div>
        )}

        {/* Success Toast */}
        {enrolledToast && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3.5 text-xs font-bold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200 shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-top-4 duration-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{enrolledToast}</span>
          </div>
        )}

        {/* Top Hero Banner: Interactive Offers & Discounts Slideshow on Left + 3D Illustration on Right */}
        <Reveal variant="fade-up">
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            className="relative overflow-hidden rounded-[24px] border border-white/80 bg-gradient-to-br from-white via-white to-blue-50/60 p-4 sm:p-7 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-gradient-to-r dark:from-surface-secondary dark:via-surface-secondary dark:to-surface-elevated"
          >
            {/* Ambient Background Radial Glow */}
            <div
              className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full opacity-60 dark:opacity-30"
              style={{ background: "radial-gradient(circle, rgba(37,99,235,0.15), transparent 70%)" }}
            />

            <div className="relative grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12">
              {/* Phones: a soft accent so the offer reads as an offer without the illustration */}
              <div aria-hidden className="pointer-events-none absolute -bottom-16 -right-10 h-40 w-40 rounded-full bg-gradient-to-br from-[#2563EB]/15 to-violet-400/10 blur-2xl lg:hidden" />
              {/* Left Column: Advertisement & Offer Slideshow with Slide Animations */}
              <div className="lg:col-span-7 flex flex-col justify-between lg:min-h-[260px] relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeOffer.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    drag={isTouchLayout && activeBanners.length > 1 ? "x" : false}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.25}
                    onDragEnd={(_, info) => {
                      if (Math.abs(info.offset.x) < 50) return;
                      setCurrentSlide((prev) =>
                        info.offset.x < 0
                          ? (prev + 1) % activeBanners.length
                          : prev === 0
                            ? activeBanners.length - 1
                            : prev - 1
                      );
                    }}
                    className="flex flex-col justify-between flex-1 touch-pan-y"
                  >
                    <div>
                      {/* Top Badges Row */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 dark:bg-amber-950/40 dark:border-amber-800/40">
                          <Flame className="h-3 w-3 fill-amber-500" /> {activeOffer.tag}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB]/10 border border-[#2563EB]/20 px-2.5 py-0.5 text-xs font-bold text-[#2563EB] dark:text-blue-400 dark:bg-blue-950/40 dark:border-blue-800/40">
                          <Tag className="h-3 w-3" /> {activeOffer.badge}
                        </span>
                      </div>

                      {/* Offer Headline */}
                      <h2 className="mt-3 text-[19px] sm:text-2xl lg:text-[26px] font-black tracking-tight text-slate-900 leading-tight dark:text-white">
                        {activeOffer.title}
                      </h2>

                      {/* Offer Subtitle */}
                      <p className="mt-1.5 line-clamp-2 text-xs sm:mt-2 sm:line-clamp-none sm:text-sm text-slate-600 font-medium leading-relaxed max-w-lg dark:text-slate-300">
                        {activeOffer.subtitle}
                      </p>

                      {/* Coupon Code Strip */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const code = activeOffer.discountCode;
                            navigator.clipboard?.writeText(code).then(
                              () => {
                                setCopiedCode(code);
                                setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2000);
                              },
                              () => {}
                            );
                          }}
                          aria-label={`Copy coupon code ${activeOffer.discountCode}`}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[#2563EB] bg-blue-50/70 px-3 py-1.5 text-xs font-bold text-[#2563EB] transition-colors hover:bg-blue-100/70 active:scale-[0.98] dark:border-blue-500/40 dark:bg-blue-950/40 dark:text-blue-400"
                        >
                          <span>Use Coupon:</span>
                          <span className="font-black text-slate-900 tracking-wider select-all bg-white px-2 py-0.5 rounded shadow-xs dark:bg-surface-elevated dark:text-white">
                            {activeOffer.discountCode}
                          </span>
                          {copiedCode === activeOffer.discountCode ? (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400"><Check className="h-3.5 w-3.5" /> Copied</span>
                          ) : (
                            <Copy className="h-3.5 w-3.5 opacity-70" />
                          )}
                        </button>
                        <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-400">
                          <Clock className="h-3 w-3" /> {activeOffer.expiresIn}
                        </span>
                      </div>
                    </div>

                    {/* CTA Actions and Slide Indicator Controls */}
                    <div className="mt-4 flex flex-col gap-3.5 pt-1 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
                      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
                        <Link
                          href={activeOffer.ctaLink}
                          className="inline-flex min-w-0 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_4px_16px_rgba(37,99,235,0.3)] transition-all hover:bg-blue-700 hover:scale-[1.02]"
                        >
                          <Gift className="h-4 w-4" /> {activeOffer.ctaText}
                        </Link>
                        <Link
                          href={activeOffer.secondaryCtaLink || "/dashboard/courses"}
                          className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-50 dark:border-slate-700/80 dark:bg-surface-elevated dark:text-slate-200 dark:hover:bg-surface-hover"
                        >
                          <span>{activeOffer.secondaryCtaText || "Explore All"}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {/* Slideshow Navigation Controls */}
                      <div className="flex items-center justify-center gap-2 sm:justify-start">
                        {/* Dot Indicators */}
                        <div className="flex items-center gap-1.5 mr-1">
                          {activeBanners.map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setCurrentSlide(idx)}
                              aria-label={`Slide ${idx + 1}`}
                              className={`h-2 rounded-full transition-all duration-300 ${
                                safeSlideIndex === idx
                                  ? "w-6 bg-[#2563EB]"
                                  : "w-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
                              }`}
                            />
                          ))}
                        </div>

                        {/* Prev / Next Buttons */}
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentSlide((prev) => (prev === 0 ? activeBanners.length - 1 : prev - 1))
                          }
                          aria-label="Previous Offer"
                          className="hidden h-7 w-7 sm:flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer dark:border-slate-700/80 dark:bg-surface-elevated dark:text-slate-300 dark:hover:bg-surface-hover dark:hover:text-white"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentSlide((prev) => (prev + 1) % activeBanners.length)
                          }
                          aria-label="Next Offer"
                          className="hidden h-7 w-7 sm:flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer dark:border-slate-700/80 dark:bg-surface-elevated dark:text-slate-300 dark:hover:bg-surface-hover dark:hover:text-white"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right Column: 3D Student Developer Side Illustration */}
              <div className="lg:col-span-5 relative hidden items-center justify-center lg:flex">
                <div className="relative h-56 sm:h-64 w-full max-w-sm flex items-center justify-center">
                  {/* Floating 3D Character */}
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                    className="relative z-10 flex h-full w-full items-center justify-center"
                  >
                    <Image
                      src="/images/student-3d-developer.png"
                      alt="3D Student Developer practicing skills"
                      width={380}
                      height={320}
                      unoptimized
                      className="h-auto max-h-full w-auto object-contain select-none"
                      priority
                    />
                    {/* Natural subtle soft grounding shadow under desk */}
                    <div
                      className="pointer-events-none absolute bottom-1 left-1/2 h-3 w-[70%] -translate-x-1/2 rounded-full opacity-30 blur-md"
                      style={{ background: "rgba(11,31,58,0.2)" }}
                    />
                  </motion.div>

                  {/* Floating Glass Badge 1: Progress */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 }}
                    className="absolute -top-1 right-0 sm:right-2 z-20 rounded-xl border border-white/80 bg-white/90 px-3 py-1.5 shadow-lg shadow-blue-500/10 backdrop-blur-md text-[11px] font-bold text-slate-800 dark:border-slate-700/80 dark:bg-surface-secondary/90 dark:text-white"
                  >
                    <div className="flex items-center gap-1.5 text-[#2563EB] dark:text-blue-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>62% Mastered</span>
                    </div>
                  </motion.div>

                  {/* Floating Glass Badge 2: Streak */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.4 }}
                    className="absolute bottom-2 left-0 sm:left-2 z-20 rounded-xl border border-white/80 bg-white/90 px-3 py-1.5 shadow-lg shadow-blue-500/10 backdrop-blur-md text-[11px] font-bold text-slate-800 dark:border-slate-700/80 dark:bg-surface-secondary/90 dark:text-white"
                  >
                    <div className="flex items-center gap-1.5 text-amber-500">
                      <Flame className="h-3.5 w-3.5 fill-amber-500" />
                      <span>12-Day Streak</span>
                    </div>
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Welcome, statistics, course progress, pending items and assessments (real data) */}
        <StudentOverview name={displayName} enrollments={liveEnrollments} tasks={assessments} loaded={enrollmentsLoaded || !email} />

        {/* Progress score from the student's Excel tracker, with the AI review */}
        <TrackerProgressCard scope={ME_SCOPE} title="My progress score" />

        {/* Enrolled Courses Section (Shown at top of Latest Courses column) */}
        {enrolledList.length > 0 && (
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  My Enrolled Courses
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick up right where you left off
                </p>
              </div>
              <Link
                href="/dashboard/my-courses"
                className="flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline dark:text-blue-400"
              >
                <span>View all ({enrolledList.length})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <Reveal variant="stagger" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {enrolledList.slice(0, 3).map((course) => (
                <TiltCard key={course.slug} className="h-full">
                  <div className="flex h-full flex-col justify-between overflow-hidden rounded-[20px] border border-white/80 bg-white/90 shadow-[0_4px_20px_rgb(20,50,100,0.05)] backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:border-blue-200 dark:border-slate-800/80 dark:bg-surface-secondary dark:hover:border-blue-500/40">
                    <div className="relative h-32 w-full overflow-hidden bg-slate-950">
                      <CourseThumbnail
                        src={course.thumbnail}
                        title={course.title}
                        track={course.track}
                        className="w-full h-full"
                        aspectRatio="16/9"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />
                      <div className="absolute top-2.5 left-3 z-10 flex items-center gap-1.5">
                        <span className="rounded-md bg-blue-500/30 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-300 border border-blue-400/30 backdrop-blur-md">
                          {course.track}
                        </span>
                      </div>
                      <div className="absolute top-2.5 right-3 z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white backdrop-blur-md shadow-xs border border-white/20">
                        <BookOpen className="h-3.5 w-3.5 text-blue-400" />
                      </div>
                    </div>

                    <div className="flex-1 p-4 space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 leading-snug line-clamp-1 dark:text-white" title={course.title}>
                          {course.title}
                        </h4>
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          <span>Progress</span>
                          <span className="text-[#2563EB] dark:text-blue-400">{course.progress}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-cyan-500 transition-all duration-500"
                            style={{ width: `${Math.max(0, Math.min(100, course.progress))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 p-3.5 bg-slate-50/50 dark:border-slate-800 dark:bg-surface-elevated/50">
                      {isClosedAccess(course.access) ? (
                        <Link
                          href={`/dashboard/my-courses/${course.slug}`}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${ENROLLMENT_STATUS[course.access].tone}`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>{ENROLLMENT_STATUS[course.access].label}</span>
                        </Link>
                      ) : (
                        <Link
                          href={`/dashboard/my-courses/${course.slug}`}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition-all hover:bg-blue-700 hover:scale-[1.01]"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          <span>Continue Learning</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </TiltCard>
              ))}
            </Reveal>
          </div>
        )}

        {/* Latest courses: one scrolling shelf instead of a stacked grid */}
        <LatestCoursesRail
          courses={latestNonEnrolledCourses}
          isBookmarked={isBookmarked}
          onToggleBookmark={toggleBookmark}
          onHold={isStudentOnHold}
          onHoldClick={() => {
            setEnrolledToast("Your account is currently on hold. Course enrollment is temporarily disabled.");
            setTimeout(() => setEnrolledToast(null), 5000);
          }}
        />

        <StudentRecentActivity enrollments={liveEnrollments} tasks={assessments} />

        {/* AI Mock Interview CTA Banner */}
        <Reveal variant="fade-up">
          <div className="relative overflow-hidden rounded-[24px] border border-slate-800 bg-[#0B1F3A]/90 p-6 text-white shadow-xl sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 dark:bg-surface-secondary dark:border-slate-800/80">
            <div
              className="pointer-events-none absolute -top-12 right-20 h-48 w-48 rounded-full opacity-30"
              style={{ background: "radial-gradient(circle, rgba(56,189,248,0.25), transparent 70%)" }}
            />
            <div className="relative z-10 max-w-xl">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-cyan-400">
                  <Zap className="h-3 w-3" /> AI Mock Interview
                </span>
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wide">
                  Live
                </span>
              </div>
              <h3 className="mt-1.5 text-xl font-bold text-white tracking-tight">
                AI-Powered System Design & Coding Mock Interviews
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Practice interactive technical interviews with real-time feedback and get a detailed report on your answers.
              </p>
            </div>
            <Link
              href="/ai-mock-interview"
              className="relative z-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-blue-600 sm:shrink-0"
            >
              <span>Start Practicing</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>
      </div>

      {/* SECURE COURSE CHECKOUT & PAYMENT MODAL */}
      <CourseCheckoutModal
        course={checkoutCourse}
        isOpen={!!checkoutCourse}
        onClose={() => setCheckoutCourse(null)}
        onEnrollSuccess={(courseSlug) => {
          setEnrolledToast(`Your enrollment for ${checkoutCourse?.title || "the course"} was submitted. See its status in My Courses.`);
          setTimeout(() => setEnrolledToast(null), 4000);
        }}
      />
    </>
  );
}
