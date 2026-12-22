"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Fingerprint, Loader2, Lock, Search, ShieldCheck, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api/base-url";
import { JksLogo } from "@/components/common/jks-logo";
import { CertificateSignature } from "@/components/common/certificate-signature";
import { Reveal } from "@/lib/motion/reveal";

interface Verified {
  valid: true;
  verificationId: string;
  studentName: string;
  courseName: string;
  courseLevel?: string;
  issuedAt?: string;
  directorName?: string | null;
  directorRole?: string | null;
}

type Result = { state: "idle" } | { state: "checking" } | { state: "valid"; cert: Verified } | { state: "invalid"; id: string } | { state: "error" };

const SAMPLE_ID = "JKS-CERT-2026-SAPABAP-7F3A9C";
const issued = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

/**
 * Landing-page certificate check. Uses the same public endpoint as
 * /certificate/verify, which returns no email or internal ids.
 */
/** Hypotrochoid line work ("guilloche"), the security pattern on printed certificates. */
function rosette(R: number, r: number, d: number, turns: number, steps: number) {
  let path = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    path += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return path + "Z";
}
const ROSETTE_A = rosette(70, 22.5, 30, 9, 1100); // 28 loops
const ROSETTE_B = rosette(64, 36, 34, 9, 900); // 16 loops

export function CertificateVerification() {
  const [id, setId] = useState("");
  const [result, setResult] = useState<Result>({ state: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = id.trim();
    if (clean.length < 4) {
      inputRef.current?.focus();
      return;
    }
    setResult({ state: "checking" });
    try {
      const res = await apiFetch(`/certificates/verify/${encodeURIComponent(clean)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as Partial<Verified> & { valid?: boolean };
      if (data.valid && data.verificationId) setResult({ state: "valid", cert: data as Verified });
      else setResult({ state: "invalid", id: clean });
    } catch {
      setResult({ state: "error" });
    }
  };

  const cert = result.state === "valid" ? result.cert : null;

  return (
    <section
      id="verify-certificate"
      aria-labelledby="verify-certificate-heading"
      className="relative overflow-hidden border-y border-[#E5E7EB] bg-[#F5F8FF] py-20 dark:border-slate-800/80 dark:bg-surface-secondary sm:py-24"
    >
      <style>{`
        @keyframes jks-cv-draw { to { stroke-dashoffset: 0; } }
        @keyframes jks-cv-pop { 0% { transform: scale(.6); opacity: 0; } 60% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes jks-cv-scan { 0% { transform: translateY(-100%); } 100% { transform: translateY(420%); } }
        @keyframes jks-cv-ring { 0% { transform: scale(.9); opacity: .5; } 100% { transform: scale(1.5); opacity: 0; } }
        @keyframes jks-cv-spin { to { transform: rotate(360deg); } }
        @keyframes jks-cv-spin-rev { to { transform: rotate(-360deg); } }
        @keyframes jks-cv-drift-a { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(6%, 8%) scale(1.12); } }
        @keyframes jks-cv-drift-b { 0%, 100% { transform: translate(0, 0) scale(1.05); } 50% { transform: translate(-7%, -6%) scale(0.95); } }
        @keyframes jks-cv-sheen { 0% { transform: translateX(-60%) skewX(-18deg); } 100% { transform: translateX(260%) skewX(-18deg); } }
        .jks-cv-spin { animation: jks-cv-spin 90s linear infinite; }
        .jks-cv-spin-rev { animation: jks-cv-spin-rev 120s linear infinite; }
        .jks-cv-drift-a { animation: jks-cv-drift-a 18s ease-in-out infinite; }
        .jks-cv-drift-b { animation: jks-cv-drift-b 22s ease-in-out infinite; }
        .jks-cv-sheen { animation: jks-cv-sheen 9s ease-in-out infinite; }
        .jks-cv-check { stroke-dasharray: 30; stroke-dashoffset: 30; animation: jks-cv-draw .55s cubic-bezier(.65,0,.35,1) .15s forwards; }
        .jks-cv-pop { animation: jks-cv-pop .5s cubic-bezier(.3,1.4,.5,1) both; }
        .jks-cv-scan { animation: jks-cv-scan 1.2s ease-in-out infinite; }
        .jks-cv-ring { animation: jks-cv-ring 2.4s ease-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .jks-cv-check { animation: none; stroke-dashoffset: 0; }
          .jks-cv-pop, .jks-cv-scan, .jks-cv-ring, .jks-cv-spin, .jks-cv-spin-rev, .jks-cv-drift-a, .jks-cv-drift-b, .jks-cv-sheen { animation: none; }
        }
      `}</style>

      {/* Animated security background: drifting brand glows, slowly turning
          guilloche rosettes (the line work printed on certificates and
          banknotes) and a soft light sheen. CSS only; still for reduced motion. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="jks-cv-drift-a absolute -left-[10%] -top-[20%] h-[70%] w-[55%] rounded-full bg-[radial-gradient(circle,rgba(30,94,255,0.16),transparent_65%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(59,130,246,0.18),transparent_65%)]" />
        <div className="jks-cv-drift-b absolute -bottom-[25%] right-[-8%] h-[75%] w-[50%] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.14),transparent_65%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(34,211,238,0.12),transparent_65%)]" />
        <svg viewBox="-100 -100 200 200" className="jks-cv-spin absolute -left-[12%] top-1/2 h-[150%] max-h-[900px] -translate-y-1/2 text-[#1E5EFF] opacity-[0.09] dark:text-blue-400 dark:opacity-[0.1]">
          <path d={ROSETTE_A} fill="none" stroke="currentColor" strokeWidth="0.18" />
        </svg>
        <svg viewBox="-100 -100 200 200" className="jks-cv-spin-rev absolute -right-[10%] -top-[30%] h-[120%] max-h-[760px] text-[#C9A227] opacity-[0.12] dark:text-amber-300 dark:opacity-[0.07]">
          <path d={ROSETTE_B} fill="none" stroke="currentColor" strokeWidth="0.2" />
        </svg>
        <div className="jks-cv-sheen absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/[0.04]" />
      </div>

      <div className="relative mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-6 lg:grid-cols-[1.08fr_1fr] lg:gap-16 lg:px-16">
        {/* Certificate preview */}
        <Reveal variant="scale-in" className="order-2 lg:order-1">
          <CertificatePreview cert={cert} checking={result.state === "checking"} />
        </Reveal>

        {/* Verification panel */}
        <Reveal variant="fade-up" className="order-1 lg:order-2">
          <span className="inline-flex items-center gap-1.5 text-label font-bold text-primary-blue">
            <ShieldCheck className="h-3.5 w-3.5" /> Certificate Verification
          </span>
          <h2 id="verify-certificate-heading" className="text-h2 mt-2 text-text-heading">
            Verify Your Certificate
          </h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-text-body">
            Verify the authenticity of your JKS Learning certificate instantly with our secure certificate verification system.
          </p>

          <form
            onSubmit={verify}
            className="mt-7 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-[0_18px_40px_-24px_rgba(11,31,58,0.35)] dark:border-slate-700 dark:bg-surface"
          >
            <label htmlFor="cert-id" className="sr-only">Certificate ID</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Fingerprint className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E5EFF]" />
                <input
                  ref={inputRef}
                  id="cert-id"
                  value={id}
                  onChange={(e) => {
                    setId(e.target.value);
                    if (result.state === "invalid" || result.state === "error") setResult({ state: "idle" });
                  }}
                  placeholder={`Certificate ID, e.g. ${SAMPLE_ID}`}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={80}
                  aria-describedby="cert-id-help"
                  className="h-12 w-full rounded-xl border border-transparent bg-[#F5F8FF] pl-10 pr-3 font-mono text-[13px] uppercase tracking-wide text-[#222222] outline-none transition placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:text-[#696969] focus:border-[#1E5EFF] focus:bg-white focus:ring-4 focus:ring-[#1E5EFF]/10 dark:bg-slate-900 dark:text-white dark:focus:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={result.state === "checking"}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-6 text-sm font-bold text-white transition hover:bg-[#13305a] active:scale-[0.98] disabled:opacity-70 dark:bg-[#1E5EFF] dark:hover:bg-[#164ad1]"
              >
                {result.state === "checking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                {result.state === "checking" ? "Verifying…" : "Verify Certificate"}
              </button>
            </div>
          </form>
          <p id="cert-id-help" className="mt-2 pl-1 text-[12px] text-text-muted">
            The ID is printed at the bottom of every JKS Learning certificate.
          </p>

          {/* Result */}
          <div aria-live="polite" className="mt-5 min-h-[88px]">
            {result.state === "valid" ? (
              <div className="jks-cv-pop flex items-start gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <VerifiedSeal size={44} />
                <div className="min-w-0">
                  <p className="text-sm font-black text-emerald-800 dark:text-emerald-300">Authentic certificate</p>
                  <p className="mt-0.5 text-[13px] text-emerald-900/80 dark:text-emerald-200/80">
                    Issued to <b>{result.cert.studentName}</b> for <b>{result.cert.courseName}</b>
                    {result.cert.issuedAt ? ` on ${issued(result.cert.issuedAt)}` : ""}.
                  </p>
                  <Link
                    href={`/certificate/verify/${encodeURIComponent(result.cert.verificationId)}`}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    Open full verification record <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ) : result.state === "invalid" ? (
              <div className="jks-cv-pop flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="min-w-0 text-[13px] text-rose-900 dark:text-rose-200">
                  <p className="font-black">No certificate matches this ID</p>
                  <p className="mt-0.5 break-all opacity-80">
                    Check <span className="font-mono">{result.id}</span> against the certificate, or contact us if you believe it is genuine.
                  </p>
                </div>
              </div>
            ) : result.state === "error" ? (
              <div className="jks-cv-pop flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-[13px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <p>The verification service could not be reached. Please try again in a moment.</p>
              </div>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-3">
                <Trust icon={Fingerprint} title="Unique ID" body="Each certificate carries its own code." />
                <Trust icon={ShieldCheck} title="Issued by JKS" body="Checked against our own records." />
                <Trust icon={Lock} title="Private" body="Only name, course and date are shown." />
              </ul>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Trust({ icon: Icon, title, body }: { icon: typeof Lock; title: string; body: string }) {
  return (
    <li className="flex gap-2.5 sm:flex-col sm:gap-1.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#1E5EFF] ring-1 ring-[#E5E7EB] dark:bg-surface dark:ring-slate-700">
        <Icon className="h-4 w-4" />
      </span>
      <span>
        <span className="block text-[13px] font-bold text-text-heading">{title}</span>
        <span className="block text-[12px] leading-snug text-text-body">{body}</span>
      </span>
    </li>
  );
}

/** A rosette seal with a checkmark that draws itself in. */
function VerifiedSeal({ size = 64 }: { size?: number }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span className="jks-cv-ring absolute inset-0 rounded-full bg-emerald-400/40" aria-hidden />
      <svg viewBox="0 0 64 64" width={size} height={size} className="relative" aria-label="Verified">
        <path
          d="M32 2l5.6 5 7.4-1.4 3 6.9 6.9 3-1.4 7.4 5 5.6-5 5.6 1.4 7.4-6.9 3-3 6.9-7.4-1.4L32 62l-5.6-5-7.4 1.4-3-6.9-6.9-3 1.4-7.4L5.5 35.5l5-5.6-1.4-7.4 6.9-3 3-6.9 7.4 1.4z"
          className="fill-emerald-500"
        />
        <circle cx="32" cy="32" r="19" className="fill-emerald-600" />
        <path d="M23.5 32.5l6 6 11-12" fill="none" stroke="white" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" className="jks-cv-check" />
      </svg>
    </span>
  );
}

function CertificatePreview({ cert, checking }: { cert: Verified | null; checking: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[560px] [perspective:1400px]">
      {/* stacked sheets behind */}
      <div aria-hidden className="absolute inset-x-6 -bottom-3 top-4 rotate-[2.2deg] rounded-[18px] bg-white/70 shadow-sm ring-1 ring-[#E5E7EB] dark:bg-slate-800/60 dark:ring-slate-700" />
      <div aria-hidden className="absolute inset-x-3 -bottom-1.5 top-2 -rotate-[1.4deg] rounded-[18px] bg-white/85 ring-1 ring-[#E5E7EB] dark:bg-slate-800/80 dark:ring-slate-700" />

      <figure
        className="relative overflow-hidden rounded-[18px] bg-white p-2.5 shadow-[0_30px_70px_-30px_rgba(11,31,58,0.45)] ring-1 ring-[#E5E7EB] transition-transform duration-700 ease-out hover:[transform:rotateX(2deg)_rotateY(-3deg)] motion-reduce:hover:transform-none dark:ring-slate-700"
        aria-label={cert ? `Verified certificate for ${cert.studentName}` : "Sample JKS Learning certificate"}
      >
        {/* scanning beam while a check runs */}
        {checking ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[18px]">
            <div className="jks-cv-scan h-1/4 w-full bg-gradient-to-b from-transparent via-[#1E5EFF]/20 to-transparent" />
          </div>
        ) : null}

        <div className="relative rounded-[12px] border-[1.5px] border-[#0B1F3A]/80 p-1">
          <div className="relative rounded-[9px] border border-[#C9A227]/60 px-5 pb-5 pt-6 sm:px-8 sm:pb-7 sm:pt-8">
            {/* corner ornaments */}
            {["left-2 top-2", "right-2 top-2 rotate-90", "right-2 bottom-2 rotate-180", "left-2 bottom-2 -rotate-90"].map((pos) => (
              <svg key={pos} aria-hidden viewBox="0 0 24 24" className={`absolute h-5 w-5 text-[#C9A227] ${pos}`}>
                <path d="M2 14V2h12M6 10V6h4" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            ))}

            <div className="flex items-start justify-between gap-3">
              <JksLogo size="sm" href="/" variant="light" priority={false} />
              <span className="rounded-full bg-[#0B1F3A] px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-white">
                {cert ? "Verified record" : "Sample"}
              </span>
            </div>

            <p className="mt-6 text-center text-[10px] font-bold uppercase tracking-[0.32em] text-[#696969] sm:text-[11px]">Certificate of Completion</p>
            <p className="mt-2 text-center text-[11px] text-[#696969]">This is to certify that</p>
            <p className="mt-1 text-center font-serif text-2xl italic text-[#0B1F3A] sm:text-[32px] sm:leading-tight">
              {cert ? cert.studentName : "Your Name Here"}
            </p>
            <div className="mx-auto mt-2 h-px w-2/3 bg-gradient-to-r from-transparent via-[#C9A227] to-transparent" />
            <p className="mx-auto mt-3 max-w-sm text-center text-[11px] leading-relaxed text-[#222222] sm:text-xs">
              has successfully completed every module, project milestone and assessment of
            </p>
            <p className="mt-1 text-center text-sm font-black text-[#1E5EFF] sm:text-base">
              {cert ? cert.courseName : "SAP ABAP on HANA – Full Track"}
            </p>

            <div className="mt-6 flex items-end justify-between gap-3">
              <div className="min-w-0 text-left">
                <p className="text-[8px] font-bold uppercase tracking-wider text-[#696969]">Issued</p>
                <p className="text-[11px] font-bold text-[#222222]">{cert ? issued(cert.issuedAt) : "15 December 2026"}</p>
                <p className="mt-1.5 text-[8px] font-bold uppercase tracking-wider text-[#696969]">Certificate ID</p>
                <p className="max-w-[160px] truncate font-mono text-[9.5px] text-[#222222] sm:max-w-[200px]">{cert ? cert.verificationId : SAMPLE_ID}</p>
              </div>
              <div className={`transition-all duration-500 ${cert ? "scale-100 opacity-100" : "scale-90 opacity-35 grayscale"}`}>
                {cert ? <VerifiedSeal size={54} /> : <BadgeCheck className="h-12 w-12 text-[#C9A227]" />}
              </div>
              <div className="min-w-0">
                <CertificateSignature name={cert?.directorName} role={cert?.directorRole} size="sm" />
              </div>
            </div>
          </div>
        </div>
      </figure>
    </div>
  );
}
