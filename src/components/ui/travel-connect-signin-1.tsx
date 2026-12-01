"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from "@/lib/utils";

import {
  loginWithApi,
  registerWithApi,
  sendRegistrationOtpWithApi,
  verifyRegistrationOtpWithApi,
  performLogout,
} from "@/lib/auth/use-mock-auth";
import type { MockRole } from "@/lib/auth/mock-users";

import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { JksLogo } from "@/components/common/jks-logo";
import { useAuth, useUser } from "@clerk/nextjs";
import { useSignIn, useSignUp } from "@clerk/nextjs/legacy";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { useMockSession, logoutMockSession } from "@/lib/auth/use-mock-auth";
import { isSafeInternalPath, setPostLoginTarget } from "@/lib/auth/post-login";
import {
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Mail,
  RefreshCw,
  Sparkles,
  Lock,
  ArrowLeft,
  X,
} from "lucide-react";

export type AuthMode = "login" | "register";

type RelativeRoute = {
  start: { xRatio: number; yRatio: number; delay: number };
  end: { xRatio: number; yRatio: number; delay: number };
  color: string;
};

function DotMap({ reducedMotion = false }: { reducedMotion?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const routes: RelativeRoute[] = [
    { start: { xRatio: 0.2, yRatio: 0.25, delay: 0 }, end: { xRatio: 0.55, yRatio: 0.2, delay: 2 }, color: "#3b82f6" },
    { start: { xRatio: 0.55, yRatio: 0.2, delay: 2 }, end: { xRatio: 0.78, yRatio: 0.45, delay: 4 }, color: "#6366f1" },
    { start: { xRatio: 0.15, yRatio: 0.6, delay: 1 }, end: { xRatio: 0.45, yRatio: 0.75, delay: 3 }, color: "#2563eb" },
    { start: { xRatio: 0.8, yRatio: 0.3, delay: 0.5 }, end: { xRatio: 0.5, yRatio: 0.65, delay: 2.5 }, color: "#4f46e5" },
    { start: { xRatio: 0.35, yRatio: 0.8, delay: 1.5 }, end: { xRatio: 0.82, yRatio: 0.7, delay: 3.5 }, color: "#38bdf8" },
  ];

  // Measure container dimensions immediately on mount
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setDimensions({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
        }
      }
    };

    updateSize();

    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      const resizeObserver = new ResizeObserver((entries) => {
        if (!entries[0]) return;
        const { width, height } = entries[0].contentRect;
        if (width > 0 && height > 0) {
          setDimensions({ width: Math.floor(width), height: Math.floor(height) });
        }
      });
      resizeObserver.observe(containerRef.current);
      return () => resizeObserver.disconnect();
    } else {
      window.addEventListener("resize", updateSize);
      return () => window.removeEventListener("resize", updateSize);
    }
  }, []);

  useEffect(() => {
    if (!dimensions.width || !dimensions.height) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    canvas.width = Math.floor(dimensions.width * dpr);
    canvas.height = Math.floor(dimensions.height * dpr);

    // Generate dots grid
    const dots: { x: number; y: number; radius: number; opacity: number }[] = [];
    const gap = 16;
    const dotRadius = 1.2;

    for (let x = gap; x < dimensions.width; x += gap) {
      for (let y = gap; y < dimensions.height; y += gap) {
        const nx = x / dimensions.width;
        const ny = y / dimensions.height;
        // World / constellation clusters
        const isInCluster =
          (nx > 0.08 && nx < 0.32 && ny > 0.12 && ny < 0.45) ||
          (nx > 0.15 && nx < 0.38 && ny > 0.48 && ny < 0.88) ||
          (nx > 0.42 && nx < 0.65 && ny > 0.15 && ny < 0.48) ||
          (nx > 0.48 && nx < 0.72 && ny > 0.52 && ny < 0.82) ||
          (nx > 0.68 && nx < 0.92 && ny > 0.18 && ny < 0.55) ||
          (nx > 0.75 && nx < 0.94 && ny > 0.62 && ny < 0.85);

        if (isInCluster && Math.random() > 0.35) {
          dots.push({ x, y, radius: dotRadius, opacity: Math.random() * 0.4 + 0.2 });
        } else if (Math.random() > 0.85) {
          dots.push({ x, y, radius: dotRadius * 0.8, opacity: Math.random() * 0.15 + 0.05 });
        }
      }
    }

    let animationFrameId: number;
    let startTime = Date.now();

    function drawStatic() {
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, dimensions.width, dimensions.height);
      dots.forEach((dot) => {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(59, 130, 246, ${dot.opacity})`;
        ctx.fill();
      });
      ctx.restore();
    }

    if (reducedMotion) {
      drawStatic();
      return;
    }

    function draw() {
      if (!ctx) return;
      try {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, dimensions.width, dimensions.height);

        // Draw dots
        dots.forEach((dot) => {
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(59, 130, 246, ${dot.opacity})`;
          ctx.fill();
        });

        // Draw dynamic glowing routes
        const currentTime = (Date.now() - startTime) / 1000;
        routes.forEach((route) => {
          const startX = route.start.xRatio * dimensions.width;
          const startY = route.start.yRatio * dimensions.height;
          const endX = route.end.xRatio * dimensions.width;
          const endY = route.end.yRatio * dimensions.height;

          const elapsed = currentTime - route.start.delay;
          if (elapsed <= 0) return;

          const duration = 3.2;
          const loopTime = 6;
          const cycle = elapsed % loopTime;
          const progress = Math.min(Math.max(cycle / duration, 0), 1);

          // Route path line (subtle trail)
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.strokeStyle = "rgba(59, 130, 246, 0.12)";
          ctx.lineWidth = 1;
          ctx.stroke();

          // Active animated connecting line
          const currX = startX + (endX - startX) * progress;
          const currY = startY + (endY - startY) * progress;

          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(currX, currY);
          ctx.strokeStyle = route.color;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Start node
          ctx.beginPath();
          ctx.arc(startX, startY, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = route.color;
          ctx.fill();

          // Traveling beam head
          ctx.beginPath();
          ctx.arc(currX, currY, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#60a5fa";
          ctx.fill();

          // Outer pulse glow
          ctx.beginPath();
          ctx.arc(currX, currY, 6, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(96, 165, 250, 0.35)";
          ctx.fill();

          // Target node when reached
          if (progress >= 0.98) {
            ctx.beginPath();
            ctx.arc(endX, endY, 3, 0, Math.PI * 2);
            ctx.fillStyle = route.color;
            ctx.fill();
          }
        });

        ctx.restore();
      } catch {
        // Safe drawing error boundary
      }

      animationFrameId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [dimensions, reducedMotion]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        style={{ width: dimensions.width || "100%", height: dimensions.height || "100%" }}
        className="absolute inset-0 block pointer-events-none"
      />
    </div>
  );
}

const COPY: Record<
  AuthMode,
  { panelTitle: string; panelBody: string; heading: string; subheading: string }
> = {
  login: {
    panelTitle: "JKS Learning",
    panelBody: "Sign in to continue your learning journey and pick up where you left off.",
    heading: "Welcome back",
    subheading: "Sign in to your account",
  },
  register: {
    panelTitle: "JKS Learning",
    panelBody: "Create an account for structured courses and AI-evaluated mock interviews.",
    heading: "Create your account",
    subheading: "Start with free demo lessons on any course",
  },
};

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type LoginValues = z.infer<typeof loginSchema>;

const registerSchema = z
  .object({
    name: z.string().min(2, "Enter your full name"),
    email: z.string().email("Enter a valid email address"),
    phone: z
      .string()
      .regex(/^[0-9]{10}$/, "Please enter a valid 10-digit mobile number"),
    password: z.string().min(5, "Password must be at least 5 characters long."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
type RegisterValues = z.infer<typeof registerSchema>;
const PROVIDER_LABEL: Record<string, string> = {
  oauth_google: "Google",
  oauth_github: "GitHub",
};

type ClerkErrorLike = { clerkError: true; code: string; message: string; longMessage?: string };

function isClerkErrorLike(val: unknown): val is ClerkErrorLike {
  return (
    typeof val === "object" &&
    val !== null &&
    (val as { clerkError?: unknown }).clerkError === true &&
    typeof (val as { code?: unknown }).code === "string"
  );
}

const NETWORK_MESSAGE = "We couldn't reach the server. Please check your internet connection and try again.";

/** Clerk surfaces dropped connections as "Network error ... Failed to fetch". */
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const code = (err as { code?: unknown } | null)?.code;
  const text = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  return code === "network_error" || /network error|failed to fetch|networkerror|load failed/i.test(text);
}

function readClerkError(err: unknown, strategy: string): string {
  const provider = PROVIDER_LABEL[strategy] ?? "this provider";

  if (isNetworkError(err)) return NETWORK_MESSAGE;

  const code = isClerkErrorLike(err)
    ? err.code
    : isClerkAPIResponseError(err)
      ? (err.errors?.[0]?.code ?? "")
      : "";

  if (
    code === "oauth_provider_not_enabled" ||
    code === "strategy_invalid" ||
    code === "external_account_not_found"
  ) {
    return `${provider} sign-in is not enabled on this Clerk instance. Turn on the ${provider} SSO connection in the Clerk dashboard under User & Authentication -> SSO connections.`;
  }

  if (isClerkErrorLike(err)) {
    return err.longMessage || err.message || `Could not sign in with ${provider}.`;
  }

  if (isClerkAPIResponseError(err)) {
    const first = err.errors?.[0];
    return first?.longMessage || first?.message || `Could not sign in with ${provider}.`;
  }

  if (err instanceof Error && err.message) {
    return `Could not sign in with ${provider}: ${err.message}`;
  }

  return `Could not sign in with ${provider}. Please try again.`;
}

export function TravelConnectSignIn({ mode }: { mode: AuthMode }) {
  const searchParams = useSearchParams();
  const from = searchParams?.get("from") || "/dashboard";
  const reducedMotion = useReducedMotion();
  const copy = COPY[mode];
  const { signIn, isLoaded: isSignInLoaded } = useSignIn();
  const { isSignedIn, isLoaded: isAuthLoaded, signOut } = useAuth();
  const { user: clerkUser } = useUser();
  const session = useMockSession();
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [verifyingEmailAddress, setVerifyingEmailAddress] = useState("");

  const isBlocked = searchParams?.get("blocked") === "1" || session?.status === "BLOCKED";

  // /auth-redirect sends people back here when Google finished without a usable session.
  const oauthFailedFlag = searchParams?.get("oauth_failed") === "1";
  useEffect(() => {
    if (oauthFailedFlag) {
      setOauthError(
        "Google sign-in did not finish. If you saw a \"Verify you are human\" box, tick it and wait for the page to continue. Then try again, or use email and password."
      );
    }
  }, [oauthFailedFlag]);
  const isAuthenticated = !isBlocked && ((isAuthLoaded && isSignedIn) || !!session);
  const userEmail = clerkUser?.primaryEmailAddress?.emailAddress || session?.email || "";
  const userName = clerkUser?.fullName || clerkUser?.firstName || session?.name || "Student";

  // If blocked, purge any remaining session
  useEffect(() => {
    if (isBlocked && (isSignedIn || session)) {
      void performLogout(signOut);
    }
  }, [isBlocked, isSignedIn, session, signOut]);

  // Auto-reset loading state if the redirect does not happen within 15s.
  useEffect(() => {
    if (!oauthLoading) return;
    const timer = setTimeout(() => setOauthLoading(null), 15000);
    return () => clearTimeout(timer);
  }, [oauthLoading]);

  const handleSocialAuth = async (strategy: "oauth_google" | "oauth_github") => {
    setOauthError(null);

    // If already signed in via Clerk, go to /auth-redirect to ensure full sync
    if (isSignedIn && clerkUser) {
      const clerkEmail = (clerkUser.primaryEmailAddress?.emailAddress || "").toLowerCase();
      const isSuperAdmin = clerkEmail === "lexonitservices@gmail.com" || session?.role === "admin";
      window.location.assign(isSuperAdmin ? "/admin" : from || "/dashboard");
      return;
    }

    // Clear any stale mock session cookies before initiating real OAuth
    if (session) {
      logoutMockSession();
    }

    if (!isSignInLoaded || !signIn) {
      setOauthError("Authentication is still loading. Please try again in a moment.");
      return;
    }

    setOauthLoading(strategy);
    // Come back to the page that sent the visitor here (e.g. a course page).
    setPostLoginTarget(from);

    try {
      await signIn.authenticateWithRedirect({
        strategy,
        redirectUrl: "/sso-callback",
        redirectUrlComplete: "/auth-redirect",
      });
      // On success the browser navigates away; nothing runs after this.
    } catch (err) {
      setOauthLoading(null);
      setOauthError(readClerkError(err, strategy));
      console.error(`[SocialAuth] ${strategy} failed:`, err);
    }
  };

  const cardMotion = reducedMotion
    ? {}
    : { initial: { opacity: 0, scale: 0.95 }, animate: { opacity: 1, scale: 1 }, transition: { duration: 0.5 } };

  // If already authenticated, show friendly redirect card
  if (isAuthenticated) {
    return (
      <motion.div
        {...cardMotion}
        className="relative mx-auto flex w-full max-w-md flex-col items-center justify-center rounded-3xl bg-white dark:bg-surface-secondary p-8 text-center shadow-2xl border border-slate-100 dark:border-slate-800/80"
      >
        {/* Top-right Close / Back to Home Button */}
        <Link
          href="/"
          title="Close and return to home"
          aria-label="Close"
          className="absolute top-4 right-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-500 hover:text-slate-900 dark:bg-slate-800/90 dark:hover:bg-slate-700 dark:text-slate-400 dark:hover:text-white transition-all cursor-pointer border border-slate-200/50 dark:border-slate-700/50"
        >
          <X className="h-4 w-4" />
        </Link>

        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 mb-4">
          <CheckCircle2 className="h-8 w-8 text-[#2563EB] dark:text-blue-400" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">Already Signed In</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
          You are currently signed in as{" "}
          <span className="font-bold text-slate-800 dark:text-slate-200">{userEmail || userName}</span>.
        </p>
        <div className="mt-6 flex flex-col gap-3 w-full">
          <button
            type="button"
            onClick={() => window.location.assign(from)}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer"
          >
            Go to Dashboard <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={async () => {
              await performLogout(signOut);
            }}
            className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 py-2 transition-colors cursor-pointer"
          >
            Sign in with a different account
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      {...cardMotion}
      className="relative mx-auto flex w-full max-w-4xl flex-col md:flex-row overflow-hidden rounded-3xl bg-white dark:bg-surface-secondary shadow-2xl border border-slate-100 dark:border-slate-800/80"
    >
      {/* Top-right Close / Back to Home Button */}
      <Link
        href="/"
        title="Close and return to home"
        aria-label="Close"
        className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-500 hover:text-slate-900 dark:bg-slate-800/90 dark:hover:bg-slate-700 dark:text-slate-400 dark:hover:text-white transition-all shadow-xs backdrop-blur-xs cursor-pointer border border-slate-200/60 dark:border-slate-700/60"
      >
        <X className="h-4 w-4" />
      </Link>

      {/* Desktop Left side — animated dot map + brand */}
      <div className="relative hidden h-[620px] w-1/2 overflow-hidden border-r border-slate-100 dark:border-slate-800/80 md:block">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-indigo-50/50 to-blue-100/70 dark:from-background dark:via-surface-secondary dark:to-surface-elevated">
          <DotMap reducedMotion={reducedMotion} />

          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-8 text-center">
            <FadeIn reducedMotion={reducedMotion} delay={0.6} className="mb-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-indigo-600 shadow-xl shadow-blue-500/25">
                {isVerifyingEmail ? (
                  <ShieldCheck className="h-7 w-7 text-white" />
                ) : (
                  <ArrowRight className="h-7 w-7 text-white" />
                )}
              </div>
            </FadeIn>
            <FadeIn reducedMotion={reducedMotion} delay={0.7}>
              <h2 className="mb-2 bg-gradient-to-r from-blue-700 to-indigo-600 dark:from-blue-400 dark:to-indigo-300 bg-clip-text text-3xl font-black text-transparent">
                {isVerifyingEmail ? "Security Verification" : copy.panelTitle}
              </h2>
            </FadeIn>
            <FadeIn reducedMotion={reducedMotion} delay={0.8}>
              <p className="max-w-xs text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                {isVerifyingEmail
                  ? "Enter the 6-digit confirmation code sent to your inbox to activate your student account."
                  : copy.panelBody}
              </p>
            </FadeIn>
          </div>
        </div>
      </div>

      {/* Right side — form */}
      <div className="flex w-full flex-col justify-center bg-white dark:bg-surface-secondary p-6 sm:p-8 md:w-1/2 md:p-10">
        <FadeIn reducedMotion={reducedMotion} delay={0} y={20}>
          <div className="mb-6 flex items-center justify-between gap-2 pr-9 sm:pr-10">
            <JksLogo size="md" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/60 px-3 py-1 text-[11px] font-bold text-[#2563EB] dark:text-blue-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              {isVerifyingEmail
                ? "Security Check"
                : mode === "login"
                ? "Secure Login"
                : "New Account"}
            </span>
          </div>

          {isBlocked && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-semibold text-rose-900 shadow-sm dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200 animate-in fade-in slide-in-from-top-2 duration-300">
              <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold text-rose-800 dark:text-rose-300 text-sm">Access Denied: Account Blocked</p>
                <p className="mt-1 text-rose-700 dark:text-rose-300/90 leading-relaxed font-normal">
                  Your account has been blocked by the administrator. Login and learning portal access is disabled. Please contact <span className="font-semibold text-rose-900 dark:text-rose-200 underline">jkslearning11@gmail.com</span> for assistance.
                </p>
              </div>
            </div>
          )}

          {!isVerifyingEmail && (
            <>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{copy.heading}</h1>
              <p className="mt-1 mb-6 text-xs text-slate-500 dark:text-slate-400 font-medium">{copy.subheading}</p>

              <div className="mb-6 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={oauthLoading !== null}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-surface-elevated p-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs transition-all duration-300 hover:bg-slate-100 dark:hover:bg-surface-hover hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer disabled:opacity-60"
                  onClick={() => handleSocialAuth("oauth_google")}
                >
                  <GoogleIcon />
                  <span className="truncate">
                    {oauthLoading === "oauth_google" ? "Connecting…" : "Google"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={oauthLoading !== null}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-surface-elevated p-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs transition-all duration-300 hover:bg-slate-100 dark:hover:bg-surface-hover hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer disabled:opacity-60"
                  onClick={() => handleSocialAuth("oauth_github")}
                >
                  <GithubIcon />
                  <span className="truncate">
                    {oauthLoading === "oauth_github" ? "Connecting…" : "GitHub"}
                  </span>
                </button>
              </div>

              {oauthError && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium leading-relaxed text-red-700 dark:text-red-300"
                >
                  {oauthError}
                </p>
              )}

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-xs uppercase font-bold tracking-wider">
                  <span className="bg-white dark:bg-surface-secondary px-3 text-slate-400 dark:text-slate-400">or</span>
                </div>
              </div>
            </>
          )}

          {mode === "login" ? (
            <LoginFields />
          ) : (
            <RegisterFields
              onVerificationChange={(verifying, email) => {
                setIsVerifyingEmail(verifying);
                setVerifyingEmailAddress(email || "");
              }}
            />
          )}
        </FadeIn>
      </div>
    </motion.div>
  );
}

function FadeIn({
  children,
  reducedMotion,
  delay,
  y = -20,
  className,
}: {
  children: React.ReactNode;
  reducedMotion: boolean;
  delay: number;
  y?: number;
  className?: string;
}) {
  if (reducedMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function PasswordInput({
  id,
  visible,
  onToggle,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { visible: boolean; onToggle: () => void }) {
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        className={cn(
          "w-full rounded-md border border-gray-200 dark:border-slate-700/80 bg-gray-50 dark:bg-input-bg px-3 py-2.5 pr-10 text-sm text-gray-800 dark:text-white outline-none placeholder:text-gray-400 dark:placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500",
          className
        )}
        {...props}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
        onClick={onToggle}
        tabIndex={-1}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function SubmitButton({
  children,
  disabled,
}: {
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      whileHover={reducedMotion ? undefined : { scale: 1.01 }}
      whileTap={reducedMotion ? undefined : { scale: 0.98 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="pt-2"
    >
      <button
        type="submit"
        disabled={disabled}
        className={cn(
          "relative w-full overflow-hidden rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 py-2.5 text-sm font-medium text-white transition-all duration-300 hover:from-blue-600 hover:to-indigo-700 disabled:pointer-events-none disabled:opacity-60",
          isHovered && !reducedMotion ? "shadow-lg shadow-blue-200 dark:shadow-none" : ""
        )}
      >
        <span className="flex items-center justify-center">
          {children}
          <ArrowRight className="ml-2 h-4 w-4" />
        </span>
        {isHovered && !reducedMotion && (
          <motion.span
            initial={{ left: "-100%" }}
            animate={{ left: "100%" }}
            transition={{ duration: 1, ease: "easeInOut" }}
            className="absolute top-0 bottom-0 left-0 w-20 bg-gradient-to-r from-transparent via-white/30 to-transparent"
            style={{ filter: "blur(8px)" }}
          />
        )}
      </button>
    </motion.div>
  );
}

// Hard navigation, not router.push() — see (auth)/layout.tsx / proxy.ts:
// /login, /admin, /dashboard are force-dynamic but the client Router Cache
// can still replay a stale prefetch captured under a different auth state.
function redirectAfterLogin(role: MockRole, from: string | null) {
  if (role === "admin") {
    window.location.assign("/admin");
    return;
  }
  if (role === "instructor") {
    window.location.assign("/instructor");
    return;
  }
  if (role === "head") {
    window.location.assign("/head");
    return;
  }
  if (role === "staff") {
    window.location.assign("/staff");
    return;
  }
  window.location.assign(isSafeInternalPath(from) ? from : "/dashboard");
}

function LoginFields() {
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    const result = await loginWithApi(values.email, values.password);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    const isSuperAdmin = values.email.trim().toLowerCase() === "lexonitservices@gmail.com";
    const role: MockRole = isSuperAdmin ? "admin" : result.session.role;
    redirectAfterLogin(role, searchParams.get("from"));
  };

  return (
    <>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Email address <span className="text-blue-500">*</span>
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-input-bg px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-surface-elevated focus:ring-4 focus:ring-blue-500/15 transition-all"
            {...register("email")}
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.email.message}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Password <span className="text-blue-500">*</span>
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            visible={visible}
            onToggle={() => setVisible((v) => !v)}
            {...register("password")}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.password.message}</p>
          )}
        </div>

        {formError && (
          <p className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 leading-relaxed">
            {formError}
          </p>
        )}

        <SubmitButton disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in to Dashboard"}
        </SubmitButton>

        <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className="font-bold text-blue-600 dark:text-blue-400 hover:underline">
            Create account
          </Link>
        </p>
      </form>
    </>
  );
}

interface RegisterFieldsProps {
  onVerificationChange?: (verifying: boolean, email?: string) => void;
}

function RegisterFields({ onVerificationChange }: RegisterFieldsProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Registration OTP Verification States
  const [pendingValues, setPendingValues] = useState<RegisterValues | null>(null);
  const { isLoaded: isSignInLoaded, signIn } = useSignIn();
  const [isSignInVerification, setIsSignInVerification] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSuccessMsg, setOtpSuccessMsg] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [isResending, setIsResending] = useState(false);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const searchParams = useSearchParams();
  const from = searchParams?.get("from") || "/dashboard";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  // Auto-countdown for Resend timer
  useEffect(() => {
    if (!pendingVerification || resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [pendingVerification, resendCooldown]);

  // Auto-focus on the first OTP input when entering verification mode
  useEffect(() => {
    if (pendingVerification) {
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    }
  }, [pendingVerification]);

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);

    // Send 6-digit verification code directly to student's email via backend (Brevo)
    const result = await sendRegistrationOtpWithApi(values.email, values.name, values.phone);
    if (!result.ok) {
      setFormError(result.error || "Failed to send verification code. Please try again.");
      return;
    }

    setPendingValues(values);
    setRegisteredEmail(values.email);
    setIsSignInVerification(false);
    setPendingVerification(true);
    onVerificationChange?.(true, values.email);
    setResendCooldown(30);
    setOtp(["", "", "", "", "", ""]);
    setOtpError(null);
    setOtpSuccessMsg("We sent a 6-digit verification code to your email.");
  };

  // OTP Input handlers
  const handleOtpChange = (val: string, index: number) => {
    const cleanVal = val.replace(/\D/g, "");
    if (!cleanVal && val !== "") return;

    const newOtp = [...otp];
    newOtp[index] = cleanVal.slice(-1);
    setOtp(newOtp);

    // Auto-advance to next input if digit entered
    if (cleanVal && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace") {
      if (!otp[index] && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = "";
        setOtp(newOtp);
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const newOtp = [...otp];
    for (let i = 0; i < 6; i++) {
      newOtp[i] = pasted[i] || "";
    }
    setOtp(newOtp);

    const nextIndex = Math.min(pasted.length, 5);
    otpInputRefs.current[nextIndex]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join("");
    if (code.length !== 6) {
      setOtpError("Please enter all 6 digits of the verification code.");
      return;
    }

    setVerifying(true);
    setOtpError(null);
    setOtpSuccessMsg(null);

    try {
      if (isSignInVerification && isSignInLoaded && signIn) {
        const completeSignIn = await signIn.attemptFirstFactor({
          strategy: "email_code",
          code,
        });

        if (completeSignIn.status === "complete") {
          window.location.assign(from);
          return;
        } else {
          setOtpError("Verification incomplete. Please check your code and try again.");
          return;
        }
      }

      if (!pendingValues) {
        setOtpError("Registration session expired. Please go back and try again.");
        return;
      }

      const result = await verifyRegistrationOtpWithApi({
        name: pendingValues.name,
        email: pendingValues.email,
        phone: pendingValues.phone,
        password: pendingValues.password,
        otp: code,
      });

      if (!result.ok) {
        setOtpError(result.error || "Invalid verification code. Please check and try again.");
        return;
      }

      redirectAfterLogin("student", from);
    } catch {
      setOtpError("Could not reach the server. Please check your internet connection.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setOtpError(null);
    setOtpSuccessMsg(null);

    try {
      if (isSignInVerification && signIn) {
        const factor = signIn.supportedFirstFactors?.find((f) => f.strategy === "email_code");
        if (factor && "emailAddressId" in factor) {
          await signIn.prepareFirstFactor({ strategy: "email_code", emailAddressId: factor.emailAddressId });
          setResendCooldown(30);
          setOtpSuccessMsg("A fresh 6-digit code has been sent to your inbox!");
          return;
        }
      }

      const result = await sendRegistrationOtpWithApi(registeredEmail, pendingValues?.name, pendingValues?.phone);
      if (result.ok) {
        setResendCooldown(30);
        setOtpSuccessMsg("A fresh 6-digit code has been sent to your inbox!");
      } else {
        setOtpError(result.error || "Failed to resend verification code.");
      }
    } catch {
      setOtpError("Failed to resend verification code. Please try again in a moment.");
    } finally {
      setIsResending(false);
    }
  };

  const handleBackToRegistration = () => {
    setPendingVerification(false);
    setIsSignInVerification(false);
    setFormError(null);
    setOtpError(null);
    setOtpSuccessMsg(null);
    onVerificationChange?.(false);
  };

  // =========================================================================
  // STEP 2: SLEEK & PROFESSIONAL 6-DIGIT OTP VERIFICATION SCREEN
  // =========================================================================
  if (pendingVerification) {
    return (
      <form onSubmit={handleVerifyOtp} className="space-y-5 animate-in fade-in duration-300">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 px-3.5 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 shadow-xs">
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Step 2 of 2: Security Verification</span>
          </div>

          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Check Your Email
          </h2>

          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
            We sent a 6-digit confirmation code to:
          </p>

          <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-surface-elevated border border-slate-200 dark:border-slate-700/80 px-3 py-1.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 shadow-xs">
            <Mail className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="truncate max-w-[200px]">{registeredEmail}</span>
            <button
              type="button"
              onClick={handleBackToRegistration}
              className="ml-1 text-[11px] font-sans font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline cursor-pointer"
            >
              Change
            </button>
          </div>
        </div>

        {/* 6-Digit Interactive OTP Inputs */}
        <div className="py-2">
          <label className="block text-center text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-3">
            Enter 6-Digit Code
          </label>
          <div className="flex items-center justify-center gap-2 sm:gap-2.5">
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  otpInputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(e.target.value, index)}
                onKeyDown={(e) => handleOtpKeyDown(e, index)}
                onPaste={handleOtpPaste}
                className={`h-12 w-10 sm:h-14 sm:w-12 rounded-xl text-center font-mono text-xl sm:text-2xl font-black text-slate-900 dark:text-white outline-none transition-all duration-200 ${
                  digit
                    ? "border-2 border-blue-600 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 shadow-md shadow-blue-500/10 scale-105"
                    : "border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-input-bg focus:border-blue-600 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-surface-elevated focus:ring-4 focus:ring-blue-500/15 focus:scale-105"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Error / Success Feedback */}
        {otpError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-center text-xs font-semibold leading-relaxed text-rose-700 dark:text-rose-300 animate-in fade-in"
          >
            {otpError}
          </p>
        )}

        {otpSuccessMsg && (
          <p className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-center text-xs font-semibold leading-relaxed text-emerald-700 dark:text-emerald-300 animate-in fade-in">
            {otpSuccessMsg}
          </p>
        )}

        {/* Verify Submit Button */}
        <button
          type="submit"
          disabled={verifying || otp.join("").length !== 6}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 px-4 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {verifying ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Verifying Code…</span>
            </>
          ) : (
            <>
              <span>Verify &amp; Launch Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>

        {/* Resend Code & Back actions */}
        <div className="flex flex-col items-center gap-2 text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
          <div>
            Didn&apos;t receive the email?{" "}
            {resendCooldown > 0 ? (
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Resend in <strong className="font-mono text-blue-600 dark:text-blue-400">{resendCooldown}s</strong>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendCode}
                disabled={isResending}
                className="font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                {isResending ? (
                  <>
                    <RefreshCw className="h-3 w-3 animate-spin" /> Sending…
                  </>
                ) : (
                  "Resend code"
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleBackToRegistration}
            className="flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors pt-2 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to registration
          </button>
        </div>

        {/* Security Seal */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-400">
          <Lock className="h-3 w-3 text-slate-400 dark:text-slate-400" />
          <span>256-Bit Encrypted Security &bull; Official JKS Credentials</span>
        </div>
      </form>
    );
  }

  // =========================================================================
  // STEP 1: INITIAL REGISTRATION FORM
  // =========================================================================
  return (
    <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 space-y-1.5 animate-in fade-in">
          <p>{formError}</p>
          {formError.includes("already exists") && (
            <div className="pt-0.5">
              <Link
                href={`/login?from=${encodeURIComponent(from)}`}
                className="inline-flex items-center gap-1 font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline underline-offset-2"
              >
                Sign in to your account <ArrowRight className="h-3 w-3 inline" />
              </Link>
            </div>
          )}
        </div>
      )}

      <div>
        <label htmlFor="register-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Full name <span className="text-blue-500">*</span>
        </label>
        <input
          id="register-name"
          type="text"
          autoComplete="name"
          placeholder="e.g. Rahul Sharma"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-input-bg px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-surface-elevated focus:ring-4 focus:ring-blue-500/15 transition-all"
          {...register("name")}
        />
        {errors.name && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.name.message}</p>}
      </div>

      <div>
        <label htmlFor="register-email" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Email address <span className="text-blue-500">*</span>
        </label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-input-bg px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-surface-elevated focus:ring-4 focus:ring-blue-500/15 transition-all"
          {...register("email")}
        />
        {errors.email && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.email.message}</p>}
      </div>

      <div>
        <label htmlFor="register-phone" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Mobile number (10 Digits) <span className="text-blue-500">*</span>
        </label>
        <input
          id="register-phone"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          autoComplete="tel"
          placeholder="9876543210"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-input-bg px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-surface-elevated focus:ring-4 focus:ring-blue-500/15 transition-all font-mono"
          {...register("phone", {
            onChange: (e) => {
              e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
            },
          })}
        />
        {errors.phone && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.phone.message}</p>}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="register-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Password <span className="text-blue-500">*</span>
          </label>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-400">Min. 5 characters</span>
        </div>
        <PasswordInput
          id="register-password"
          autoComplete="new-password"
          placeholder="Enter your password (min 5 characters)"
          visible={passwordVisible}
          onToggle={() => setPasswordVisible((v) => !v)}
          {...register("password")}
        />
        {errors.password && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.password.message}</p>}
      </div>

      <div>
        <label htmlFor="register-confirm" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Confirm password <span className="text-blue-500">*</span>
        </label>
        <PasswordInput
          id="register-confirm"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          visible={confirmVisible}
          onToggle={() => setConfirmVisible((v) => !v)}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && (
          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">{errors.confirmPassword.message}</p>
        )}
      </div>

      <SubmitButton disabled={isSubmitting}>
        {isSubmitting ? "Creating account…" : "Create Student Account"}
      </SubmitButton>

      <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-blue-600 dark:text-blue-400 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24">
      <path
        fill="currentColor"
        fillOpacity=".54"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#4285F4"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#34A853"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#FBBC05"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
      <path fill="#EA4335" fillOpacity="0" d="M1 1h22v22H1z" />
    </svg>
  );
}

function GithubIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}
