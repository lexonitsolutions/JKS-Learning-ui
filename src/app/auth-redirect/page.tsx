"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useUser, useClerk, useAuth } from "@clerk/nextjs";
import { performLogout, logoutMockSession } from "@/lib/auth/use-mock-auth";
import { SESSION_COOKIE_NAME, encodeSession, type MockSession } from "@/lib/auth/session";
import { JksLogo } from "@/components/common/jks-logo";
import { GooglePhoneModal } from "@/components/common/google-phone-modal";
import { apiUrl } from "@/lib/api/base-url";
import { jksAnalytics } from "@/lib/analytics/jks-analytics";
import { consumePostLoginTarget } from "@/lib/auth/post-login";
import { clerkRole, readSessionCookie } from "@/lib/auth/clerk-session";
import { AlertTriangle, ArrowRight, Check, Lock, LogOut, RefreshCw } from "lucide-react";

const SESSION_CHANGE_EVENT = "jks-mock-session-change";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export default function AuthRedirectPage() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const { signOut } = useClerk();

  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [resolvedTargetUrl, setResolvedTargetUrl] = useState("/dashboard");
  const [showFallback, setShowFallback] = useState(false);

  const hasInitiatedSync = useRef(false);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => setShowFallback(true), 800);
    return () => clearTimeout(fallbackTimer);
  }, []);

  /**
   * Store the signed-in identity for the rest of the app.
   *
   * The identity comes ONLY from the live Clerk user (and the API's answer for
   * it). It must never fall back to whatever an earlier visitor left in
   * localStorage or the session cookie: that is how a brand-new Google account
   * ended up inside someone else's (or a placeholder) student workspace.
   */
  const establishRealSession = useCallback((clerkUser: any, backendUser?: any) => {
    const email = (
      clerkUser?.primaryEmailAddress?.emailAddress ||
      clerkUser?.emailAddresses?.[0]?.emailAddress ||
      ""
    ).toLowerCase().trim();
    if (!email) return null;

    const fullName =
      backendUser?.name ||
      clerkUser?.fullName ||
      [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") ||
      clerkUser?.username ||
      email.split("@")[0] ||
      "Student";

    const initials =
      clerkUser?.firstName && clerkUser?.lastName
        ? `${clerkUser.firstName[0]}${clerkUser.lastName[0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase();

    const isSuperAdmin = email === "lexonitservices@gmail.com";
    const role = clerkRole(email, readSessionCookie(), backendUser?.role);

    const userSession: MockSession = {
      email,
      name: isSuperAdmin ? "Lexon Administrator" : fullName,
      initials: isSuperAdmin ? "LX" : initials,
      role,
      phone: backendUser?.phone || undefined,
      status: backendUser?.status || "ACTIVE",
    };

    document.cookie = `${SESSION_COOKIE_NAME}=${encodeSession(userSession)}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax`;

    try {
      // Drop per-account leftovers from any previous user of this browser.
      localStorage.removeItem("jks_mock_session");
      localStorage.setItem(
        "jks_auth_user",
        JSON.stringify({
          email,
          name: userSession.name,
          role,
          status: userSession.status,
          avatar: backendUser?.avatarUrl || clerkUser?.imageUrl,
          phone: backendUser?.phone || null,
        })
      );
      if (backendUser?.avatarUrl || clerkUser?.imageUrl) {
        localStorage.setItem("jks_student_avatar_v2", backendUser?.avatarUrl || clerkUser.imageUrl);
      } else {
        localStorage.removeItem("jks_student_avatar_v2");
      }
    } catch {}

    window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
    return { email, role, target: role === "student" ? "/dashboard" : `/${role}` };
  }, []);

  /**
   * Sign-in finalisation. Runs once the Clerk user is known:
   *   1. exchange the Clerk session for the API's own session (awaited - the
   *      old code fired this and navigated away, which cancelled the request,
   *      so the API never recognised the new account),
   *   2. store that account's identity,
   *   3. go to the right workspace.
   */
  const executeSync = useCallback(async (clerkUser: any) => {
    if (hasInitiatedSync.current) return;
    hasInitiatedSync.current = true;
    setSyncStatus("syncing");
    setErrorMessage(null);

    // Show the right identity immediately; refined below with the API's answer.
    if (!establishRealSession(clerkUser)) {
      setErrorMessage("Your Google account did not return an email address.");
      setSyncStatus("error");
      return;
    }
    const email = (
      clerkUser?.primaryEmailAddress?.emailAddress ||
      clerkUser?.emailAddresses?.[0]?.emailAddress ||
      ""
    ).toLowerCase().trim();

    try {
      const token = await getToken();
      if (!token) throw new Error("No session token from Clerk.");

      const res = await fetch(apiUrl("/auth/clerk-sync"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          name: clerkUser.fullName || clerkUser.firstName || undefined,
          avatarUrl: clerkUser.imageUrl,
          clerkUserId: clerkUser.id,
        }),
        credentials: "include",
        signal: AbortSignal.timeout(15000),
      });

      if (res.status === 403) {
        await performLogout(signOut);
        window.location.replace("/login?blocked=1");
        return;
      }

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body?.message || `The server could not set up your account (${res.status}).`
        );
      }

      const data = await res.json().catch(() => ({}));
      const info = establishRealSession(clerkUser, data?.user) || { target: "/dashboard" };
      // A student who was sent here from a page that needed an account (the
      // course they wanted to enroll in) goes back to it.
      const returnTo = consumePostLoginTarget();
      if (returnTo && info.target === "/dashboard") info.target = returnTo;
      setResolvedTargetUrl(info.target);
      setSyncStatus("success");

      try {
        jksAnalytics.login("clerk_oauth");
      } catch {}

      if (data?.needsPhone) {
        setShowPhoneModal(true);
        return;
      }
      window.location.replace(info.target);
    } catch (err: any) {
      console.warn("[AuthRedirect] clerk-sync failed:", err);
      setErrorMessage(
        err?.message || "Unable to finish signing you in. Please try again."
      );
      setSyncStatus("error");
    }
  }, [getToken, signOut, establishRealSession]);

  useEffect(() => {
    // Wait for Clerk. Never guess an identity while it is still loading.
    if (!isLoaded) {
      const timer = setTimeout(() => {
        if (!hasInitiatedSync.current) {
          setErrorMessage("Sign-in is taking longer than expected. Please try again.");
          setSyncStatus("error");
        }
      }, 20000);
      return () => clearTimeout(timer);
    }

    if (!user) {
      // Right after Google sign-in (especially a brand-new account going through
      // the sign-up step) Clerk can report "loaded, no user" for a moment while
      // the session is being activated. Bouncing to /login at once is what sent
      // people back to the previous screen, so wait before giving up.
      const giveUp = setTimeout(() => {
        if (hasInitiatedSync.current) return;
        logoutMockSession();
        window.location.replace("/login?oauth_failed=1");
      }, 9000);
      return () => clearTimeout(giveUp);
    }

    void executeSync(user);
  }, [isLoaded, user, executeSync]);

  const handlePhoneSuccess = (_savedPhone: string) => {
    setShowPhoneModal(false);
    window.location.replace(resolvedTargetUrl);
  };

  const handleRetry = () => {
    hasInitiatedSync.current = false;
    if (user) void executeSync(user);
    else window.location.reload();
  };

  const handleContinueDirectly = () => {
    // Only ever continue as the account that is actually signed in.
    if (user && establishRealSession(user)) {
      window.location.replace(resolvedTargetUrl);
    } else {
      window.location.replace("/login");
    }
  };

  const userEmail =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    "";
  const userName = user?.fullName || user?.firstName || "Student";

  // 0: finding the account, 1: setting up the workspace, 2: opening the dashboard.
  const stage = syncStatus === "success" ? 2 : syncStatus === "syncing" ? 1 : 0;
  const STEPS = ["Verifying your account", "Setting up your workspace", "Opening your dashboard"];

  const outlineButton =
    "flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800/60";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F6F9FF] p-4 text-slate-900 selection:bg-blue-600 selection:text-white dark:bg-background dark:text-slate-100">
      <main
        aria-busy={syncStatus !== "error"}
        className="w-full max-w-[400px] rounded-2xl border border-slate-200 bg-white px-6 py-9 text-center shadow-xl shadow-slate-900/5 sm:px-9 dark:border-slate-800 dark:bg-surface-secondary dark:shadow-black/30"
      >
        <div className="flex justify-center">
          <JksLogo size="sm" href="" imgClassName="h-8 w-auto" />
        </div>

        {syncStatus === "error" ? (
          <div className="mt-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              We couldn&apos;t finish signing you in
            </h1>
            <p role="alert" className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {errorMessage || "Something went wrong while setting up your account. Please try again."}
            </p>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={handleRetry}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary-fill text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-colors hover:bg-primary-fill-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 dark:shadow-none"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Try again
              </button>
              <button type="button" onClick={handleContinueDirectly} className={outlineButton}>
                Continue to dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void performLogout(signOut);
                  window.location.replace("/login");
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 pt-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Back to sign in
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8">
            <div className="relative mx-auto h-14 w-14" aria-hidden="true">
              <svg viewBox="0 0 48 48" className="h-14 w-14 motion-safe:animate-spin" fill="none" strokeWidth="4">
                <circle cx="24" cy="24" r="20" className="stroke-blue-100 dark:stroke-slate-700" />
                <path d="M44 24A20 20 0 0 0 24 4" strokeLinecap="round" className="stroke-primary-fill" />
              </svg>
            </div>

            <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {stage === 2 ? "You're signed in" : "Signing you in"}
            </h1>
            <p className="mt-1.5 break-all text-sm text-slate-500 dark:text-slate-400">
              {userEmail ? `Continuing as ${userEmail}` : "Connecting your account securely"}
            </p>

            <ol className="mx-auto mt-7 max-w-[260px] space-y-3 text-left" aria-label="Progress">
              {STEPS.map((label, i) => {
                const done = i < stage;
                const current = i === stage;
                return (
                  <li key={label} aria-current={current ? "step" : undefined} className="flex items-center gap-3 text-sm">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                        done
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : current
                            ? "border-primary-fill text-primary-ink"
                            : "border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500"
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
                    </span>
                    <span
                      className={
                        done || current
                          ? "font-semibold text-slate-800 dark:text-slate-100"
                          : "text-slate-400 dark:text-slate-500"
                      }
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>

            {showFallback && stage < 2 && (
              <p className="mt-7 text-xs text-slate-400 dark:text-slate-500">
                Taking longer than usual?{" "}
                <button
                  type="button"
                  onClick={handleContinueDirectly}
                  className="cursor-pointer font-semibold text-primary-ink underline underline-offset-2 hover:opacity-80"
                >
                  Continue to dashboard
                </button>
              </p>
            )}
          </div>
        )}

        <p className="mt-8 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-5 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Secure sign-in &middot; JKS Learning
        </p>
      </main>

      {/* Professional Student Phone Onboarding Modal */}
      {showPhoneModal && (
        <GooglePhoneModal
          isOpen={showPhoneModal}
          userEmail={userEmail}
          userName={userName}
          accessToken={accessToken || undefined}
          onSuccess={handlePhoneSuccess}
        />
      )}
    </div>
  );
}
