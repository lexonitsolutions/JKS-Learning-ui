import { Reveal } from "@/lib/motion/reveal";
import { fetchDbCourses } from "@/lib/data/courses";

import { CourseCatalogGrid } from "./course-catalog-grid";
import { VideoShowcase } from "@/components/video/video-showcase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string }>;
}) {
  const { track } = await searchParams;
  const courses = await fetchDbCourses();

  return (
    <div className="relative isolate">
      <div aria-hidden className="jks-mesh" />
      <div aria-hidden className="jks-grain" />
      <div className="mx-auto max-w-[1280px] px-6 pb-16 pt-14 lg:px-16">
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1E5EFF] backdrop-blur dark:border-blue-900/60 dark:bg-slate-900/60 dark:text-blue-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1E5EFF]" /> SAP programmes
          </span>
          <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 dark:text-white sm:text-5xl">
            Learn SAP the way{" "}
            <span className="bg-gradient-to-r from-[#1E5EFF] via-indigo-500 to-violet-500 bg-clip-text text-transparent">projects run it</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Hands-on SAP ABAP and S/4HANA courses built around real implementation work. Every course includes
            free demo lessons, guided project milestones and an AI mock interview made for SAP roles.
          </p>
        </Reveal>

        <CourseCatalogGrid initialCourses={courses} track={track} />

        <VideoShowcase placement="COURSES" eyebrow="Watch" title="Hear from our learners" className="mt-20 !px-0" />
      </div>
    </div>
  );
}
