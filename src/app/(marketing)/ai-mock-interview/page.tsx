import Link from "next/link";
import {
  PlayCircle,
  ListChecks,
  BrainCircuit,
  ClipboardCheck,
  TrendingUp,
  ArrowRight,
  Code2,
  Puzzle,
  Users,
  Briefcase,
  Sparkles,
  ShieldCheck,
  Zap,
  CheckCircle2,
  XCircle,
  Award,
  Star,
  Activity,
  Cpu,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VideoShowcase } from "@/components/video/video-showcase";
import { MagneticButton } from "@/components/interactions/magnetic-button";
import { TiltCard } from "@/components/interactions/tilt-card";
import { Reveal } from "@/lib/motion/reveal";
import { CountUpStat } from "@/components/marketing/count-up-stat";
import { AiMockHero } from "@/components/marketing/ai-mock-hero";
import { InterviewSimulator } from "@/components/marketing/interview-simulator";
import { InteractiveReportShowcase } from "@/components/marketing/interactive-report-showcase";
import { InterviewFaq } from "@/components/marketing/interview-faq";

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: ListChecks,
    title: "1-Click Custom Setup",
    body: "Pick your SAP role (ABAP developer, S/4HANA technical, Fiori/RAP or functional consultant), your experience level and the interview format in seconds.",
    highlight: "Zero friction onboarding",
  },
  {
    step: "02",
    icon: BrainCircuit,
    title: "Real-Time Adaptive Questioning",
    body: "Our AI listens to your response and dynamically calibrates difficulty — drilling deeper into ABAP, CDS and integration details or pivoting on gaps.",
    highlight: "Non-linear conversational AI",
  },
  {
    step: "03",
    icon: ClipboardCheck,
    title: "Instant 5-Axis Diagnostic",
    body: "Receive a comprehensive scoring vector across Technical Depth, Problem Solving, Communication, Answer Quality, and Confidence.",
    highlight: "Calibrated to top 1% standards",
  },
  {
    step: "04",
    icon: TrendingUp,
    title: "Targeted Action Roadmap",
    body: "Identified weak spots automatically convert into an actionable study checklist with direct lesson links, ready for your next retake.",
    highlight: "+34% avg score improvement",
  },
];

const INTERVIEW_TYPES = [
  {
    icon: Code2,
    label: "ABAP Technical",
    tags: ["ABAP 7.5+", "CDS Views", "OData", "RAP"],
    body: "Deep dive into modern ABAP, Open SQL on HANA, CDS modelling and RAP business objects, with live code and theory evaluation.",
    difficulty: "Adaptive Level: L3 - L6",
  },
  {
    icon: Puzzle,
    label: "S/4HANA Scenarios",
    tags: ["Enhancements & BAdIs", "Performance", "IDocs & APIs", "Migration"],
    body: "Solve real implementation scenarios: custom enhancements, slow reports on HANA, interface failures and brownfield migration decisions.",
    difficulty: "Adaptive Level: Senior - Staff",
  },
  {
    icon: Users,
    label: "Behavioral & Leadership",
    tags: ["STAR Method", "Stakeholder Alignment", "Conflict", "Impact"],
    body: "Master the behavioral dynamics recruiters look for: proactive ownership, team mentorship, and executive-level communication.",
    difficulty: "Adaptive Level: All Tiers",
  },
  {
    icon: Briefcase,
    label: "Resume & Project Panel",
    tags: ["Project History", "Object Defense", "Production Issues"],
    body: "Defend the SAP projects on your resume against panel questions, just like consulting firms' hiring rounds.",
    difficulty: "Adaptive Level: Custom Tailored",
  },
];

const STATS = [
  { label: "Mock Interviews Run", target: 22000, suffix: "+" },
  { label: "Avg. Score Improvement", target: 34, prefix: "+", suffix: "%" },
  { label: "Evaluation Latency", target: 120, suffix: "ms" },
  { label: "Candidate Offer Rate", target: 94, suffix: "%" },
];

const COMPARISON_ITEMS = [
  {
    feature: "Evaluation Speed",
    traditional: "2–4 business days via human mentors",
    jksAi: "Instantaneous (under 120ms diagnostic generation)",
  },
  {
    feature: "Question Adaptability",
    traditional: "Static scripts & generic LeetCode lists",
    jksAi: "Dynamic AI calibrates to your exact answers in real time",
  },
  {
    feature: "Scoring Objectivity",
    traditional: "Subjective interviewer bias & varying standards",
    jksAi: "Calibrated 5-axis algorithmic benchmark across 22,000+ tests",
  },
  {
    feature: "Actionable Study Plan",
    traditional: "Vague feedback ('revise your ABAP basics')",
    jksAi: "Exact timestamped modules & targeted curriculum links",
  },
  {
    feature: "Availability & Retakes",
    traditional: "Expensive per-session booking with waitlists",
    jksAi: "24/7 unlimited on-demand practice whenever you're ready",
  },
];

export default function AiMockInterviewPage() {
  return (
    <>
      {/* 1. EXACT 1:1 3D HERO SECTION MATCHING DESIGN SPEC */}
      <AiMockHero />

      {/* 2. LIVE INTERACTIVE AI MOCK INTERVIEW SIMULATOR */}
      <section className="relative py-14 sm:py-24 bg-bg-light overflow-hidden">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-16 mb-8 sm:mb-12 text-center">
          <Reveal>
            <span className="text-label text-primary-blue">Interactive Test Drive</span>
            <h2 className="text-h2 mt-2 text-text-heading">
              Experience the AI Interviewer in Action
            </h2>
            <p className="mx-auto mt-3 hidden max-w-2xl text-text-body text-sm sm:block sm:text-base">
              Select a specialized track below to see how our AI synthesizes adaptive questions,
              evaluates candidate answers, and outputs instant diagnostic scoring.
            </p>
          </Reveal>
        </div>

        <Reveal variant="scale-in">
          <InterviewSimulator />
        </Reveal>
      </section>

      {/* 3. HOW IT WORKS: CONNECTED 4-STEP TIMELINE */}
      <section className="relative mx-auto max-w-[1280px] px-6 py-14 sm:py-24 lg:px-16">
        <Reveal className="mb-8 max-w-xl sm:mb-14">
          <span className="text-label text-primary-blue">Step-by-Step Flow</span>
          <h2 className="text-h2 mt-2 text-text-heading">
            From setup to personalized roadmap in 15 minutes
          </h2>
          <p className="mt-3 hidden text-text-body text-sm sm:block sm:text-base">
            Designed to simulate realistic tier-1 company rounds without scheduling bottlenecks or interviewer bias.
          </p>
        </Reveal>

        <Reveal variant="stagger" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
          {HOW_IT_WORKS.map((item) => (
            <TiltCard
              key={item.step}
              className="relative flex flex-col justify-between rounded-2xl border border-border dark:border-slate-800/80 bg-white dark:bg-surface-secondary p-5 sm:p-7 shadow-xs hover:border-primary-blue/40 dark:hover:border-blue-500/40 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl sm:h-12 sm:w-12 bg-primary-blue/10 dark:bg-blue-950/60 text-primary-blue dark:text-blue-400">
                    <item.icon className="h-6 w-6" />
                  </div>
                  <span className="text-2xl font-bold font-mono text-primary-blue/25 dark:text-blue-400/70">{item.step}</span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-text-heading sm:mt-5 sm:text-h3">{item.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-text-body sm:mt-2.5 sm:line-clamp-none">{item.body}</p>
              </div>
              <div className="mt-6 hidden border-t border-border/60 dark:border-slate-800 pt-3 text-[11px] sm:block font-semibold text-primary-blue dark:text-blue-400">
                ✓ {item.highlight}
              </div>
            </TiltCard>
          ))}
        </Reveal>
      </section>

      {/* 4. INTERVIEW TYPES: 3D INTERACTIVE TILT CARDS */}
      <section className="relative bg-white dark:bg-surface py-14 sm:py-24 border-y border-border dark:border-slate-800/80">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-16">
          <Reveal className="mb-8 max-w-xl sm:mb-14">
            <span className="text-label text-primary-blue">Specialized Tracks</span>
            <h2 className="text-h2 mt-2 text-text-heading">
              Practice the exact format you&apos;ll face
            </h2>
            <p className="mt-3 hidden text-text-body text-sm sm:block sm:text-base">
              Calibrated for SAP roles: ABAP developers, S/4HANA technical consultants and Fiori/RAP specialists.
            </p>
          </Reveal>

          <Reveal variant="stagger" className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
            {INTERVIEW_TYPES.map((type) => (
              <TiltCard
                key={type.label}
                className="group flex w-[80%] shrink-0 snap-start flex-col justify-between rounded-2xl sm:w-auto sm:shrink border border-border dark:border-slate-800/80 bg-bg-light dark:bg-surface-secondary p-6 transition-all hover:bg-white dark:hover:bg-surface-elevated hover:border-primary-blue/40 dark:hover:border-blue-500/40 hover:shadow-lg"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-blue/10 dark:bg-blue-950/60 text-primary-blue dark:text-blue-400 group-hover:bg-primary-fill group-hover:text-white transition-colors">
                    <type.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-text-heading">{type.label}</h3>
                  <p className="mt-2 text-xs text-text-body leading-relaxed">{type.body}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {type.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-white dark:bg-surface-elevated border border-border/80 dark:border-slate-700/80 px-2 py-0.5 text-[10px] font-medium text-text-body dark:text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-3 border-t border-border/60 dark:border-slate-800 text-[11px] font-mono text-primary-blue dark:text-blue-400">
                  {type.difficulty}
                </div>
              </TiltCard>
            ))}
          </Reveal>
        </div>
      </section>

      {/* 5. INTERACTIVE SCORE REPORT SHOWCASE */}
      <section className="relative overflow-hidden bg-primary-dark py-14 sm:py-24 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 75% 30%, rgba(30,94,255,0.5), transparent 50%), radial-gradient(circle at 25% 70%, rgba(0,240,255,0.3), transparent 50%)",
          }}
        />
        <InteractiveReportShowcase />
      </section>

      {/* 6. COMPARISON MATRIX: TRADITIONAL VS JKS AI */}
      <section className="py-14 sm:py-20 lg:py-24 bg-bg-light dark:bg-background">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-16">
          <Reveal className="mb-6 sm:mb-14 text-center">
            <span className="text-label text-primary-blue">Comparative Advantage</span>
            <h2 className="text-2xl sm:text-3xl lg:text-h2 mt-2 text-text-heading font-extrabold">
              Why Candidates Prefer JKS AI Mock Interviews
            </h2>
          </Reveal>

          {/* Phones: one compact list, JKS answer first. */}
          <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800/80 dark:bg-surface-secondary md:hidden">
            {COMPARISON_ITEMS.map((item) => (
              <div key={item.feature} className="px-4 py-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{item.feature}</div>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {item.jksAi}
                </p>
                <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  Usual mock: {item.traditional}
                </p>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <Reveal variant="scale-in" className="hidden md:block overflow-hidden rounded-2xl border border-border dark:border-slate-800/80 bg-white dark:bg-surface-secondary shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border dark:border-slate-800 bg-bg-light/80 dark:bg-surface-elevated text-xs font-semibold text-text-heading uppercase tracking-wider">
                    <th className="p-5">Evaluation Feature</th>
                    <th className="p-5 text-text-body">Traditional Mock Interviews</th>
                    <th className="p-5 text-primary-blue dark:text-blue-400 bg-primary-blue/[0.04] dark:bg-blue-950/20">JKS AI Mock Interview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 dark:divide-slate-800">
                  {COMPARISON_ITEMS.map((item, idx) => (
                    <tr key={idx} className="hover:bg-bg-light/40 dark:hover:bg-surface-elevated/40 transition-colors">
                      <td className="p-5 font-semibold text-text-heading">{item.feature}</td>
                      <td className="p-5 text-text-body">
                        <div className="flex items-center gap-2">
                          <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                          <span>{item.traditional}</span>
                        </div>
                      </td>
                      <td className="p-5 font-medium text-text-heading bg-primary-blue/[0.02] dark:bg-blue-950/10">
                        <div className="flex items-center gap-2 text-primary-blue dark:text-blue-400">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{item.jksAi}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 7. STATS STRIP */}
      <section className="border-b border-border dark:border-slate-800/80 bg-white dark:bg-surface">
        <Reveal
          variant="stagger"
          className="mx-auto grid max-w-[1280px] grid-cols-2 gap-6 px-6 py-10 sm:gap-8 sm:py-16 lg:grid-cols-4 lg:px-16"
        >
          {STATS.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-h1 font-bold text-primary-blue">
                <CountUpStat target={stat.target} prefix={stat.prefix} suffix={stat.suffix} />
              </div>
              <div className="mt-1 text-sm font-medium text-text-body">{stat.label}</div>
            </div>
          ))}
        </Reveal>
      </section>

      {/* 8. INTERACTIVE FAQ ACCORDION */}
      <section className="py-14 sm:py-24 bg-white dark:bg-background">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-16">
          <Reveal className="mb-8 sm:mb-12 text-center">
            <span className="text-label text-primary-blue">Frequently Asked Questions</span>
            <h2 className="text-h2 mt-2 text-text-heading">
              Everything you need to know about AI Mock Interviews
            </h2>
          </Reveal>

          <Reveal variant="scale-in">
            <InterviewFaq />
          </Reveal>
        </div>
      </section>

      <VideoShowcase placement="AI_INTERVIEW" eyebrow="Watch" title="Interview preparation on video" className="py-16" />

      {/* 9. FINAL HIGH-CONVERTING CTA */}
      <section className="relative overflow-hidden bg-gradient-to-r from-primary-dark via-primary-fill to-primary-dark py-14 sm:py-20 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, rgba(0,240,255,0.4), transparent 70%)",
          }}
        />
        <Reveal variant="scale-in" className="relative mx-auto max-w-[1280px] px-6 text-center lg:px-16">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" /> Start Free Today
          </span>
          <h2 className="text-display mt-4 font-bold text-white">
            Discover your real technical readiness score
          </h2>
          <p className="mx-auto mt-4 hidden max-w-2xl text-base text-white/80 leading-relaxed sm:block">
            No signup friction to get started. Select your technology track and experience level,
            answer adaptive questions, and receive your comprehensive diagnostic report instantly.
          </p>
          <MagneticButton className="mt-8 inline-block">
            <Link
              href="/dashboard/ai-interview"
              className={
                cn(buttonVariants({ variant: "secondary", size: "lg" }), "border-white bg-white text-[#1E5EFF] hover:bg-blue-50 hover:text-[#1E5EFF] font-bold shadow-xl shadow-black/20")
              }
            >
              Start Your Mock Interview <ArrowRight className="h-4 w-4 ml-1" />
            </Link>
          </MagneticButton>
        </Reveal>
      </section>
    </>
  );
}
