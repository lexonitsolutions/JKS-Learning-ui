"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { AUTH_BUTTON, AUTH_CARD, AUTH_INPUT, AUTH_PAGE, AuthArtPanel, AuthField } from "@/components/ui/auth-shell";

import {
  loginWithApi,
  registerWithApi,
  sendRegistrationOtpWithApi,
  verifyRegistrationOtpWithApi,
  performLogout,
} from "@/lib/auth/use-mock-auth";
import type { MockRole } from "@/lib/auth/mock-users";

import { JksLogo } from "@/components/common/jks-logo";
import { useAuth, useUser } from "@clerk/nextjs";
import { useSignIn, useSignUp } from "@clerk/nextjs/legacy";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { useMockSession, logoutMockSession } from "@/lib/auth/use-mock-auth";
import { isSafeInternalPath, setPostLoginTarget } from "@/lib/auth/post-login";
import { CheckCircle2, ShieldAlert, RefreshCw, ArrowLeft, X, Mail, Lock, User, Phone } from "lucide-react";

export type AuthMode = "login" | "register";

const COPY: Record<AuthMode, { heading: string; subheading: string }> = {
  login: {
    heading: "Welcome back!",
    subheading: "Sign in to continue learning.",
  },
  register: {
    heading: "Create your account",
    subheading: "Start with free demo lessons on any course.",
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
  const copy = COPY[mode];
  const { signIn, isLoaded: isSignInLoaded } = useSignIn();
  const { isSignedIn, isLoaded: isAuthLoaded, signOut } = useAuth();
  const { user: clerkUser } = useUser();
  const session = useMockSession();
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  // The form waits for the artwork only on first load, not between steps.
  const [introPlayed, setIntroPlayed] = useState(false);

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

  const closeLink = (
    <Link
      href="/"
      title="Close and return to home"
      aria-label="Close"
      className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
    >
      <X className="h-4 w-4" />
    </Link>
  );

  // If already authenticated, show friendly redirect card
  if (isAuthenticated) {
    return (
      <div className={cn(AUTH_CARD, "max-w-md p-8 text-center")}>
        {closeLink}
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-primary-ink dark:bg-blue-500/15">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">You are already signed in</h2>
        <p className="mt-1.5 break-words text-sm text-slate-600 dark:text-slate-400">
          Signed in as <span className="font-semibold text-slate-900 dark:text-slate-200">{userEmail || userName}</span>
        </p>
        <button type="button" onClick={() => window.location.assign(from)} className={cn(AUTH_BUTTON, "mt-6")}>
          Go to dashboard <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={async () => {
            await performLogout(signOut);
          }}
          className="mt-3 w-full cursor-pointer py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          Sign in with a different account
        </button>
      </div>
    );
  }

  const handleVerification = (verifying: boolean) => {
    setIntroPlayed(true);
    setIsVerifyingEmail(verifying);
  };

  return (
    <div className={cn("fixed inset-0 z-20 overflow-y-auto overflow-x-hidden", AUTH_PAGE)}>
      <Link
        href="/"
        title="Close and return to home"
        aria-label="Close"
        className="absolute right-16 top-3.5 z-30 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/90 text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:text-white sm:right-[4.5rem] sm:top-5"
      >
        <X className="h-4 w-4" />
      </Link>

      <div className="flex min-h-full flex-col lg:flex-row">
        <AuthArtPanel mode={mode} />

        <div
          style={{ "--auth-base": introPlayed ? "0s" : "2s" } as React.CSSProperties}
          className="relative flex w-full flex-col px-5 pb-10 pt-6 sm:px-10 lg:order-1 lg:min-h-dvh lg:w-1/2 lg:pt-6"
        >
          <div className="auth-rise hidden self-start lg:block" style={{ "--auth-delay": "0.2s" } as React.CSSProperties}>
            <JksLogo size="md" />
          </div>

          <div className="mx-auto my-auto w-full max-w-sm lg:py-8">
            <div className="auth-stagger">
              <div className="mb-6 flex justify-center lg:hidden">
                <JksLogo size="md" />
              </div>

              {isBlocked && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <p className="font-semibold">Account blocked</p>
                    <p className="mt-1 leading-relaxed">
                      Your account has been blocked by the administrator. Login and learning portal access is disabled. Please contact <span className="font-semibold underline">jkslearning11@gmail.com</span> for assistance.
                    </p>
                  </div>
                </div>
              )}

              {searchParams?.get("expired") === "1" && !isBlocked && !isAuthenticated && (
                <p role="status" className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                  You were signed out because you have been away for a while. Sign in again to continue.
                </p>
              )}

              {!isVerifyingEmail && (
                <div className={cn("text-center", mode === "register" ? "mb-6" : "mb-8")}>
                  {mode === "register" && <Steps current={1} />}
                  <h1 className="text-3xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">{copy.heading}</h1>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{copy.subheading}</p>
                </div>
              )}
            </div>

            {mode === "login" ? <LoginFields /> : <RegisterFields onVerificationChange={handleVerification} />}

            {!isVerifyingEmail && (
              <div className="auth-rise" style={{ "--auth-delay": "calc(var(--auth-base) + 0.55s)" } as React.CSSProperties}>
                <div className="my-5 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  or
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <div className="flex justify-center gap-4">
                  {(
                    [
                      ["oauth_google", "Google", <GoogleIcon key="g" />],
                      ["oauth_github", "GitHub", <GithubIcon key="h" />],
                    ] as const
                  ).map(([strategy, label, icon]) => (
                    <button
                      key={strategy}
                      type="button"
                      disabled={oauthLoading !== null}
                      onClick={() => handleSocialAuth(strategy)}
                      aria-label={`Continue with ${label}`}
                      title={`Continue with ${label}`}
                      className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 disabled:opacity-60 dark:border-slate-700 dark:bg-white/[0.06] dark:text-white"
                    >
                      {oauthLoading === strategy ? <RefreshCw className="h-4 w-4 animate-spin" /> : icon}
                    </button>
                  ))}
                </div>

                {oauthError && (
                  <p role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-center text-xs leading-relaxed text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    {oauthError}
                  </p>
                )}

                <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
                  {mode === "login" ? "Don't have an account? " : "Already have an account? "}
                  <Link href={mode === "login" ? "/sign-up" : "/login"} className="font-semibold text-primary-ink hover:underline">
                    {mode === "login" ? "Sign up" : "Sign in"}
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Steps({ current }: { current: 1 | 2 }) {
  return (
    <div className="mb-4">
      <div className="flex justify-center gap-1.5" aria-hidden="true">
        {[1, 2].map((n) => (
          <span key={n} className={cn("h-1 w-10 rounded-full", n <= current ? "bg-primary-fill" : "bg-slate-200 dark:bg-slate-700")} />
        ))}
      </div>
      <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        Step {current} of 2 · {current === 1 ? "Your details" : "Verify your email"}
      </p>
    </div>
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
        className={cn(AUTH_INPUT, "pr-11", className)}
        {...props}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
        onClick={onToggle}
        aria-label={visible ? "Hide password" : "Show password"}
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
  return (
    <button type="submit" disabled={disabled} className={AUTH_BUTTON}>
      {children}
      <ArrowRight className="h-4 w-4" />
    </button>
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
    <form className="auth-stagger space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <AuthField id="login-email" label="Email" icon={Mail} error={errors.email?.message}>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          aria-invalid={!!errors.email}
          className={cn(AUTH_INPUT, "pl-12")}
          {...register("email")}
        />
      </AuthField>

      <div>
        <AuthField id="login-password" label="Password" icon={Lock} error={errors.password?.message}>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={!!errors.password}
            className="pl-12"
            visible={visible}
            onToggle={() => setVisible((v) => !v)}
            {...register("password")}
          />
        </AuthField>
        <div className="mt-2 flex justify-end">
          <Link href="/forgot-password" className="text-xs font-semibold text-primary-ink hover:underline">
            Forgot password?
          </Link>
        </div>
      </div>

      {formError && (
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {formError}
        </p>
      )}

      <div>
        <SubmitButton disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</SubmitButton>
      </div>
    </form>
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
    setOtpSuccessMsg(null);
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
          setOtpSuccessMsg("A new code is on its way to your inbox.");
          return;
        }
      }

      const result = await sendRegistrationOtpWithApi(registeredEmail, pendingValues?.name, pendingValues?.phone);
      if (result.ok) {
        setResendCooldown(30);
        setOtpSuccessMsg("A new code is on its way to your inbox.");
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
  // STEP 2: EMAIL VERIFICATION
  // =========================================================================
  if (pendingVerification) {
    return (
      <form onSubmit={handleVerifyOtp} className="auth-stagger">
        <button
          type="button"
          onClick={handleBackToRegistration}
          className="mb-8 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <Steps current={2} />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Check your email</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Enter the 6-digit code we sent to{" "}
          <span className="break-all font-semibold text-slate-900 dark:text-slate-200">{registeredEmail}</span>.{" "}
          <button type="button" onClick={handleBackToRegistration} className="cursor-pointer font-semibold text-primary-ink hover:underline">
            Change
          </button>
        </p>

        <fieldset className="mt-7">
          <legend className="sr-only">Verification code</legend>
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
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
                aria-label={`Digit ${index + 1}`}
                aria-invalid={!!otpError}
                onChange={(e) => handleOtpChange(e.target.value, index)}
                onKeyDown={(e) => handleOtpKeyDown(e, index)}
                onPaste={handleOtpPaste}
                className={cn(AUTH_INPUT, "h-14 min-w-0 rounded-2xl px-0 text-center text-xl font-semibold tabular-nums")}
              />
            ))}
          </div>
        </fieldset>

        {otpError && (
          <p role="alert" className="mt-3 text-sm leading-relaxed text-rose-600 dark:text-rose-400">
            {otpError}
          </p>
        )}
        {otpSuccessMsg && (
          <p role="status" className="mt-3 text-sm leading-relaxed text-emerald-700 dark:text-emerald-400">
            {otpSuccessMsg}
          </p>
        )}

        <button type="submit" disabled={verifying || otp.join("").length !== 6} className={cn(AUTH_BUTTON, "mt-6")}>
          {verifying ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" /> Verifying…
            </>
          ) : (
            "Verify email"
          )}
        </button>

        <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
          Didn&apos;t get the code?{" "}
          {resendCooldown > 0 ? (
            <span className="tabular-nums">Resend in {resendCooldown}s</span>
          ) : (
            <button
              type="button"
              onClick={handleResendCode}
              disabled={isResending}
              className="cursor-pointer font-semibold text-primary-ink hover:underline disabled:opacity-60"
            >
              {isResending ? "Sending…" : "Resend code"}
            </button>
          )}
        </p>
        <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">Check your spam folder too.</p>
      </form>
    );
  }

  // =========================================================================
  // STEP 1: INITIAL REGISTRATION FORM
  // =========================================================================
  return (
    <form className="auth-stagger space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 space-y-1.5 animate-in fade-in">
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

      <AuthField id="register-name" label="Full name" icon={User} error={errors.name?.message}>
        <input
          id="register-name"
          type="text"
          autoComplete="name"
          placeholder="e.g. Rahul Sharma"
          aria-invalid={!!errors.name}
          className={cn(AUTH_INPUT, "pl-12")}
          {...register("name")}
        />
      </AuthField>

      <AuthField id="register-email" label="Email" icon={Mail} error={errors.email?.message}>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          aria-invalid={!!errors.email}
          className={cn(AUTH_INPUT, "pl-12")}
          {...register("email")}
        />
      </AuthField>

      <AuthField id="register-phone" label="Mobile number" icon={Phone} error={errors.phone?.message}>
        <input
          id="register-phone"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          autoComplete="tel"
          placeholder="10-digit number"
          aria-invalid={!!errors.phone}
          className={cn(AUTH_INPUT, "pl-12")}
          {...register("phone", {
            onChange: (e) => {
              e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
            },
          })}
        />
      </AuthField>

      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <AuthField id="register-password" label="Password" icon={Lock} error={errors.password?.message}>
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="5+ chars"
            aria-invalid={!!errors.password}
            className="pl-12"
            visible={passwordVisible}
            onToggle={() => setPasswordVisible((v) => !v)}
            {...register("password")}
          />
        </AuthField>
        <AuthField id="register-confirm" label="Confirm" icon={Lock} error={errors.confirmPassword?.message}>
          <PasswordInput
            id="register-confirm"
            autoComplete="new-password"
            placeholder="Repeat it"
            aria-invalid={!!errors.confirmPassword}
            className="pl-12"
            visible={confirmVisible}
            onToggle={() => setConfirmVisible((v) => !v)}
            {...register("confirmPassword")}
          />
        </AuthField>
      </div>

      <div>
        <SubmitButton disabled={isSubmitting}>{isSubmitting ? "Creating account…" : "Create account"}</SubmitButton>
      </div>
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
