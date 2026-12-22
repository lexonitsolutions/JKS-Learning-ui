import type { ResumeContent } from "@/lib/data/resume-import-api";

/** The resume builder's data: list items also carry a client-side id. */
type WithId<T> = T & { id: string };
export interface SampleResume extends Omit<ResumeContent, "experiences" | "projects" | "educations" | "certifications"> {
  experiences: WithId<ResumeContent["experiences"][number]>[];
  projects: WithId<ResumeContent["projects"][number]>[];
  educations: WithId<ResumeContent["educations"][number]>[];
  certifications: WithId<ResumeContent["certifications"][number]>[];
}

/** The made-up resume behind "Load Example". */
export const SAMPLE_RESUME_DATA: SampleResume = {
  personal: {
    fullName: "Alex Rivera",
    headline: "Full Stack Software Engineer | Cloud & Distributed Systems",
    email: "alex.rivera@example.com",
    phone: "+91 98765 43210",
    location: "Bengaluru, India",
    linkedin: "linkedin.com/in/alex-rivera-tech",
    github: "github.com/alexrivera-dev",
    portfolio: "alexrivera.dev",
    summary:
      "Results-driven Software Engineer with expertise in building scalable microservices (Java 21, Spring Boot 3, Node.js) and responsive high-traffic web applications (React 19, Next.js). Proven track record in optimizing database latencies by 38% and automating CI/CD pipelines across AWS cloud infrastructure. Certified JKS Learning Graduate.",
  },
  skills: {
    languages: "Java 21, TypeScript, JavaScript (ES6+), SQL, Python, Go",
    frameworks: "Spring Boot 3, Spring Cloud, React 19, Next.js, Node.js, Express, Tailwind CSS",
    databases: "PostgreSQL, MongoDB, Redis, Prisma, Hibernate / JPA",
    cloudDevOps: "AWS (S3, ECS, Lambda), Docker, Kubernetes, GitHub Actions, Kafka",
    coreCS: "Data Structures & Algorithms, Distributed System Design, RESTful APIs, Microservices",
  },
  experiences: [
    {
      id: "exp-1",
      role: "Full Stack Engineer",
      company: "Apex Cloud Solutions",
      location: "Bengaluru, India",
      startDate: "Jul 2024",
      endDate: "Present",
      points: [
        "Architected and deployed 6 RESTful microservices with automated Docker & GitHub Actions CI/CD pipelines.",
        "Reduced database query latency by 38% through Redis distributed caching and indexed query optimization.",
        "Integrated real-time WebSocket communication and secure OAuth2/JWT token authentication across client apps.",
      ],
    },
    {
      id: "exp-2",
      role: "Software Engineering Intern",
      company: "ZetaTech Labs",
      location: "Hyderabad, India",
      startDate: "Jan 2024",
      endDate: "Jun 2024",
      points: [
        "Developed reusable React components and client state stores that reduced frontend bundle load times by 25%.",
        "Collaborated in Agile sprints to resolve 40+ bug tickets and implement automated Jest unit test coverage.",
      ],
    },
  ],
  projects: [
    {
      id: "proj-1",
      title: "Fintech Settlement & High-Frequency Ledger",
      techStack: "Java 21, Spring Cloud, Kafka, PostgreSQL, Docker, AWS",
      liveUrl: "github.com/alexrivera/fintech-ledger",
      points: [
        "Implemented distributed saga orchestration for multi-currency transactions with zero duplicate charge states.",
        "Benchmarked under Apache JMeter: Sustained 5,000+ TPS with sub-65ms p99 response times.",
      ],
    },
    {
      id: "proj-2",
      title: "AI Technical Mock Interview & Scoring Engine",
      techStack: "Next.js 15, TypeScript, Tailwind CSS, OpenAI API, PostgreSQL",
      liveUrl: "github.com/alexrivera/ai-readiness-engine",
      points: [
        "Constructed 5-axis adaptive candidate evaluation dashboards with automated score benchmark reports.",
        "Engineered real-time speech-to-text evaluation and personalized learning track recommendation algorithms.",
      ],
    },
  ],
  educations: [
    {
      id: "edu-1",
      degree: "B.Tech in Computer Science & Engineering",
      institution: "National Institute of Technology",
      location: "Karnataka, India",
      year: "2020 - 2024",
      score: "8.92 CGPA",
    },
  ],
  certifications: [
    {
      id: "cert-1",
      title: "Full Stack Software Engineering Specialization",
      issuer: "JKS Learning (Verified ID: JKS-CERT-2026-9042)",
      year: "2025",
    },
    {
      id: "cert-2",
      title: "AWS Certified Solutions Architect – Associate",
      issuer: "Amazon Web Services",
      year: "2025",
    },
  ],
};

const same = (a?: string, b?: string) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
const skillList = (value: string) => value.split(",").map((x) => x.trim()).filter(Boolean);

const isSample = {
  experience: (x: { role: string; company: string }) =>
    SAMPLE_RESUME_DATA.experiences.some((s) => same(s.company, x.company) && same(s.role, x.role)),
  project: (x: { title: string }) => SAMPLE_RESUME_DATA.projects.some((s) => same(s.title, x.title)),
  education: (x: { degree: string; institution: string }) =>
    SAMPLE_RESUME_DATA.educations.some((s) => same(s.institution, x.institution) && same(s.degree, x.degree)),
  certification: (x: { title: string; issuer: string }) =>
    SAMPLE_RESUME_DATA.certifications.some((s) => same(s.title, x.title) && same(s.issuer, x.issuer)),
};

/**
 * True when the resume still holds details of the example person. Only details
 * nobody else would have count: a real student may also know Docker or hold the
 * same AWS certificate.
 */
export function hasSampleDetails(d: ResumeContent): boolean {
  const p = SAMPLE_RESUME_DATA.personal;
  return (
    (["fullName", "email", "phone", "linkedin", "github", "portfolio", "summary"] as const).some((k) => same(d.personal[k], p[k])) ||
    d.experiences.some(isSample.experience) ||
    d.projects.some(isSample.project)
  );
}

/** The resume without the example's details. A resume that never held the example is returned as it is. */
export function removeSampleDetails<T extends ResumeContent>(d: T): T {
  if (!hasSampleDetails(d)) return d;
  const sample = SAMPLE_RESUME_DATA;
  const personal = { ...d.personal };
  for (const k of Object.keys(personal) as (keyof typeof personal)[]) {
    if (same(personal[k], sample.personal[k])) personal[k] = "";
  }
  const skills = { ...d.skills };
  for (const k of Object.keys(skills) as (keyof typeof skills)[]) {
    const known = skillList(sample.skills[k]);
    skills[k] = skillList(skills[k]).filter((x) => !known.some((y) => same(x, y))).join(", ");
  }
  return {
    ...d,
    personal,
    skills,
    experiences: d.experiences.filter((x) => !isSample.experience(x)),
    projects: d.projects.filter((x) => !isSample.project(x)),
    educations: d.educations.filter((x) => !isSample.education(x)),
    certifications: d.certifications.filter((x) => !isSample.certification(x)),
  };
}

/** Fills whatever is empty in `d` from `saved` (the resume kept before the example was loaded). */
export function fillFrom<T extends ResumeContent>(d: T, saved: T | null): T {
  if (!saved) return d;
  const fill = <O extends object>(a: O, b: O): O =>
    Object.fromEntries(Object.entries({ ...b, ...a }).map(([k, v]) => [k, v || (b as Record<string, unknown>)[k] || ""])) as O;
  const list = <I,>(a: I[], b: I[]) => (a.length ? a : b);
  return {
    ...d,
    personal: fill(d.personal, saved.personal),
    skills: fill(d.skills, saved.skills),
    experiences: list(d.experiences, saved.experiences),
    projects: list(d.projects, saved.projects),
    educations: list(d.educations, saved.educations),
    certifications: list(d.certifications, saved.certifications),
  };
}
