"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  X,
  CreditCard,
  Smartphone,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Lock,
  Sparkles,
  ArrowRight,
  Loader2,
  QrCode,
  Tag,
  Clock,
  Check,
  FileText,
  BadgeCheck,
  AlertCircle,
  Gift,
} from "lucide-react";
import { registerCourseOnline, type Invoice } from "@/lib/data/invoices-store";
import { enrollStudentCourse } from "@/lib/data/courses-store";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { useUser } from "@clerk/nextjs";
import { getClientSessionEmail, validateCoupon } from "@/lib/data/enrollments-api";
import { validateReferralCode } from "@/lib/data/referrals-api";
import { EMI_DURATIONS } from "@/lib/utils/emi";

export interface CheckoutCourseItem {
  id: string;
  slug: string;
  title: string;
  price: number;
  originalPrice?: number;
  level?: string;
  durationWeeks?: number;
  summary?: string;
  track?: string;
  isBundle?: boolean;
}

interface CourseCheckoutModalProps {
  course: CheckoutCourseItem | null;
  isOpen: boolean;
  onClose: () => void;
  onEnrollSuccess?: (courseSlug: string) => void;
}

type PaymentMethod = "UPI" | "Card" | "NetBanking" | "EMI";

export function CourseCheckoutModal({
  course,
  isOpen,
  onClose,
  onEnrollSuccess,
}: CourseCheckoutModalProps) {
  const session = useMockSession();
  const { user: clerkUser } = useUser();

  const clerkEmail = clerkUser?.primaryEmailAddress?.emailAddress || clerkUser?.emailAddresses?.[0]?.emailAddress;
  // Email of whoever is actually signed in — Clerk first, then the mock session,
  // then the session cookie / localStorage.
  const detectedEmail = (clerkEmail || session?.email || getClientSessionEmail() || "").toLowerCase().trim();
  const detectedName =
    clerkUser?.fullName ||
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") ||
    clerkUser?.firstName ||
    session?.name ||
    "";

  const detectedPhone =
    session?.phone ||
    (typeof window !== "undefined"
      ? localStorage.getItem("jks_student_profile_phone_v3") ||
        localStorage.getItem("jks_user_phone") ||
        ""
      : "");

  // Editable student name, email, and phone with automatic detection
  const [studentName, setStudentName] = useState(detectedName);
  const [nameTouched, setNameTouched] = useState(false);
  const [accountEmail, setAccountEmail] = useState(detectedEmail);
  const [emailTouched, setEmailTouched] = useState(false);
  const [phone, setPhone] = useState(
    detectedPhone ? detectedPhone.replace(/[^0-9]/g, "").slice(0, 10) : ""
  );
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState("Weekday Live Evening (7:00 PM - 8:30 PM IST)");
  const [paymentMode, setPaymentMode] = useState<PaymentMethod>("UPI");
  const [upiId, setUpiId] = useState("student@oksbi");
  const [cardNumber, setCardNumber] = useState("4532 8921 4410 8821");
  const [cardExpiry, setCardExpiry] = useState("08/28");
  const [cardCvv, setCardCvv] = useState("734");
  const [selectedBank, setSelectedBank] = useState("HDFC Bank");
  const [selectedEmiTenure, setSelectedEmiTenure] = useState(3);

  // Coupon state
  const [couponCode, setCouponCode] = useState("ADMISSION10");
  const [couponApplied, setCouponApplied] = useState(true);
  const [couponDiscountPercent, setCouponDiscountPercent] = useState<number>(10);
  const [isFullDiscount, setIsFullDiscount] = useState<boolean>(false);
  const [couponMessage, setCouponMessage] = useState<string>("");
  const [couponError, setCouponError] = useState("");
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  // Referral state
  const [referralCode, setReferralCode] = useState("");
  const [referralApplied, setReferralApplied] = useState(false);
  const [referralDiscountRupees, setReferralDiscountRupees] = useState<number>(0);
  const [referralMessage, setReferralMessage] = useState("");
  const [referralError, setReferralError] = useState("");
  const [isValidatingReferral, setIsValidatingReferral] = useState(false);

  // Payment process state
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [generatedInvoice, setGeneratedInvoice] = useState<Invoice | null>(null);
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null);

  const isStudentOnHold = session?.status === "ON_HOLD";

  useEffect(() => {
    if (isOpen) {
      setPaymentSuccess(false);
      setIsProcessing(false);
      setGeneratedInvoice(null);
      setEnrollmentError(null);
      // Dropping "touched" re-arms the prefill effect below, so reopening the
      // modal picks the signed-in account back up.
      setEmailTouched(false);
      setNameTouched(false);
      setPhoneTouched(false);
    }
  }, [isOpen, course]);

  // Clerk hydrates after the first render; adopt the resolved account details unless the
  // learner has already typed their own.
  useEffect(() => {
    if (!emailTouched && detectedEmail) {
      setAccountEmail(detectedEmail);
    }
    if (!nameTouched && detectedName) {
      setStudentName(detectedName);
    }
    if (!phoneTouched && detectedPhone) {
      setPhone(detectedPhone.replace(/[^0-9]/g, "").slice(0, 10));
    }
  }, [detectedEmail, emailTouched, detectedName, nameTouched, detectedPhone, phoneTouched]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isProcessing, onClose]);

  if (!isOpen || !course) return null;

  const effectiveEmail = accountEmail.toLowerCase().trim();
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(effectiveEmail);

  const isFreeCourse = typeof course.price === "number" ? course.price === 0 : false;
  const basePrice = typeof course.price === "number" && course.price >= 0 ? course.price : 0;
  const originalPrice = isFreeCourse ? 0 : (course.originalPrice || Math.round(basePrice * 1.5));
  const couponDiscountAmount = isFreeCourse
    ? 0
    : couponApplied
    ? isFullDiscount
      ? basePrice
      : Math.round(basePrice * ((couponDiscountPercent || 10) / 100))
    : 0;
  const referralDiscountAmount = !isFreeCourse && referralApplied ? referralDiscountRupees : 0;
  const discountAmount = Math.min(basePrice, couponDiscountAmount + referralDiscountAmount);
  const finalPrice = isFreeCourse ? 0 : Math.max(0, basePrice - discountAmount);
  const taxableAmount = finalPrice;
  const totalTax = 0;
  const cgst = 0;
  const sgst = 0;

  const handleApplyReferral = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setReferralError("");
    setReferralMessage("");
    const cleaned = referralCode.trim().toUpperCase();
    if (!cleaned) {
      setReferralApplied(false);
      setReferralDiscountRupees(0);
      return;
    }
    setIsValidatingReferral(true);
    try {
      const res = await validateReferralCode(cleaned, course.slug);
      if (res.valid) {
        setReferralApplied(true);
        let disc = 0;
        if (res.refereeDiscountType === "PERCENT") {
          disc = Math.round(basePrice * (res.refereeDiscountValue / 100));
        } else {
          disc = res.refereeDiscountValue;
        }
        setReferralDiscountRupees(disc);
        setReferralMessage(res.message || `₹${disc.toLocaleString("en-IN")} referral benefit applied!`);
      } else {
        setReferralApplied(false);
        setReferralDiscountRupees(0);
        setReferralError(res.message || "Invalid referral code.");
      }
    } catch {
      setReferralApplied(false);
      setReferralDiscountRupees(0);
      setReferralError("Could not validate referral code.");
    } finally {
      setIsValidatingReferral(false);
    }
  };

  const handleApplyCoupon = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCouponError("");
    setCouponMessage("");
    const cleaned = couponCode.trim().toUpperCase();
    if (!cleaned) {
      setCouponApplied(false);
      setIsFullDiscount(false);
      setCouponDiscountPercent(0);
      return;
    }

    setIsValidatingCoupon(true);
    try {
      const result = await validateCoupon(cleaned, course.slug);
      if (result.valid) {
        setCouponApplied(true);
        const percent = result.discountPercent ?? (result.isFullDiscount ? 100 : 10);
        setCouponDiscountPercent(percent);
        setIsFullDiscount(Boolean(result.isFullDiscount));
        setCouponMessage(
          result.message ||
            (result.isFullDiscount
              ? "100% Instant Scholarship Applied! ₹0 Final Amount — Auto-approves with immediate access."
              : `${percent}% Discount Applied!`)
        );
      } else {
        setCouponApplied(false);
        setIsFullDiscount(false);
        setCouponDiscountPercent(0);
        setCouponError(result.message || "Invalid coupon code. Try ADMISSION10 or JKS100FREE.");
      }
    } catch {
      setCouponApplied(false);
      setIsFullDiscount(false);
      setCouponDiscountPercent(0);
      setCouponError("Could not validate coupon. Please check your connection.");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleProcessPayment = async () => {
    const trimmedName = studentName.trim();
    if (!trimmedName) {
      setNameTouched(true);
      setEnrollmentError("Please enter your name to proceed with enrollment.");
      return;
    }

    if (!isEmailValid) {
      setEmailTouched(true);
      setEnrollmentError("Enter a valid account email — your enrollment and invoice are sent there.");
      return;
    }

    const cleanedPhone = phone.replace(/[^0-9]/g, "").slice(0, 10);
    if (!cleanedPhone || cleanedPhone.length !== 10) {
      setPhoneTouched(true);
      setEnrollmentError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (isStudentOnHold) {
      setEnrollmentError(
        "Your account is currently on hold. You cannot enroll in courses at this time. Please contact support.",
      );
      return;
    }

    setIsProcessing(true);
    setEnrollmentError(null);

    try {
      const invoice = await registerCourseOnline({
        studentName: trimmedName,
        studentEmail: effectiveEmail,
        studentPhone: cleanedPhone,
        studentCity: "Bengaluru, India",
        courseSlug: course.slug,
        courseTitle: course.title,
        price: basePrice,
        discount: discountAmount,
        discountCode: couponApplied ? couponCode.toUpperCase() : undefined,
        referralCode: referralApplied ? referralCode.toUpperCase() : undefined,
        paymentMode:
          isFreeCourse || finalPrice === 0
            ? "Free Course"
            : paymentMode === "Card"
            ? "Credit/Debit Card"
            : paymentMode === "NetBanking"
            ? "Net Banking"
            : paymentMode === "EMI"
            ? "No-Cost EMI"
            : "UPI",
        batchTiming: selectedBatch,
      });

      // Synchronize in-app course enrollment immediately so "Continue to Course" is ready without delay
      enrollStudentCourse(course.slug, effectiveEmail);

      // Synchronize student profile details across local storage and broadcast updates
      if (typeof window !== "undefined") {
        if (trimmedName && trimmedName.length >= 2) {
          localStorage.setItem("jks_student_profile_name_v3", trimmedName);
          localStorage.setItem(`jks_student_profile_name_v3_${effectiveEmail}`, trimmedName);
          localStorage.setItem("jks_student_name", trimmedName);
          localStorage.setItem("jks_user_name", trimmedName);
        }
        if (phone && phone.trim().length >= 10) {
          localStorage.setItem("jks_student_profile_phone_v3", phone.trim());
          localStorage.setItem(`jks_student_profile_phone_v3_${effectiveEmail}`, phone.trim());
          localStorage.setItem("jks_student_phone", phone.trim());
        }

        const rawAuth = localStorage.getItem("jks_auth_user");
        if (rawAuth) {
          try {
            const parsed = JSON.parse(rawAuth);
            if (trimmedName) parsed.name = trimmedName;
            if (phone) parsed.phone = phone.trim();
            localStorage.setItem("jks_auth_user", JSON.stringify(parsed));
          } catch {}
        }

        window.dispatchEvent(new Event("jks_profile_updated"));
        window.dispatchEvent(new Event("jks-mock-session-change"));
        window.dispatchEvent(new Event("jks_enrollment_updated"));
        window.dispatchEvent(new Event("jks_video_progress_changed"));
      }

      setGeneratedInvoice(invoice);
      setPaymentSuccess(true);
      if (onEnrollSuccess) {
        onEnrollSuccess(course.slug);
      }
    } catch (err: any) {
      const errMsg = err?.message || "Payment registration failed.";
      if (
        errMsg.toLowerCase().includes("hold") ||
        errMsg.toLowerCase().includes("blocked")
      ) {
        setEnrollmentError(errMsg);
        return;
      }
      console.error("Payment registration error:", err);
      setEnrollmentError(errMsg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-0 sm:p-4 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      {/* Outer Click Backdrop */}
      <div className="fixed inset-0" onClick={isProcessing ? undefined : onClose} />

      {/* Modal Dialog Container */}
      <div className="relative z-10 flex w-full max-w-4xl flex-col rounded-t-[28px] sm:rounded-[28px] border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] sm:max-h-[88vh] dark:border-slate-800/90 dark:bg-surface-elevated text-slate-900 dark:text-white">
        {/* Sticky Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-3.5 sm:px-7 sm:py-4 backdrop-blur-md dark:border-slate-800 dark:bg-surface-elevated/95 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/70 dark:text-blue-400 shadow-2xs">
              <CreditCard className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-blue-100 dark:bg-blue-950/80 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
                  Fast-Track Admissions
                </span>
                <span className="hidden sm:flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> 256-Bit Encrypted
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate mt-0.5 max-w-xs sm:max-w-md">
                Enroll in {course.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 transition-colors shrink-0 ml-3"
            title="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body Content */}
        {!paymentSuccess ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* On Hold / Error Alert Banner */}
            {(isStudentOnHold || enrollmentError) && (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 shadow-sm dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-amber-950 dark:text-amber-100">Account On Hold</p>
                  <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                    {enrollmentError ||
                      "Your student account is currently on hold. New course enrollments are disabled. Please contact administration to reactivate your access."}
                  </p>
                </div>
              </div>
            )}

            {/* Desktop 2-Column Grid Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* LEFT COLUMN: Course & Payment Method (7 cols on desktop) */}
              <div className="lg:col-span-7 space-y-4">
                {/* Course Selection Strip */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-surface-elevated/70">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        Selected Program
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {course.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {course.track || "Full Stack Mastery"} · {course.durationWeeks || 16} Weeks Live Cohort
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-black text-slate-900 dark:text-white">
                        ₹{finalPrice.toLocaleString("en-IN")}
                      </div>
                      {originalPrice > basePrice && (
                        <div className="text-[11px] text-slate-400 line-through">
                          ₹{originalPrice.toLocaleString("en-IN")}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Cohort Batch Selector */}
                  <div className="space-y-1 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Live Cohort Batch Timing:
                    </label>
                    <select
                      value={selectedBatch}
                      onChange={(e) => setSelectedBatch(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white"
                    >
                      <option>Weekday Live Evening (7:00 PM - 8:30 PM IST)</option>
                      <option>Weekend Intensive (10:00 AM - 1:00 PM IST)</option>
                      <option>Morning Fast-Track (8:00 AM - 9:30 AM IST)</option>
                      <option>Self-Paced with 1-on-1 Mentor Office Hours</option>
                    </select>
                  </div>
                </div>

                {/* Student Details Pre-filled Info */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label htmlFor="checkout-student-name" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Student Name
                    </label>
                    <input
                      id="checkout-student-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      value={studentName}
                      onChange={(e) => {
                        setNameTouched(true);
                        setStudentName(e.target.value);
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-input-bg dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-student-phone" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Mobile Number (10 Digits)
                    </label>
                    <input
                      id="checkout-student-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      autoComplete="tel"
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
                        setPhone(cleaned);
                        setPhoneTouched(true);
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-input-bg dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-500 font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-account-email" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Account Email
                    </label>
                    <input
                      id="checkout-account-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      value={accountEmail}
                      onChange={(e) => {
                        setEmailTouched(true);
                        setAccountEmail(e.target.value);
                      }}
                      onBlur={() => setEmailTouched(true)}
                      aria-invalid={emailTouched && !isEmailValid}
                      className={`mt-1 w-full rounded-xl border bg-white p-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors dark:bg-input-bg dark:text-white dark:placeholder-slate-500 ${
                        emailTouched && !isEmailValid
                          ? "border-rose-400 focus:border-rose-500 dark:border-rose-500/70"
                          : "border-slate-200 focus:border-[#2563EB] dark:border-slate-700 dark:focus:border-blue-500"
                      }`}
                    />
                    <p
                      className={`mt-1 text-[10px] font-medium ${
                        emailTouched && !isEmailValid
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      {emailTouched && !isEmailValid
                        ? "Enter a valid email address."
                        : "Enrollment access and invoice destination."}
                    </p>
                  </div>
                </div>

                {/* Payment Method Selector Grid / Free Notice */}
                {isFreeCourse ? (
                  <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-2 dark:border-emerald-800 dark:bg-emerald-950/30">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                      <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Free Course — No Payment Required</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 leading-relaxed">
                      This course is currently offered free of charge (₹0). Click <strong>Confirm Free Enrollment</strong> below to activate immediate, unrestricted access to all course lectures and materials.
                    </p>
                  </div>
                ) : (
                <div className="space-y-2.5 pt-1">
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider dark:text-white">
                    Choose Payment Gateway Mode
                  </label>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "UPI", label: "UPI / QR", icon: Smartphone, desc: "GPay, PhonePe" },
                      { id: "Card", label: "Cards", icon: CreditCard, desc: "Debit / Credit" },
                      { id: "NetBanking", label: "Net Banking", icon: Building2, desc: "All Banks" },
                      { id: "EMI", label: "No-Cost EMI", icon: Clock, desc: "1 to 3 Mo" },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isSelected = paymentMode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPaymentMode(item.id as PaymentMethod)}
                          className={`flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                            isSelected
                              ? "border-[#2563EB] bg-blue-50/80 font-bold text-[#2563EB] shadow-xs dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-400"
                              : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-surface-elevated dark:text-slate-300 dark:hover:bg-surface-hover"
                          }`}
                        >
                          <Icon className="h-4 w-4 sm:h-5 sm:w-5 mb-1" />
                          <span className="text-[11px] sm:text-xs font-bold">{item.label}</span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-400">{item.desc}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Payment Subform Input */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-surface-elevated/60 text-xs space-y-2">
                    {paymentMode === "UPI" && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-800 dark:text-slate-200">Instant UPI VPA</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                            <QrCode className="h-3.5 w-3.5" /> Instant QR &amp; App Intent
                          </span>
                        </div>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="e.g. yourname@okhdfcbank"
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white"
                        />
                      </div>
                    )}

                    {paymentMode === "Card" && (
                      <div className="space-y-2.5">
                        <div>
                          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Card Number</label>
                          <input
                            type="text"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white mt-1"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Expiry (MM/YY)</label>
                            <input
                              type="text"
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white mt-1"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">CVV</label>
                            <input
                              type="password"
                              maxLength={4}
                              value={cardCvv}
                              onChange={(e) => setCardCvv(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white mt-1"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {paymentMode === "NetBanking" && (
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Select Banking Partner</label>
                        <select
                          value={selectedBank}
                          onChange={(e) => setSelectedBank(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white mt-1"
                        >
                          <option>HDFC Bank</option>
                          <option>State Bank of India (SBI)</option>
                          <option>ICICI Bank</option>
                          <option>Axis Bank</option>
                          <option>Kotak Mahindra Bank</option>
                        </select>
                      </div>
                    )}

                    {paymentMode === "EMI" && (
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Select EMI Plan</label>
                        <select
                          value={selectedEmiTenure}
                          onChange={(e) => setSelectedEmiTenure(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white mt-1"
                        >
                          {EMI_DURATIONS.map((months) => (
                            <option key={months} value={months}>
                              {months} {months === 1 ? "Month" : "Months"} No-Cost EMI (₹
                              {Math.round(finalPrice / months).toLocaleString("en-IN")}/mo)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
                )}
              </div>

              {/* RIGHT COLUMN: Scholarship Coupon & Tax Invoice Summary (5 cols on desktop) */}
              <div className="lg:col-span-5 space-y-4 flex flex-col justify-between">
                {/* Coupon Code Card */}
                <div className={`rounded-2xl border p-4 space-y-2.5 transition-all ${
                  isFullDiscount
                    ? "border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30"
                    : "border-dashed border-blue-300 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20"
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-blue-900 dark:text-blue-300">
                      <Tag className="h-3.5 w-3.5" /> Scholarship Coupon
                    </span>
                    {couponApplied && (
                      <span className={`text-[11px] font-bold flex items-center gap-1 ${
                        isFullDiscount ? "text-emerald-700 dark:text-emerald-300" : "text-emerald-600 dark:text-emerald-400"
                      }`}>
                        <Check className="h-3.5 w-3.5" /> {isFullDiscount ? "100% Free Scholarship" : `${couponDiscountPercent}% Discount`}
                      </span>
                    )}
                  </div>

                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="ADMISSION10 or JKS100FREE"
                      className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 uppercase outline-none focus:border-blue-500 dark:border-blue-800 dark:bg-surface-secondary dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={isValidatingCoupon}
                      className="rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer disabled:opacity-50 flex items-center gap-1"
                    >
                      {isValidatingCoupon ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Validating</span>
                        </>
                      ) : (
                        "Apply"
                      )}
                    </button>
                  </form>

                  {isFullDiscount && (
                    <div className="rounded-xl bg-emerald-100/80 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 p-2.5 text-[11px] text-emerald-900 dark:text-emerald-200 font-semibold flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>100% Instant Scholarship Applied! ₹0 Final Amount — Auto-approves with immediate access.</span>
                    </div>
                  )}

                  {couponMessage && !isFullDiscount && (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      {couponMessage}
                    </div>
                  )}

                  {couponError && (
                    <div className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">{couponError}</div>
                  )}
                </div>

                {/* Referral Code Card */}
                {!isFreeCourse && (
                  <div className={`rounded-2xl border p-4 space-y-2.5 transition-all ${
                    referralApplied
                      ? "border-purple-300 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/30"
                      : "border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-surface-elevated/80"
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-300">
                        <Gift className="h-3.5 w-3.5" /> Referral Code
                      </span>
                      {referralApplied && (
                        <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> -₹{referralDiscountRupees.toLocaleString("en-IN")} Off
                        </span>
                      )}
                    </div>

                    <form onSubmit={handleApplyReferral} className="flex gap-2">
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="e.g. REF-SARAH-9214"
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 uppercase outline-none focus:border-purple-500 dark:border-slate-700 dark:bg-surface-secondary dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={isValidatingReferral}
                        className="rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-700 cursor-pointer disabled:opacity-50 flex items-center gap-1 transition-colors"
                      >
                        {isValidatingReferral ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Validating</span>
                          </>
                        ) : (
                          "Apply"
                        )}
                      </button>
                    </form>

                    {referralMessage && (
                      <div className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold flex items-center gap-1">
                        <Check className="h-3 w-3" />
                        <span>{referralMessage}</span>
                      </div>
                    )}

                    {referralError && (
                      <div className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">{referralError}</div>
                    )}
                  </div>
                )}

                {/* Invoice Itemized Breakdown */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-surface-elevated/80 dark:text-slate-300">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-200/60 pb-2 dark:border-slate-800">
                    Billing Summary
                  </div>
                  <div className="flex justify-between">
                    <span>Base Tuition Fee</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {isFreeCourse ? "₹0 (Free Course)" : `₹${basePrice.toLocaleString("en-IN")}`}
                    </span>
                  </div>
                  {couponApplied && !isFreeCourse && couponDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                      <span>Scholarship Deduction ({couponCode})</span>
                      <span>-₹{couponDiscountAmount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {referralApplied && !isFreeCourse && referralDiscountAmount > 0 && (
                    <div className="flex justify-between text-purple-600 dark:text-purple-400 font-bold">
                      <span>Referral Benefit ({referralCode})</span>
                      <span>-₹{referralDiscountAmount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {discountAmount > 0 && !isFreeCourse && (
                    <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px] pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                      <span>Total Savings</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">-₹{discountAmount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-black text-slate-900 dark:text-white pt-2.5 border-t border-slate-200 dark:border-slate-800">
                    <span>Total Net Payable</span>
                    <span className={`font-black ${isFreeCourse || isFullDiscount ? "text-emerald-600 dark:text-emerald-400" : "text-[#2563EB] dark:text-blue-400"}`}>
                      {isFreeCourse ? "₹0 (Free Access)" : `₹${finalPrice.toLocaleString("en-IN")}`}
                    </span>
                  </div>
                </div>

                {/* Security Guarantee Box */}
                <div className="flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 p-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <BadgeCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {isFreeCourse
                      ? "Free Course: Automatic instant enrollment without payment."
                      : isFullDiscount
                      ? "100% Scholarship Verified: Automatic approval with immediate course access."
                      : "Direct Enrollment: Creates pending application for admin approval."}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Payment / Approval Confirmation View */
          <div className="p-6 sm:p-10 text-center space-y-4 overflow-y-auto">
            {generatedInvoice?.isAutoApproved || isFullDiscount || isFreeCourse ? (
              /* Auto-Approved Confirmation (100% Coupon or Free Course) */
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 shadow-md">
                  <CheckCircle2 className="h-9 w-9" />
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <Sparkles className="h-3.5 w-3.5" /> {isFreeCourse ? "Free Course · Instant Access Activated" : "100% Scholarship · Instant Access Activated"}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    Enrollment Confirmed!
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Welcome to JKS Learning, {studentName}! Your enrollment for <strong>{course.title}</strong> has been confirmed. You can now access the full course curriculum.
                  </p>
                </div>
              </>
            ) : (
              /* Normal Enrollment - Waiting for Admin Approval */
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 shadow-md ring-4 ring-amber-100/50 dark:ring-amber-900/30">
                  <Clock className="h-9 w-9 animate-pulse" />
                </div>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                    <Clock className="h-3.5 w-3.5" /> Pending Admin Approval
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    Waiting for Approval
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                    Your enrollment request for <strong>{course.title}</strong> has been submitted and is waiting for admin approval.
                  </p>
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3 max-w-md mx-auto text-left text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      Admissions Administration Notified
                    </p>
                    <p className="text-amber-800 dark:text-amber-300 leading-normal">
                      The administrator has received your enrollment request. The course content remains locked until approved. You will receive an in-app notification as soon as action is taken.
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* Generated Invoice Metadata Card */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-left text-xs space-y-2 dark:border-slate-800 dark:bg-surface-elevated/70 max-w-lg mx-auto">
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-[#2563EB] dark:text-blue-400" />
                  Application &amp; Billing Dossier
                </span>
                <span className={`font-mono font-bold ${
                  generatedInvoice?.isAutoApproved || isFullDiscount ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                }`}>
                  {generatedInvoice?.isAutoApproved || isFullDiscount ? "PAID (₹0)" : "WAITING APPROVAL"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <div>
                  <span className="font-medium text-slate-400">Application / Inv:</span>{" "}
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {generatedInvoice?.invoiceNumber || "JKS-APP-2026"}
                  </strong>
                </div>
                <div>
                  <span className="font-medium text-slate-400">Status:</span>{" "}
                  <strong className={generatedInvoice?.isAutoApproved || isFullDiscount ? "text-emerald-600 font-bold" : "text-amber-600 font-bold"}>
                    {generatedInvoice?.isAutoApproved || isFullDiscount ? "Approved / Active" : "Pending Approval"}
                  </strong>
                </div>
                <div>
                  <span className="font-medium text-slate-400">Cohort Batch:</span>{" "}
                  <strong className="text-slate-800 dark:text-slate-200 truncate block">{selectedBatch}</strong>
                </div>
                <div>
                  <span className="font-medium text-slate-400">Tuition:</span>{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {isFullDiscount ? "₹0 (100% Scholarship)" : `₹${finalPrice.toLocaleString("en-IN")}`}
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 max-w-md mx-auto">
              <Link
                href={`/dashboard/my-courses/${course.slug}`}
                onClick={onClose}
                className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <span>Continue to Course</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/my-courses"
                onClick={onClose}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-300 dark:hover:bg-surface-hover"
              >
                <span>All Courses</span>
              </Link>
              <Link
                href="/dashboard/payments"
                onClick={onClose}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-300 dark:hover:bg-surface-hover"
              >
                <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <span>Receipt</span>
              </Link>
            </div>
          </div>
        )}

        {/* Sticky Action Footer (Always Visible!) */}
        {!paymentSuccess && (
          <div className="border-t border-slate-100 bg-white/95 px-5 py-3.5 sm:px-7 sm:py-4 backdrop-blur-md dark:border-slate-800 dark:bg-surface-elevated/95 shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-baseline justify-between sm:justify-start sm:gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Net Payable:</span>
              <span className={`text-lg font-black ${isFreeCourse || isFullDiscount ? "text-emerald-600 dark:text-emerald-400" : "text-[#2563EB] dark:text-blue-400"}`}>
                {isFreeCourse ? "₹0" : `₹${finalPrice.toLocaleString("en-IN")}`}
              </span>
              <span className="text-[11px] text-slate-400 dark:text-slate-400 font-normal">
                {isFreeCourse ? "(Free Course)" : isFullDiscount ? "(100% Scholarship Applied)" : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isProcessing}
                className="hidden sm:inline-block rounded-xl px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-surface-hover cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing || isStudentOnHold || !isEmailValid || isValidatingCoupon}
                onClick={handleProcessPayment}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-lg transition-all hover:scale-[1.01] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  isFreeCourse || isFullDiscount
                    ? "bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-500/25 hover:from-emerald-700 hover:to-teal-700"
                    : "bg-gradient-to-r from-blue-600 to-indigo-600 shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700"
                }`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Submitting Request…</span>
                  </>
                ) : isStudentOnHold ? (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Account On Hold</span>
                  </>
                ) : isFreeCourse ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Confirm Free Enrollment (₹0)</span>
                  </>
                ) : isFullDiscount ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Authorize &amp; Get Instant Access</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Authorize / Enroll</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
