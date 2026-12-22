import Link from "next/link";
import { ArrowRight, GraduationCap, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/marketing/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { InteractiveHero } from "@/components/marketing/interactive-hero";
import { CourseCard } from "@/components/marketing/course-card";
import { LearningJourney } from "@/components/marketing/learning-journey";
import { CountUpStat } from "@/components/marketing/count-up-stat";
import { TestimonialWall } from "@/components/marketing/testimonial-wall";
import { VideoShowcase } from "@/components/video/video-showcase";
import { MagneticButton } from "@/components/interactions/magnetic-button";
import { CertificateVerification } from "@/components/marketing/certificate-verification";
import { Reveal } from "@/lib/motion/reveal";
import { fetchDbCourses } from "@/lib/data/courses";
import { fetchTrustStats } from "@/lib/data/success-stories-api";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const [courses, trustStats] = await Promise.all([fetchDbCourses(), fetchTrustStats()]);

  return (
    <>
      <InteractiveHero />

      {/* Trust stats. relative z-40 + solid background: the hero image drifts down while scrolling and must slide UNDER this row, never over the numbers. */}
      <section className="relative z-40 border-b border-border dark:border-slate-800/80 bg-white dark:bg-surface-secondary">
        <Reveal
          variant="stagger"
          className="mx-auto grid max-w-[1280px] grid-cols-2 gap-8 px-6 py-12 lg:grid-cols-4 lg:px-16"
        >
          {trustStats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-h1 text-primary-blue">
                <CountUpStat target={stat.value} prefix={stat.prefix} suffix={stat.suffix} />
              </div>
              <div className="mt-1 text-body-sm text-text-body">{stat.label}</div>
            </div>
          ))}
        </Reveal>
      </section>

      {/* Featured courses: 3D tilt cards; a swipe row on phones. */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="jks-mesh" />
        <div className="mx-auto max-w-[1280px] px-6 py-20 sm:py-24 lg:px-16">
          <Reveal className="mb-10 flex flex-col justify-between gap-4 sm:mb-12 sm:flex-row sm:items-end">
            <div>
              <span className="text-label text-primary-blue">SAP Programmes</span>
              <h2 className="text-h2 mt-2 text-text-heading">
                Pick your path into{" "}
                <span className="bg-gradient-to-r from-[#1E5EFF] to-violet-500 bg-clip-text text-transparent">SAP</span>
              </h2>
              <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
                ABAP on HANA, CDS, OData, Fiori and RAP, taught on real implementation scenarios.
              </p>
            </div>
            <Link
              href="/courses"
              className="group inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm font-bold text-slate-800 backdrop-blur transition-colors hover:border-blue-300 hover:text-[#1E5EFF] dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 sm:self-auto"
            >
              View all courses <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>
          {courses.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="New SAP batches are being scheduled"
              body="SAP ABAP and S/4HANA batches open for enrolment here soon. Register your interest and we will tell you as soon as one is published."
              primary={{ href: "/register-course", label: "Register interest" }}
              secondary={{ href: "/ai-mock-interview", label: "Try an AI mock interview" }}
            />
          ) : (
            <Reveal variant="stagger" className="jks-swipe">
              {courses.slice(0, 3).map((course) => (
                // Plain wrapper so GSAP's entrance transform (on this div) never
                // fights CourseCard's own Framer-Motion-controlled transform.
                <div key={course.slug} className="h-full">
                  <CourseCard course={course} />
                </div>
              ))}
            </Reveal>
          )}
        </div>
      </section>

      <LearningJourney />

      {/* Certificate verification (replaces the AI Mock Interview feature block) */}
      <CertificateVerification />

      {/* Success stories — 3D testimonial wall */}
      <section className="mx-auto max-w-[1280px] px-6 py-24 lg:px-16">
        <Reveal className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-label text-primary-blue">Success Stories</span>
            <h2 className="text-h2 mt-2 text-text-heading">Learners who made the switch</h2>
          </div>
          <Link
            href="/success-stories"
            className="text-sm font-semibold text-primary-blue hover:underline"
          >
            View all stories &rarr;
          </Link>
        </Reveal>
        <Reveal variant="scale-in">
          <TestimonialWall />
        </Reveal>
        <VideoShowcase placement="HOME" className="mt-14 !px-0" />
      </section>

      {/* Final CTA */}
      <section className="relative isolate z-10 overflow-hidden bg-[#0B1F3A]">
        <div aria-hidden className="jks-mesh opacity-90" />
        <div aria-hidden className="jks-grain" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,#000_30%,transparent_75%)]"
        />
        <Reveal variant="scale-in" className="mx-auto max-w-[1280px] px-6 py-20 text-center sm:py-24 lg:px-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-200">
            <Sparkles className="h-3.5 w-3.5" /> Next batch enrolling
          </span>
          <h2 className="mx-auto mt-5 max-w-3xl text-3xl font-black tracking-tight text-white sm:text-5xl">
            Your SAP career starts with{" "}
            <span className="bg-gradient-to-r from-sky-300 via-blue-300 to-violet-300 bg-clip-text text-transparent">one real project</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm font-medium leading-relaxed text-blue-100/80 sm:text-base">
            Learn ABAP and S/4HANA on implementation scenarios, then rehearse with AI mock interviews made for SAP consultant roles.
          </p>
          <div className="relative z-20 mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <MagneticButton>
              <Link
                href="/courses"
                className="relative z-20 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-[#0B1F3A] shadow-xl shadow-blue-500/20 transition-all hover:scale-105 active:scale-95"
              >
                Explore SAP courses <ArrowRight className="h-4 w-4" />
              </Link>
            </MagneticButton>
            <Link
              href="/ai-mock-interview"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/10"
            >
              Practise an interview
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
