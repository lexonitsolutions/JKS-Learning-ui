"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  FileText,
  Printer,
  Sparkles,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Briefcase,
  GraduationCap,
  Award,
  Link2,
  Code2,
  Phone,
  Mail,
  MapPin,
  Eye,
  Sliders,
  RotateCcw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Globe,
  Layers,
  ArrowLeft,
  Check,
  ArrowUpDown,
  Download,
  Loader2,
  FileUp,
} from "lucide-react";

import { DashboardTopbar } from "@/components/dashboard/topbar";
import { useUser } from "@clerk/nextjs";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { fetchStudentEnrollments } from "@/lib/data/enrollments-api";
import { downloadElementAsPdf } from "@/lib/utils/pdf-download";
import { apiFetch } from "@/lib/api/base-url";
import { ResumeImportModal } from "@/components/resume/resume-import-modal";
import { SAMPLE_RESUME_DATA, fillFrom, hasSampleDetails, removeSampleDetails } from "@/lib/utils/resume-sample";
import { syncResumeProfile, type ResumeContent } from "@/lib/data/resume-import-api";
import { AiResumeAssistant } from "@/components/resume/ai-resume-assistant";
import { PointsField } from "@/components/resume/points-field";
import { useAccountResume } from "@/components/resume/use-account-resume";
import { forgetOldBrowserResume, readOldBrowserResume, type StoredResume } from "@/lib/data/resume-store-api";
import { planPages } from "@/lib/utils/resume-pages";

export function extractLinkedInHandle(rawUrl: string): string {
  if (!rawUrl) return "";
  let clean = rawUrl.trim();
  clean = clean.replace(/^(?:linkedin|linked-in)\s*:\s*/i, "");
  // Repeatedly strip any domain or path prefixes if duplicated
  while (/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/?(?:in\/)?/i.test(clean)) {
    const stripped = clean.replace(/^(?:https?:\/\/)?(?:www\.)?linkedin\.com\/?(?:in\/)?/i, "");
    if (stripped === clean) break;
    clean = stripped;
  }
  clean = clean.replace(/^\/?in\//i, "");
  clean = clean.split(/[?#]/)[0].replace(/\/+$/, "");
  return clean;
}

export function normalizeLinkedInUrl(rawUrl: string): string {
  const handle = extractLinkedInHandle(rawUrl);
  return handle ? `https://www.linkedin.com/in/${handle}` : "";
}

export function formatLinkedInDisplay(rawUrl: string): string {
  const handle = extractLinkedInHandle(rawUrl);
  return handle ? `linkedin.com/in/${handle}` : "LinkedIn";
}

export function extractGithubHandle(rawUrl: string): string {
  if (!rawUrl) return "";
  let clean = rawUrl.trim();
  clean = clean.replace(/^(?:github)\s*:\s*/i, "");
  while (/(?:https?:\/\/)?(?:www\.)?github\.com\/?/i.test(clean)) {
    const stripped = clean.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\/?/i, "");
    if (stripped === clean) break;
    clean = stripped;
  }
  clean = clean.split(/[?#]/)[0].replace(/\/+$/, "");
  return clean;
}

export function normalizeGithubUrl(rawUrl: string): string {
  const handle = extractGithubHandle(rawUrl);
  return handle ? `https://github.com/${handle}` : "";
}

export function formatGithubDisplay(rawUrl: string): string {
  const handle = extractGithubHandle(rawUrl);
  return handle ? `github.com/${handle}` : "GitHub";
}

export function normalizeWebUrl(rawUrl: string): string {
  if (!rawUrl) return "";
  let clean = rawUrl.trim();
  clean = clean.replace(/^(?:website|portfolio)\s*:\s*/i, "");
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

export function formatWebDisplay(rawUrl: string): string {
  if (!rawUrl) return "";
  let clean = rawUrl.trim();
  clean = clean.replace(/^(?:website|portfolio)\s*:\s*/i, "");
  clean = clean.replace(/^https?:\/\/(?:www\.)?/i, "").split(/[?#]/)[0].replace(/\/+$/, "");
  return clean || rawUrl;
}

interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  points: string[];
}

interface ProjectItem {
  id: string;
  title: string;
  techStack: string;
  liveUrl?: string;
  points: string[];
}

interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  location?: string;
  year: string;
  score: string;
}

interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
}

interface ResumeData {
  personal: {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    github: string;
    portfolio: string;
    summary: string;
    /** "4+ years" */
    totalExperience?: string;
  };
  skills: {
    languages: string;
    frameworks: string;
    databases: string;
    cloudDevOps: string;
    coreCS: string;
  };
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  educations: EducationItem[];
  certifications: CertificationItem[];
}

export type ResumeSectionId =
  | "summary"
  | "skills"
  | "experience"
  | "projects"
  | "education"
  | "certifications";

export const DEFAULT_SECTION_ORDER: ResumeSectionId[] = [
  "summary",
  "skills",
  "experience",
  "projects",
  "education",
  "certifications",
];

export const SECTION_DISPLAY_NAMES: Record<ResumeSectionId, string> = {
  summary: "Professional Summary",
  skills: "Technical Expertise",
  experience: "Work Experience",
  projects: "Key Projects & Architectures",
  education: "Education",
  certifications: "Verified Credentials",
};

type TemplateId = "modern" | "minimalist" | "executive";

const EMPTY_RESUME: ResumeData = {
  personal: {
    fullName: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
    summary: "",
    totalExperience: "",
  },
  skills: { languages: "", frameworks: "", databases: "", cloudDevOps: "", coreCS: "" },
  experiences: [],
  projects: [],
  educations: [],
  certifications: [],
};

/** The student's own details: no example data, plus what they had before loading it. */
function ownDetails(d: ResumeData, own: ResumeData | null): ResumeData {
  return hasSampleDetails(d) ? fillFrom(removeSampleDetails(d), own) : d;
}

/** Every section once: the student's order first, then any that are missing. */
const fullOrder = (order: string[]): ResumeSectionId[] => [
  ...DEFAULT_SECTION_ORDER.filter((s) => order.includes(s)).sort((a, b) => order.indexOf(a) - order.indexOf(b)),
  ...DEFAULT_SECTION_ORDER.filter((s) => !order.includes(s)),
];

/** "4+ years" reads as "4+ years of experience" on the resume. */
const experienceLine = (value?: string) => {
  const v = (value ?? "").trim();
  return !v || /exp/i.test(v) ? v : `${v} of experience`;
};

/** The builder's data without its client-side item ids (what the API understands). */
function toContent(d: ResumeData): ResumeContent {
  return {
    personal: d.personal,
    skills: d.skills,
    experiences: d.experiences.map(({ id: _id, ...rest }) => rest),
    projects: d.projects.map(({ id: _id, ...rest }) => rest),
    educations: d.educations.map(({ id: _id, ...rest }) => rest),
    certifications: d.certifications.map(({ id: _id, ...rest }) => rest),
  };
}

/** Applies API content back onto the builder, keeping the ids of items that were already there. */
function fromContent(prev: ResumeData, c: ResumeContent): ResumeData {
  const stamp = Date.now();
  const withIds = <T, E extends { id: string }>(items: T[] | undefined, existing: E[] | undefined, prefix: string) =>
    (items || []).map((item, i) => ({ ...item, id: existing?.[i]?.id ?? `${prefix}-${stamp}-${i}` }));
  return {
    ...prev,
    personal: {
      ...prev.personal,
      ...(c?.personal || {}),
    },
    skills: {
      ...prev.skills,
      ...(c?.skills || {}),
    },
    experiences: withIds(c?.experiences, prev?.experiences, "exp-sync"),
    projects: withIds(c?.projects, prev?.projects, "proj-sync"),
    educations: withIds(c?.educations, prev?.educations, "edu-sync"),
    certifications: withIds(c?.certifications, prev?.certifications, "cert-sync"),
  };
}

export default function ResumeBuilderPage() {
  const { user: clerkUser } = useUser();
  const mockSession = useMockSession();

  const [template, setTemplateState] = useState<TemplateId>("modern");
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  // Zoom settings: support custom percentage (e.g. 70%, 100%, 85%) and fit mode
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [zoomInputVal, setZoomInputVal] = useState<string>("100");
  const [isFitMode, setIsFitMode] = useState<boolean>(false);
  // Dynamic A4 fit-to-screen scale & dimensions measurement
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState<number>(0.72);
  const [sheetHeight, setSheetHeight] = useState<number>(1123);
  /** Where each further page begins, in sheet pixels. */
  const [pageStarts, setPageStarts] = useState<number[]>([]);
  const activeScale = isFitMode ? fitScale : Math.min(2.0, Math.max(0.3, zoomPercent / 100));

  // Section collapse states for clean mobile/desktop accordion
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    personal: true,
    skills: true,
    experience: true,
    projects: true,
    education: true,
    certifications: true,
  });

  const toggleSection = (sec: string) => {
    setOpenSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  // Main Resume State
  const [resumeData, setResumeData] = useState<ResumeData>(EMPTY_RESUME);

  const [sectionOrder, setSectionOrder] = useState<ResumeSectionId[]>(DEFAULT_SECTION_ORDER);

  // Always the latest values, for saving from callbacks.
  const layoutRef = useRef<{ template: TemplateId; sectionOrder: ResumeSectionId[] }>({
    template: "modern",
    sectionOrder: DEFAULT_SECTION_ORDER,
  });
  /** The student's own resume, kept while the example is on screen. */
  const ownRef = useRef<ResumeData | null>(null);
  const resumeRef = useRef<ResumeData>(resumeData);

  const showStored = useCallback((stored: StoredResume) => {
    const next = fromContent(EMPTY_RESUME, stored.resume);
    const layout = {
      template: (["modern", "minimalist", "executive"].includes(stored.template) ? stored.template : "modern") as TemplateId,
      sectionOrder: fullOrder(stored.sectionOrder),
    };
    layoutRef.current = layout;
    resumeRef.current = next;
    ownRef.current = next;
    setResumeData(next);
    setTemplateState(layout.template);
    setSectionOrder(layout.sectionOrder);
  }, []);
  const { status: saveStatus, load: loadAccountResume, queue: queueSave, discard: discardSave } = useAccountResume(
    useCallback(
      (stored: StoredResume) => {
        if (!hasSampleDetails(resumeRef.current)) showStored(stored);
      },
      [showStored],
    ),
  );

  /** Saves to the student's account. The example is never saved. */
  const saveToAccount = useCallback(
    (data: ResumeData) => {
      resumeRef.current = data;
      if (hasSampleDetails(data)) {
        discardSave();
        return;
      }
      ownRef.current = data;
      queueSave({ resume: toContent(data), ...layoutRef.current });
    },
    [queueSave, discardSave],
  );

  const changeLayout = (change: Partial<{ template: TemplateId; sectionOrder: ResumeSectionId[] }>) => {
    layoutRef.current = { ...layoutRef.current, ...change };
    setTemplateState(layoutRef.current.template);
    setSectionOrder(layoutRef.current.sectionOrder);
    // Also while the example is shown: the choice belongs to the student's own resume.
    const own = hasSampleDetails(resumeRef.current) ? ownRef.current : resumeRef.current;
    if (own) queueSave({ resume: toContent(own), ...layoutRef.current });
  };

  const moveSection = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [item] = next.splice(idx, 1);
    next.splice(targetIdx, 0, item);
    changeLayout({ sectionOrder: next });
  };

  const handleResetSectionOrder = () => changeLayout({ sectionOrder: DEFAULT_SECTION_ORDER });

  // Dynamically compute the exact fit scale factor so A4 (794px) fits seamlessly
  // without any clipping, horizontal scrollbars, or shaking in "fit" mode
  const lastScaleRef = useRef<number>(0.72);
  const lastHeightRef = useRef<number>(1123);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    const updateDimensions = () => {
      if (previewContainerRef.current) {
        const containerWidth = previewContainerRef.current.clientWidth;
        // Available width accounting for 32px safe horizontal breathing room (16px each side)
        const availableWidth = Math.max(280, containerWidth - 32);
        const calculated = Math.min(1, Math.max(0.35, availableWidth / 794));
        const rounded = Number(calculated.toFixed(3));

        // Hysteresis threshold: Ignore micro-fluctuations (e.g. scrollbar toggle of 15-17px = ~0.02)
        if (Math.abs(rounded - lastScaleRef.current) >= 0.015) {
          lastScaleRef.current = rounded;
          setFitScale(rounded);
        }
      }
      if (sheetRef.current) {
        const actualH = sheetRef.current.scrollHeight || sheetRef.current.offsetHeight;
        if (actualH > 0 && Math.abs(actualH - lastHeightRef.current) > 10) {
          lastHeightRef.current = actualH;
          setSheetHeight(actualH);
        }
        const starts = planPages(sheetRef.current)
          .slice(1)
          .map((p) => Math.round(p.start));
        setPageStarts((prev) => (prev.join() === starts.join() ? prev : starts));
      }
    };

    const handleThrottledResize = () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        updateDimensions();
      });
    };

    // Run initial measurement
    updateDimensions();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => handleThrottledResize())
        : null;

    if (resizeObserver && previewContainerRef.current) {
      resizeObserver.observe(previewContainerRef.current);
    }

    window.addEventListener("resize", handleThrottledResize);

    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener("resize", handleThrottledResize);
    };
  }, [resumeData, template, sectionOrder, mobileTab]);

  // Keeps the latest resume available to callbacks without re-creating them on every keystroke.
  useEffect(() => {
    resumeRef.current = resumeData;
  });

  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  // Sync from the student's real account: name, email, phone, issued certificates,
  // approved course completions and declared technologies. Nothing is guessed or
  // made up. The student's own details are kept; the example's are removed.
  const handleAutoFillFromProfile = useCallback(async (): Promise<{ next: ResumeData; error: string | null }> => {
    const own = ownDetails(resumeRef.current, ownRef.current);
    let next: ResumeData;
    let error: string | null = null;
    try {
      const { merged } = await syncResumeProfile(toContent(own));
      next = fromContent(own, merged);
    } catch (e) {
      // The API is unreachable: fall back to the sign-in details only.
      error = e instanceof Error ? e.message : "Could not reach your profile.";
      next = {
        ...own,
        personal: {
          ...own.personal,
          fullName: own.personal.fullName || clerkUser?.fullName || mockSession?.name || "",
          email: own.personal.email || clerkUser?.primaryEmailAddress?.emailAddress || mockSession?.email || "",
          phone: own.personal.phone || clerkUser?.primaryPhoneNumber?.phoneNumber || (mockSession as any)?.phone || "",
        },
      };
    }
    setResumeData(next);
    saveToAccount(next);
    return { next, error };
  }, [clerkUser, mockSession, saveToAccount]);

  const handleSyncClick = async () => {
    if (syncing) return;
    setSyncing(true);
    setNotice(null);
    const before = JSON.stringify(toContent(resumeRef.current));
    const { next, error } = await handleAutoFillFromProfile();
    setSyncing(false);
    if (error) {
      setNotice({ tone: "error", text: `Your profile could not be synced. ${error} Please try again.` });
      return;
    }
    setNotice({
      tone: "ok",
      text:
        JSON.stringify(toContent(next)) !== before
          ? "Your resume is updated from your profile. Certificates and completed courses are added once they are approved."
          : "Your resume already has everything from your profile. New certificates and completed courses are added here once they are approved.",
    });
  };

  /** A resume an older version left in this browser that may belong to someone else. */
  const [oldResume, setOldResume] = useState<ReturnType<typeof readOldBrowserResume>>(null);

  const adoptOldResume = useCallback(
    (old: NonNullable<ReturnType<typeof readOldBrowserResume>>) => {
      const own = fillFrom(removeSampleDetails(old.resume), old.before && removeSampleDetails(old.before));
      const stored: StoredResume = { resume: own, template: layoutRef.current.template, sectionOrder: fullOrder(old.sectionOrder) };
      showStored(stored);
      queueSave(stored);
      forgetOldBrowserResume();
      setOldResume(null);
    },
    [showStored, queueSave],
  );

  const loadFromAccount = useCallback(async () => {
    const loaded = await loadAccountResume();
    if (!loaded) return;
    if (loaded.unsaved) {
      showStored(loaded.unsaved);
      queueSave({ resume: loaded.unsaved.resume, template: loaded.unsaved.template, sectionOrder: loaded.unsaved.sectionOrder });
      return;
    }
    if (loaded.saved) {
      showStored(loaded.saved);
      return;
    }
    // First visit since resumes moved to the account.
    const old = readOldBrowserResume();
    if (old) {
      const own = fillFrom(removeSampleDetails(old.resume), old.before && removeSampleDetails(old.before)).personal;
      const same = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
      if (same(own.email ?? "", loaded.account.email) || same(own.fullName ?? "", loaded.account.name)) {
        adoptOldResume(old);
        return;
      }
      if (own.fullName?.trim()) setOldResume(old);
    }
    await handleAutoFillFromProfile();
  }, [loadAccountResume, showStored, queueSave, adoptOldResume, handleAutoFillFromProfile]);

  const initialLoadDone = useRef(false);
  useEffect(() => {
    if (initialLoadDone.current) return;
    initialLoadDone.current = true;
    void loadFromAccount();
  }, [loadFromAccount]);

  const updatePersonal = (field: keyof ResumeData["personal"], value: string) => {
    setResumeData((prev) => {
      const updated = { ...prev, personal: { ...prev.personal, [field]: value } };
      saveToAccount(updated);
      return updated;
    });
  };

  // Technologies + level the student entered in AI Mock Interview (saved on their account).
  const [profileTech, setProfileTech] = useState<{ technologies: string[]; level: string | null }>({
    technologies: [],
    level: null,
  });
  useEffect(() => {
    let cancelled = false;
    apiFetch("/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const u = d?.user;
        if (!cancelled && u) {
          setProfileTech({
            technologies: Array.isArray(u.technologies) ? u.technologies : [],
            level: typeof u.experienceLevel === "string" ? u.experienceLevel : null,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const importProfileTech = () => {
    setResumeData((prev) => {
      const existing = prev.skills.languages
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const merged = [...existing];
      for (const t of profileTech.technologies) {
        if (!merged.some((m) => m.toLowerCase() === t.toLowerCase())) merged.push(t);
      }
      const headline =
        prev.personal.headline?.trim() ||
        `${profileTech.level ? `${profileTech.level} ` : ""}${profileTech.technologies.slice(0, 3).join(" / ")} Developer`.trim();
      const updated = {
        ...prev,
        personal: { ...prev.personal, headline },
        skills: { ...prev.skills, languages: merged.join(", ") },
      };
      saveToAccount(updated);
      return updated;
    });
  };

  const updateSkills = (field: keyof ResumeData["skills"], value: string) => {
    setResumeData((prev) => {
      const updated = { ...prev, skills: { ...prev.skills, [field]: value } };
      saveToAccount(updated);
      return updated;
    });
  };

  // Experience handlers
  const addExperience = () => {
    const newItem: ExperienceItem = {
      id: `exp-${Date.now()}`,
      role: "",
      company: "",
      location: "",
      startDate: "",
      endDate: "Present",
      points: [""],
    };
    setResumeData((prev) => {
      const updated = { ...prev, experiences: [...prev.experiences, newItem] };
      saveToAccount(updated);
      return updated;
    });
  };

  const updateExperience = (id: string, field: keyof ExperienceItem, value: any) => {
    setResumeData((prev) => {
      const updated = {
        ...prev,
        experiences: prev.experiences.map((exp) => (exp.id === id ? { ...exp, [field]: value } : exp)),
      };
      saveToAccount(updated);
      return updated;
    });
  };

  const removeExperience = (id: string) => {
    setResumeData((prev) => {
      const updated = { ...prev, experiences: prev.experiences.filter((exp) => exp.id !== id) };
      saveToAccount(updated);
      return updated;
    });
  };

  // Project handlers
  const addProject = () => {
    const newItem: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: "",
      techStack: "",
      liveUrl: "",
      points: [""],
    };
    setResumeData((prev) => {
      const updated = { ...prev, projects: [...prev.projects, newItem] };
      saveToAccount(updated);
      return updated;
    });
  };

  const updateProject = (id: string, field: keyof ProjectItem, value: any) => {
    setResumeData((prev) => {
      const updated = {
        ...prev,
        projects: prev.projects.map((proj) => (proj.id === id ? { ...proj, [field]: value } : proj)),
      };
      saveToAccount(updated);
      return updated;
    });
  };

  const removeProject = (id: string) => {
    setResumeData((prev) => {
      const updated = { ...prev, projects: prev.projects.filter((p) => p.id !== id) };
      saveToAccount(updated);
      return updated;
    });
  };

  // Education handlers
  const addEducation = () => {
    const newItem: EducationItem = {
      id: `edu-${Date.now()}`,
      degree: "",
      institution: "",
      location: "",
      year: "",
      score: "",
    };
    setResumeData((prev) => {
      const updated = { ...prev, educations: [...prev.educations, newItem] };
      saveToAccount(updated);
      return updated;
    });
  };

  const updateEducation = (id: string, field: keyof EducationItem, value: string) => {
    setResumeData((prev) => {
      const updated = {
        ...prev,
        educations: prev.educations.map((edu) => (edu.id === id ? { ...edu, [field]: value } : edu)),
      };
      saveToAccount(updated);
      return updated;
    });
  };

  const removeEducation = (id: string) => {
    setResumeData((prev) => {
      const updated = { ...prev, educations: prev.educations.filter((e) => e.id !== id) };
      saveToAccount(updated);
      return updated;
    });
  };

  // Certification handlers
  const addCertification = () => {
    const newItem: CertificationItem = {
      id: `cert-${Date.now()}`,
      title: "",
      issuer: "",
      year: "",
    };
    setResumeData((prev) => {
      const updated = { ...prev, certifications: [...prev.certifications, newItem] };
      saveToAccount(updated);
      return updated;
    });
  };

  const updateCertification = (id: string, field: keyof CertificationItem, value: string) => {
    setResumeData((prev) => {
      const updated = {
        ...prev,
        certifications: prev.certifications.map((c) => (c.id === id ? { ...c, [field]: value } : c)),
      };
      saveToAccount(updated);
      return updated;
    });
  };

  const removeCertification = (id: string) => {
    setResumeData((prev) => {
      const updated = { ...prev, certifications: prev.certifications.filter((c) => c.id !== id) };
      saveToAccount(updated);
      return updated;
    });
  };

  // AI resume review
  const [aiOpen, setAiOpen] = useState(false);

  // Upload an existing resume and merge it with real profile data
  const [importOpen, setImportOpen] = useState(false);
  /** The student's own details, taken when the upload window opens. */
  const [importBase, setImportBase] = useState<ResumeData | null>(null);
  const openImport = () => {
    setImportBase(ownDetails(resumeData, ownRef.current));
    setImportOpen(true);
  };
  const showsSample = hasSampleDetails(resumeData);
  const years = parseFloat(resumeData.personal.totalExperience?.match(/([\d.]+)\s*\+?\s*y/i)?.[1] ?? "0");
  const currentContent: ResumeContent = toContent((importOpen && importBase) || resumeData);
  const applyImportedResume = (content: ResumeContent) => {
    setResumeData((prev) => {
      const updated = fromContent(prev, content);
      saveToAccount(updated);
      return updated;
    });
    setNotice(null);
  };
  // Contact details are never needed for scoring, so they are not sent.
  const aiResumePayload = {
    headline: resumeData.personal.headline,
    summary: resumeData.personal.summary,
    skills: resumeData.skills,
    experiences: resumeData.experiences.map((e) => ({ role: e.role, company: e.company, points: e.points })),
    projects: resumeData.projects.map((p) => ({ title: p.title, techStack: p.techStack, points: p.points })),
    educations: resumeData.educations.map((e) => ({ degree: e.degree, institution: e.institution })),
    certifications: resumeData.certifications.map((c) => ({ title: c.title, issuer: c.issuer })),
  };
  const applyAiBullet = (original: string, enhanced: string): boolean => {
    // Worked out from the current resume (not inside a state updater, which
    // React may run later or twice), so the result is reliable.
    const needle = original.trim();
    let found = false;
    const swap = (points: string[]) =>
      points.map((pt) => {
        if (!found && pt.trim() === needle) {
          found = true;
          return enhanced;
        }
        return pt;
      });
    const updated = {
      ...resumeData,
      experiences: resumeData.experiences.map((e) => ({ ...e, points: swap(e.points) })),
      projects: resumeData.projects.map((p) => ({ ...p, points: swap(p.points) })),
    };
    if (!found) return false;
    setResumeData(updated);
    saveToAccount(updated);
    return true;
  };

  // Load Sample Data
  const handleLoadSample = () => {
    // Keep the student's own resume, so the example can be removed again.
    if (!hasSampleDetails(resumeData)) ownRef.current = resumeData;
    setNotice(null);
    setResumeData(SAMPLE_RESUME_DATA);
    saveToAccount(SAMPLE_RESUME_DATA);
  };

  const handleRemoveSample = () => {
    // The sync removes the example, brings back the student's own resume and fills the gaps.
    void handleSyncClick();
  };

  // Clear Form
  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to clear all resume fields?")) {
      const emptyData: ResumeData = {
        ...EMPTY_RESUME,
        personal: {
          ...EMPTY_RESUME.personal,
          fullName: clerkUser?.fullName || mockSession?.name || "",
          email: clerkUser?.primaryEmailAddress?.emailAddress || mockSession?.email || "",
        },
      };
      setResumeData(emptyData);
      saveToAccount(emptyData);
    }
  };

  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    // Ensure mobile view switches to preview so the resume sheet is mounted and rendered
    setMobileTab("preview");

    // Temporarily switch zoom to 100% so html2canvas renders the unscaled element cleanly at 1:1
    const prevFit = isFitMode;
    const prevZoom = zoomPercent;
    if (isFitMode || zoomPercent !== 100) {
      setIsFitMode(false);
      setZoomPercent(100);
      setZoomInputVal("100");
    }

    // Allow DOM to settle if tab changed or zoom changed
    await new Promise((resolve) => setTimeout(resolve, 150));

    const sheetEl = document.getElementById("printable-resume-sheet");
    if (!sheetEl || isExportingPdf) {
      if (prevFit || prevZoom !== 100) {
        setIsFitMode(prevFit);
        setZoomPercent(prevZoom);
        setZoomInputVal(String(prevZoom));
      }
      return;
    }

    setIsExportingPdf(true);
    try {
      const cleanName = resumeData.personal.fullName
        ? resumeData.personal.fullName.trim().replace(/[^a-zA-Z0-9]/g, "_")
        : "Tech_Resume";

      await downloadElementAsPdf(sheetEl, `${cleanName}_Resume.pdf`, {
        orientation: "portrait",
        format: "a4",
        marginMm: 0,
        scale: 2.5,
        singlePageFit: false,
        pageBreaks: "resume",
      });

      const studentFullName = (resumeData.personal.fullName || "").trim();

      apiFetch("/activity-logs/client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESUME_DOWNLOADED",
          entityType: "RESUME",
          entityName: `${cleanName}_Resume.pdf`,
          description: `Student ${studentFullName || "user"} exported PDF resume: "${cleanName}_Resume.pdf"`,
          metadata: {
            studentName: studentFullName || undefined,
            templateId: template,
            targetRole: resumeData.personal.headline || "Software Engineer",
          },
        }),
      }).catch(() => {});
    } catch (err) {
      console.error("Direct PDF download failed, falling back to print:", err);
      window.print();
    } finally {
      setIsExportingPdf(false);
      if (prevFit || prevZoom !== 100) {
        setIsFitMode(prevFit);
        setZoomPercent(prevZoom);
        setZoomInputVal(String(prevZoom));
      }
    }
  };

  // Dynamic Section Renderers for Templates
  const renderModernSection = (secId: ResumeSectionId) => {
    switch (secId) {
      case "summary":
        return resumeData.personal.summary ? (
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>
              <span className="h-2 w-2 rounded-full bg-[#1E5EFF]" style={{ backgroundColor: "#1E5EFF" }} />
              Professional Summary
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed pl-4 border-l-2 border-slate-200" style={{ color: "#334155", borderColor: "#E2E8F0" }}>
              {resumeData.personal.summary}
            </p>
          </div>
        ) : null;

      case "skills":
        return (
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>
              <span className="h-2 w-2 rounded-full bg-[#1E5EFF]" style={{ backgroundColor: "#1E5EFF" }} />
              Technical Expertise
            </h2>
            <div className="grid grid-cols-1 gap-1 text-xs pl-4 border-l-2 border-slate-200" style={{ borderColor: "#E2E8F0" }}>
              {resumeData.skills.languages && (
                <div>
                  <span className="font-bold text-slate-900" style={{ color: "#0F172A" }}>Languages: </span>
                  <span className="text-slate-700" style={{ color: "#334155" }}>{resumeData.skills.languages}</span>
                </div>
              )}
              {resumeData.skills.frameworks && (
                <div>
                  <span className="font-bold text-slate-900" style={{ color: "#0F172A" }}>Frameworks &amp; Libs: </span>
                  <span className="text-slate-700" style={{ color: "#334155" }}>{resumeData.skills.frameworks}</span>
                </div>
              )}
              {resumeData.skills.databases && (
                <div>
                  <span className="font-bold text-slate-900" style={{ color: "#0F172A" }}>Databases &amp; ORM: </span>
                  <span className="text-slate-700" style={{ color: "#334155" }}>{resumeData.skills.databases}</span>
                </div>
              )}
              {resumeData.skills.cloudDevOps && (
                <div>
                  <span className="font-bold text-slate-900" style={{ color: "#0F172A" }}>Cloud &amp; DevOps: </span>
                  <span className="text-slate-700" style={{ color: "#334155" }}>{resumeData.skills.cloudDevOps}</span>
                </div>
              )}
              {resumeData.skills.coreCS && (
                <div>
                  <span className="font-bold text-slate-900" style={{ color: "#0F172A" }}>Core CS: </span>
                  <span className="text-slate-700" style={{ color: "#334155" }}>{resumeData.skills.coreCS}</span>
                </div>
              )}
            </div>
          </div>
        );

      case "experience":
        return resumeData.experiences.length > 0 ? (
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>
              <span className="h-2 w-2 rounded-full bg-[#1E5EFF]" style={{ backgroundColor: "#1E5EFF" }} />
              Work Experience
            </h2>
            <div className="space-y-2 pl-4 border-l-2 border-slate-200" style={{ borderColor: "#E2E8F0" }}>
              {resumeData.experiences.map((exp) => (
                <div key={exp.id} className="space-y-0.5 text-xs">
                  <div className="flex flex-row items-center justify-between gap-3 font-bold text-slate-900 leading-snug">
                    <span className="min-w-0 leading-snug" style={{ color: "#0F172A" }}>
                      {exp.role} — <span className="text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>{exp.company}</span>
                      {exp.location && <span className="text-slate-500 font-normal" style={{ color: "#64748B" }}> ({exp.location})</span>}
                    </span>
                    {(exp.startDate || exp.endDate) && (
                      <span className="shrink-0 inline-flex items-center text-slate-600 text-[11px] font-medium leading-none bg-slate-100 px-2 py-1 rounded border border-slate-200/80 whitespace-nowrap" style={{ color: "#475569", backgroundColor: "#F1F5F9", borderColor: "#E2E8F0" }}>
                        {exp.startDate}{exp.startDate && exp.endDate ? " - " : ""}{exp.endDate}
                      </span>
                    )}
                  </div>
                  {exp.points.length > 0 && (
                    <ul className="list-disc list-outside [&>li]:pl-1.5 space-y-0.5 text-slate-700 pl-4 pt-0.5" style={{ color: "#334155" }}>
                      {exp.points.map((pt, idx) => (
                        <li key={idx} className="leading-snug" style={{ color: "#334155" }}>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "projects":
        return resumeData.projects.length > 0 ? (
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>
              <span className="h-2 w-2 rounded-full bg-[#1E5EFF]" style={{ backgroundColor: "#1E5EFF" }} />
              Key Projects &amp; Architectures
            </h2>
            <div className="space-y-2 pl-4 border-l-2 border-slate-200" style={{ borderColor: "#E2E8F0" }}>
              {resumeData.projects.map((proj) => (
                <div key={proj.id} className="space-y-0.5 text-xs">
                  <div className="flex flex-row items-center justify-between gap-3 font-bold text-slate-900 leading-snug">
                    <span className="font-semibold text-slate-900 min-w-0 leading-snug" style={{ color: "#0F172A" }}>{proj.title}</span>
                    {proj.liveUrl && (
                      <a
                        href={normalizeWebUrl(proj.liveUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center text-[#1E5EFF] text-[11px] font-medium underline whitespace-nowrap hover:text-blue-700 leading-none"
                        style={{ color: "#1E5EFF" }}
                        title={proj.liveUrl}
                      >
                        {formatWebDisplay(proj.liveUrl)}
                      </a>
                    )}
                  </div>
                  {proj.techStack && (
                    <div className="text-[11px] text-slate-600 font-medium leading-normal" style={{ color: "#475569" }}>
                      <span className="text-slate-400" style={{ color: "#94A3B8" }}>Stack:</span> {proj.techStack}
                    </div>
                  )}
                  {proj.points.length > 0 && (
                    <ul className="list-disc list-outside [&>li]:pl-1.5 space-y-0.5 text-slate-700 pl-4" style={{ color: "#334155" }}>
                      {proj.points.map((pt, idx) => (
                        <li key={idx} className="leading-snug" style={{ color: "#334155" }}>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "education":
        return resumeData.educations.length > 0 ? (
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>
              <span className="h-2 w-2 rounded-full bg-[#1E5EFF]" style={{ backgroundColor: "#1E5EFF" }} />
              Education
            </h2>
            <div className="space-y-1.5 pl-4 border-l-2 border-slate-200" style={{ borderColor: "#E2E8F0" }}>
              {resumeData.educations.map((edu) => (
                <div key={edu.id} className="text-xs">
                  <div className="flex flex-row items-center justify-between gap-3 font-bold text-slate-900 leading-snug">
                    <div className="leading-snug" style={{ color: "#0F172A" }}>{edu.degree}</div>
                    <div className="shrink-0 inline-flex items-center text-slate-500 text-[11px] font-medium leading-none whitespace-nowrap" style={{ color: "#64748B" }}>
                      {edu.year}{edu.score ? ` • ${edu.score}` : ""}
                    </div>
                  </div>
                  <div className="text-slate-700 leading-normal" style={{ color: "#334155" }}>{edu.institution}{edu.location ? ` (${edu.location})` : ""}</div>
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "certifications":
        return resumeData.certifications.length > 0 ? (
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E5EFF]" style={{ color: "#1E5EFF" }}>
              <span className="h-2 w-2 rounded-full bg-[#1E5EFF]" style={{ backgroundColor: "#1E5EFF" }} />
              Verified Credentials
            </h2>
            <div className="space-y-1 pl-4 border-l-2 border-slate-200" style={{ borderColor: "#E2E8F0" }}>
              {resumeData.certifications.map((cert) => (
                <div key={cert.id} className="text-xs text-slate-800 flex items-center justify-between gap-3" style={{ color: "#1E293B" }}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Award className="h-3.5 w-3.5 text-emerald-600 shrink-0" style={{ color: "#059669" }} />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 leading-snug" style={{ color: "#0F172A" }}>{cert.title}</div>
                      <div className="text-[11px] text-slate-500 leading-normal" style={{ color: "#64748B" }}>
                        {cert.issuer}
                      </div>
                    </div>
                  </div>
                  {cert.year && (
                    <div className="shrink-0 inline-flex items-center text-[11px] text-slate-500 font-medium leading-none whitespace-nowrap" style={{ color: "#64748B" }}>
                      {cert.year}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      default:
        return null;
    }
  };

  const renderMinimalistSection = (secId: ResumeSectionId) => {
    switch (secId) {
      case "summary":
        return resumeData.personal.summary ? (
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-black border-b border-black pb-0.5 mb-1.5" style={{ color: "#000000", borderColor: "#000000" }}>
              PROFESSIONAL SUMMARY
            </h2>
            <p className="text-xs text-black leading-relaxed text-justify" style={{ color: "#000000" }}>
              {resumeData.personal.summary}
            </p>
          </div>
        ) : null;

      case "skills":
        return (
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-black border-b border-black pb-0.5 mb-1.5" style={{ color: "#000000", borderColor: "#000000" }}>
              TECHNICAL SKILLS
            </h2>
            <div className="space-y-0.5 text-xs text-black" style={{ color: "#000000" }}>
              {resumeData.skills.languages && (
                <div>
                  <span className="font-bold" style={{ color: "#000000" }}>Languages: </span>
                  <span style={{ color: "#000000" }}>{resumeData.skills.languages}</span>
                </div>
              )}
              {resumeData.skills.frameworks && (
                <div>
                  <span className="font-bold" style={{ color: "#000000" }}>Frameworks &amp; Libraries: </span>
                  <span style={{ color: "#000000" }}>{resumeData.skills.frameworks}</span>
                </div>
              )}
              {resumeData.skills.databases && (
                <div>
                  <span className="font-bold" style={{ color: "#000000" }}>Databases &amp; Systems: </span>
                  <span style={{ color: "#000000" }}>{resumeData.skills.databases}</span>
                </div>
              )}
              {resumeData.skills.cloudDevOps && (
                <div>
                  <span className="font-bold" style={{ color: "#000000" }}>Cloud &amp; DevOps: </span>
                  <span style={{ color: "#000000" }}>{resumeData.skills.cloudDevOps}</span>
                </div>
              )}
              {resumeData.skills.coreCS && (
                <div>
                  <span className="font-bold" style={{ color: "#000000" }}>Core Competencies: </span>
                  <span style={{ color: "#000000" }}>{resumeData.skills.coreCS}</span>
                </div>
              )}
            </div>
          </div>
        );

      case "experience":
        return resumeData.experiences.length > 0 ? (
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-black border-b border-black pb-0.5 mb-2" style={{ color: "#000000", borderColor: "#000000" }}>
              WORK EXPERIENCE
            </h2>
            <div className="space-y-2">
              {resumeData.experiences.map((exp) => (
                <div key={exp.id} className="text-xs text-black space-y-0.5" style={{ color: "#000000" }}>
                  <div className="flex justify-between items-center gap-2 font-bold leading-snug" style={{ color: "#000000" }}>
                    <div className="min-w-0 flex-1 leading-snug" style={{ color: "#000000" }}>
                      <span className="font-bold">{exp.role.toUpperCase()}</span>, <span>{exp.company}</span>
                      {exp.location && <span className="font-normal text-neutral-700" style={{ color: "#333333" }}> — {exp.location}</span>}
                    </div>
                    {(exp.startDate || exp.endDate) && (
                      <span className="text-[11px] font-normal leading-none shrink-0 text-right whitespace-nowrap" style={{ color: "#000000" }}>
                        {exp.startDate}{exp.startDate && exp.endDate ? " – " : ""}{exp.endDate}
                      </span>
                    )}
                  </div>
                  {exp.points.length > 0 && (
                    <ul className="list-disc list-outside [&>li]:pl-1.5 pl-4 space-y-0.5 text-black" style={{ color: "#000000" }}>
                      {exp.points.map((pt, idx) => (
                        <li key={idx} className="leading-snug" style={{ color: "#000000" }}>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "projects":
        return resumeData.projects.length > 0 ? (
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-black border-b border-black pb-0.5 mb-2" style={{ color: "#000000", borderColor: "#000000" }}>
              KEY PROJECTS
            </h2>
            <div className="space-y-2">
              {resumeData.projects.map((proj) => (
                <div key={proj.id} className="text-xs text-black space-y-0.5" style={{ color: "#000000" }}>
                  <div className="flex justify-between items-center gap-3 text-xs leading-snug" style={{ color: "#000000" }}>
                    <span className="font-bold text-black min-w-0 flex-1 leading-snug" style={{ color: "#000000" }}>{proj.title}</span>
                    {proj.liveUrl && (
                      <a
                        href={normalizeWebUrl(proj.liveUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-normal leading-none text-black underline shrink-0 whitespace-nowrap text-right hover:text-neutral-700"
                        style={{ color: "#000000" }}
                        title={proj.liveUrl}
                      >
                        {formatWebDisplay(proj.liveUrl)}
                      </a>
                    )}
                  </div>
                  {proj.techStack && (
                    <div className="text-[11px] italic text-neutral-800" style={{ color: "#262626" }}>
                      Technologies: {proj.techStack}
                    </div>
                  )}
                  {proj.points.length > 0 && (
                    <ul className="list-disc list-outside [&>li]:pl-1.5 pl-4 space-y-0.5 text-black" style={{ color: "#000000" }}>
                      {proj.points.map((pt, idx) => (
                        <li key={idx} className="leading-snug" style={{ color: "#000000" }}>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "education":
        return resumeData.educations.length > 0 ? (
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-black border-b border-black pb-0.5 mb-1.5" style={{ color: "#000000", borderColor: "#000000" }}>
              EDUCATION
            </h2>
            <div className="space-y-1.5">
              {resumeData.educations.map((edu) => (
                <div key={edu.id} className="flex justify-between items-center gap-2 text-xs text-black leading-snug" style={{ color: "#000000" }}>
                  <div className="min-w-0 flex-1 leading-snug">
                    <span className="font-bold" style={{ color: "#000000" }}>{edu.degree}</span>, {edu.institution}
                    {edu.location && <span className="text-neutral-700" style={{ color: "#333333" }}> — {edu.location}</span>}
                  </div>
                  {(edu.year || edu.score) && (
                    <span className="text-[11px] font-normal leading-none shrink-0 text-right whitespace-nowrap" style={{ color: "#000000" }}>
                      {edu.year} {edu.score ? `(${edu.score})` : ""}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "certifications":
        return resumeData.certifications.length > 0 ? (
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-black border-b border-black pb-0.5 mb-1.5" style={{ color: "#000000", borderColor: "#000000" }}>
              CERTIFICATIONS &amp; CREDENTIALS
            </h2>
            <div className="space-y-1 text-xs text-black" style={{ color: "#000000" }}>
              {resumeData.certifications.map((cert) => (
                <div key={cert.id} className="flex justify-between items-center gap-2 leading-snug" style={{ color: "#000000" }}>
                  <div className="min-w-0 flex-1 font-medium leading-snug" style={{ color: "#000000" }}>
                    • <span className="font-semibold">{cert.title}</span> — <span className="text-neutral-700" style={{ color: "#333333" }}>{cert.issuer}</span>
                  </div>
                  {cert.year && <span className="text-[11px] font-normal leading-none shrink-0 text-right whitespace-nowrap" style={{ color: "#000000" }}>{cert.year}</span>}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      default:
        return null;
    }
  };

  const renderExecutiveLeftSection = (secId: ResumeSectionId) => {
    switch (secId) {
      case "skills":
        return (
          <div className="space-y-2">
            <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1" style={{ color: "#0F172A", borderColor: "#CBD5E1" }}>
              Expertise
            </h3>
            <div className="space-y-2 text-[11px]">
              {resumeData.skills.languages && (
                <div>
                  <span className="font-bold text-slate-900 block" style={{ color: "#0F172A" }}>Languages</span>
                  <span className="text-slate-600" style={{ color: "#475569" }}>{resumeData.skills.languages}</span>
                </div>
              )}
              {resumeData.skills.frameworks && (
                <div>
                  <span className="font-bold text-slate-900 block" style={{ color: "#0F172A" }}>Frameworks</span>
                  <span className="text-slate-600" style={{ color: "#475569" }}>{resumeData.skills.frameworks}</span>
                </div>
              )}
              {resumeData.skills.databases && (
                <div>
                  <span className="font-bold text-slate-900 block" style={{ color: "#0F172A" }}>Databases</span>
                  <span className="text-slate-600" style={{ color: "#475569" }}>{resumeData.skills.databases}</span>
                </div>
              )}
              {resumeData.skills.cloudDevOps && (
                <div>
                  <span className="font-bold text-slate-900 block" style={{ color: "#0F172A" }}>Cloud &amp; DevOps</span>
                  <span className="text-slate-600" style={{ color: "#475569" }}>{resumeData.skills.cloudDevOps}</span>
                </div>
              )}
              {resumeData.skills.coreCS && (
                <div>
                  <span className="font-bold text-slate-900 block" style={{ color: "#0F172A" }}>Core Skills</span>
                  <span className="text-slate-600" style={{ color: "#475569" }}>{resumeData.skills.coreCS}</span>
                </div>
              )}
            </div>
          </div>
        );

      case "education":
        return resumeData.educations.length > 0 ? (
          <div className="space-y-2">
            <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1" style={{ color: "#0F172A", borderColor: "#CBD5E1" }}>
              Education
            </h3>
            <div className="space-y-2 text-[11px]">
              {resumeData.educations.map((edu) => (
                <div key={edu.id} className="space-y-0.5">
                  <div className="font-bold text-slate-900" style={{ color: "#0F172A" }}>{edu.degree}</div>
                  <div className="text-slate-600" style={{ color: "#475569" }}>{edu.institution}</div>
                  <div className="text-slate-500 text-[10px] leading-normal" style={{ color: "#64748B" }}>
                    {edu.year} {edu.score ? `• ${edu.score}` : ""}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "certifications":
        return resumeData.certifications.length > 0 ? (
          <div className="space-y-2">
            <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1" style={{ color: "#0F172A", borderColor: "#CBD5E1" }}>
              Certifications
            </h3>
            <div className="space-y-2 text-[11px]">
              {resumeData.certifications.map((cert) => (
                <div key={cert.id} className="space-y-0.5">
                  <div className="font-bold text-slate-900" style={{ color: "#0F172A" }}>{cert.title}</div>
                  <div className="text-slate-600 text-[10px]" style={{ color: "#475569" }}>
                    {cert.issuer} {cert.year ? `(${cert.year})` : ""}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null;

      default:
        return null;
    }
  };

  const renderExecutiveRightSection = (secId: ResumeSectionId) => {
    switch (secId) {
      case "summary":
        return resumeData.personal.summary ? (
          <div className="space-y-1.5">
            <h3 className="font-serif font-bold text-sm text-slate-900 tracking-wide border-b border-slate-200 pb-1" style={{ color: "#0F172A", borderColor: "#E2E8F0" }}>
              Executive Profile
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed font-sans" style={{ color: "#334155" }}>
              {resumeData.personal.summary}
            </p>
          </div>
        ) : null;

      case "experience":
        return resumeData.experiences.length > 0 ? (
          <div className="space-y-3">
            <h3 className="font-serif font-bold text-sm text-slate-900 tracking-wide border-b border-slate-200 pb-1" style={{ color: "#0F172A", borderColor: "#E2E8F0" }}>
              Professional Career
            </h3>
            <div className="space-y-3 font-sans">
              {resumeData.experiences.map((exp) => (
                <div key={exp.id} className="space-y-1 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between font-bold text-slate-900 leading-snug">
                    <span className="font-serif text-sm font-semibold leading-snug" style={{ color: "#0F172A" }}>{exp.role}</span>
                    <span className="text-slate-500 text-[11px] font-normal leading-none" style={{ color: "#64748B" }}>
                      {exp.startDate} – {exp.endDate}
                    </span>
                  </div>
                  <div className="text-slate-600 font-medium text-[11px]" style={{ color: "#475569" }}>
                    {exp.company} {exp.location ? `• ${exp.location}` : ""}
                  </div>
                  {exp.points.length > 0 && (
                    <ul className="list-disc list-outside [&>li]:pl-1.5 pl-4 space-y-1 text-slate-700 pt-0.5" style={{ color: "#334155" }}>
                      {exp.points.map((pt, idx) => (
                        <li key={idx} className="leading-snug" style={{ color: "#334155" }}>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      case "projects":
        return resumeData.projects.length > 0 ? (
          <div className="space-y-3">
            <h3 className="font-serif font-bold text-sm text-slate-900 tracking-wide border-b border-slate-200 pb-1" style={{ color: "#0F172A", borderColor: "#E2E8F0" }}>
              Key Technical Architectures
            </h3>
            <div className="space-y-3 font-sans">
              {resumeData.projects.map((proj) => (
                <div key={proj.id} className="space-y-1 text-xs">
                  <div className="flex flex-row items-center justify-between gap-3 font-bold text-slate-900 leading-snug">
                    <span className="font-semibold text-slate-900 min-w-0 leading-snug" style={{ color: "#0F172A" }}>{proj.title}</span>
                    {proj.liveUrl && (
                      <a
                        href={normalizeWebUrl(proj.liveUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#1E5EFF] text-[11px] font-medium leading-none underline whitespace-nowrap shrink-0 hover:text-blue-700"
                        style={{ color: "#1E5EFF" }}
                        title={proj.liveUrl}
                      >
                        {formatWebDisplay(proj.liveUrl)}
                      </a>
                    )}
                  </div>
                  {proj.techStack && (
                    <div className="text-[11px] text-slate-600 italic" style={{ color: "#475569" }}>
                      {proj.techStack}
                    </div>
                  )}
                  {proj.points.length > 0 && (
                    <ul className="list-disc list-outside [&>li]:pl-1.5 pl-4 space-y-1 text-slate-700" style={{ color: "#334155" }}>
                      {proj.points.map((pt, idx) => (
                        <li key={idx} className="leading-snug" style={{ color: "#334155" }}>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null;

      default:
        return null;
    }
  };

  const userInitials =
    clerkUser?.firstName?.[0] ||
    mockSession?.name?.[0] ||
    (resumeData.personal.fullName ? resumeData.personal.fullName[0].toUpperCase() : "ST");

  return (
    <>
      <ResumeImportModal
        open={importOpen}
        current={currentContent}
        onClose={() => setImportOpen(false)}
        onApply={applyImportedResume}
      />
      <AiResumeAssistant
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        resumeData={aiResumePayload}
        onApplyBullet={applyAiBullet}
      />
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: A4 portrait;
                margin: 8mm 10mm !important;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                height: auto !important;
                min-height: 0 !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: #0f172a !important;
                color-scheme: light !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                overflow: visible !important;
              }
              a, a:visited {
                color: inherit !important;
                text-decoration: none !important;
              }
              a[href]:after {
                content: "" !important;
              }
              /* Strict light mode enforcement during print: no dark mode inversion */
              .dark, [data-theme="dark"], :root {
                color-scheme: light !important;
                background-color: #ffffff !important;
              }
              header, aside, nav, footer, .print\\:hidden, button, [role="navigation"] {
                display: none !important;
                visibility: hidden !important;
              }
              /* Ensure the sheet and its contents print cleanly with exact colors and NO trailing blank page */
              #printable-resume-sheet,
              #printable-resume-sheet * {
                color-scheme: light !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              #printable-resume-sheet {
                display: block !important;
                visibility: visible !important;
                position: relative !important;
                width: 100% !important;
                max-width: 100% !important;
                min-height: 0 !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                box-shadow: none !important;
                border: none !important;
                border-radius: 0 !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: #0f172a !important;
                page-break-after: avoid !important;
                break-after: avoid !important;
              }
              #printable-resume-sheet li { break-inside: avoid; }
              #printable-resume-sheet h2, #printable-resume-sheet h3 { break-after: avoid; }
              #printable-resume-sheet > div {
                min-height: 0 !important;
                height: auto !important;
                box-shadow: none !important;
                border: none !important;
                border-radius: 0 !important;
                padding: 0 !important;
                margin: 0 !important;
                page-break-after: avoid !important;
                break-after: avoid !important;
              }
              /* Unclutter any wrapper padding or boundaries in print */
              .resume-print-wrapper {
                display: block !important;
                width: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                page-break-after: avoid !important;
                break-after: avoid !important;
                break-inside: avoid !important;
              }
            }
            .resume-scroll-pane {
              scrollbar-width: thin;
              scrollbar-color: rgba(148, 163, 184, 0.5) transparent;
              -webkit-overflow-scrolling: touch;
            }
            .resume-scroll-pane::-webkit-scrollbar {
              width: 6px;
            }
            .resume-scroll-pane::-webkit-scrollbar-track {
              background: transparent;
            }
            .resume-scroll-pane::-webkit-scrollbar-thumb {
              background: rgba(148, 163, 184, 0.4);
              border-radius: 9999px;
            }
            .resume-scroll-pane::-webkit-scrollbar-thumb:hover {
              background: rgba(100, 116, 139, 0.7);
            }
          `,
        }}
      />

      <DashboardTopbar
        title="ATS Resume Builder"
        subtitle="Build, customize, and export professional tech resumes tailored for top product companies"
        userInitials={userInitials}
      />

      <div className="flex-1 flex flex-col p-3 sm:p-5 lg:p-6 space-y-4 print:!p-0">
        {saveStatus === "load-failed" && (
          <div role="alert" className="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold sm:flex-row sm:items-center sm:justify-between print:hidden border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            <p>Your saved resume could not be opened, so changes made now are not saved. Your saved copy is safe.</p>
            <button type="button" onClick={() => void loadFromAccount()} className="shrink-0 cursor-pointer rounded-xl bg-rose-600 px-4 py-2 font-bold text-white transition-colors hover:bg-rose-700">
              Try again
            </button>
          </div>
        )}
        {oldResume && (
          <div className="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold sm:flex-row sm:items-center sm:justify-between print:hidden border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <p>
              This browser has an older resume for {fillFrom(removeSampleDetails(oldResume.resume), oldResume.before).personal.fullName}. Is it yours?
            </p>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => adoptOldResume(oldResume)} className="cursor-pointer rounded-xl bg-[#1E5EFF] px-4 py-2 font-bold text-white transition-colors hover:bg-blue-700">
                Yes, use it
              </button>
              <button type="button" onClick={() => setOldResume(null)} className="cursor-pointer rounded-xl border border-blue-300 px-4 py-2 font-bold transition-colors hover:bg-blue-100 dark:border-blue-800 dark:hover:bg-blue-900/40">
                Not mine
              </button>
            </div>
          </div>
        )}
        {showsSample && (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between print:hidden">
            <p className="text-xs font-semibold">
              These are example details, not yours. Remove them to continue with your own resume. Uploading a resume or syncing your profile also removes them.
            </p>
            <button
              type="button"
              onClick={handleRemoveSample}
              className="shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-700 cursor-pointer"
            >
              Use my details
            </button>
          </div>
        )}
        {notice && (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold print:hidden ${
              notice.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300"
            }`}
          >
            {notice.text}
          </p>
        )}
        {/* ========================================================================= */}
        {/* TOP CONTROL BAR: Template Selector, Actions & Mobile Toggle               */}
        {/* ========================================================================= */}
        <div className="shrink-0 flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary p-3 sm:p-4 shadow-xs print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Template Selector */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">Template:</span>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-surface-elevated p-1 w-full sm:w-auto">
                {[
                  { id: "modern", label: "Modern Tech", desc: "Tech Blue Accents & Pills" },
                  { id: "minimalist", label: "ATS Minimalist", desc: "Classic Monochrome" },
                  { id: "executive", label: "Executive Pro", desc: "Serif 2-Column Sidebar" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => changeLayout({ template: t.id as TemplateId })}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer text-center ${
                      template === t.id
                        ? "bg-white text-[#1E5EFF] shadow-xs dark:bg-surface-secondary dark:text-blue-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Actions & Print Button */}
            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800 w-full min-w-0">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => void handleSyncClick()}
                  disabled={syncing}
                  title="Fill in your profile details, verified certificates and completed courses"
                  className="flex items-center gap-1 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                >
                  <Sparkles className={`h-3.5 w-3.5 shrink-0 ${syncing ? "animate-pulse" : ""}`} />
                  <span className="hidden sm:inline">{syncing ? "Syncing…" : "Sync Profile & Courses"}</span>
                  <span className="sm:hidden">{syncing ? "…" : "Sync"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openImport()}
                  title="Upload an existing resume (PDF, DOCX or TXT) and merge it with your courses and certificates"
                  className="flex items-center gap-1 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-surface px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-[#1E5EFF] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer shrink-0"
                >
                  <FileUp className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Upload Resume</span>
                  <span className="sm:hidden">Upload</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  title="Load a complete tech resume example"
                  className="flex items-center gap-1 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/40 px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold text-[#1E5EFF] dark:text-blue-400 hover:bg-blue-100/70 transition-colors cursor-pointer shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Load </span><span>Example</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  title="Get an AI review of your resume: ATS score, missing keywords and stronger bullet points"
                  className="flex items-center gap-1 rounded-xl border border-violet-200 dark:border-violet-900/60 bg-violet-50 dark:bg-violet-950/40 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 transition-colors cursor-pointer shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">AI Review</span>
                  <span className="xs:hidden">AI</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  title="Clear all fields"
                  className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/50 transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Clear</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                title="Download PDF"
                aria-label="Download PDF"
                className="shrink-0 flex items-center justify-center gap-1.5 rounded-xl bg-[#1E5EFF] dark:bg-blue-600 p-2 sm:px-4 sm:py-1.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 dark:hover:bg-blue-500 transition-all active:scale-98 cursor-pointer disabled:opacity-70"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                <span className="hidden sm:inline">{isExportingPdf ? "Generating PDF..." : "Download PDF"}</span>
              </button>
            </div>
          </div>

          {/* Mobile Segmented Toggle (Edit vs Preview) */}
          <div className="flex lg:hidden items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-surface-elevated p-1 w-full">
              <button
                type="button"
                onClick={() => setMobileTab("edit")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all ${
                  mobileTab === "edit"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-surface-secondary dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                <Sliders className="h-3.5 w-3.5 text-[#1E5EFF] dark:text-blue-400" />
                <span>Edit Details</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("preview")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all ${
                  mobileTab === "preview"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-surface-secondary dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                <Eye className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Live Preview</span>
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MAIN BODY: Responsive 12-Column Grid (Editor Left, Preview Right)         */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start print:block print:w-full">
          {/* ===================================================================== */}
          {/* LEFT: COMPREHENSIVE FORM EDITORS (5 Cols on desktop)                  */}
          {/* ===================================================================== */}
          <div
            className={`lg:col-span-5 space-y-4 print:hidden ${
              mobileTab === "preview" ? "hidden lg:block" : "block"
            }`}
          >
            {/* Auto-save & Status indicator */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
              <span className="flex items-center gap-1.5">
                {saveStatus === "saving" || saveStatus === "loading" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E5EFF]" />
                ) : (
                  <CheckCircle2 className={`h-3.5 w-3.5 ${saveStatus === "saved" && !showsSample ? "text-emerald-500" : "text-amber-500"}`} />
                )}
                <span role="status">
                  {showsSample
                    ? "Example shown. It is not saved."
                    : saveStatus === "loading"
                      ? "Opening your saved resume…"
                      : saveStatus === "saving"
                        ? "Saving to your account…"
                        : saveStatus === "error"
                          ? "Not saved yet. Trying again…"
                          : saveStatus === "load-failed"
                            ? "Not connected to your account"
                            : "Saved to your account"}
                </span>
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                Live ATS Sync
              </span>
            </div>

            {/* 0. REORDER RESUME SECTIONS */}
            <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs overflow-hidden">
              <div className="p-3.5 sm:p-4 border-b border-blue-100 dark:border-blue-900/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">Section Order &amp; Priority</h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Reorder sections to highlight your strengths</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResetSectionOrder}
                  className="text-[10px] font-bold text-[#1E5EFF] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Reset Order
                </button>
              </div>

              <div className="p-3 space-y-1.5 bg-white/70 dark:bg-surface-secondary/70">
                {sectionOrder.map((secId, idx) => (
                  <div
                    key={secId}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface-elevated px-3 py-1.5 text-xs shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 dark:bg-surface-secondary font-mono text-[10px] font-extrabold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-[11px]">
                        {SECTION_DISPLAY_NAMES[secId]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        title={`Move ${SECTION_DISPLAY_NAMES[secId]} Up`}
                        aria-label={`Move ${SECTION_DISPLAY_NAMES[secId]} Up`}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface text-slate-600 dark:text-slate-300 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-surface-hover cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sectionOrder.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        title={`Move ${SECTION_DISPLAY_NAMES[secId]} Down`}
                        aria-label={`Move ${SECTION_DISPLAY_NAMES[secId]} Down`}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface text-slate-600 dark:text-slate-300 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-surface-hover cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 1. PERSONAL & CONTACT DETAILS */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection("personal")}
                className="w-full flex items-center justify-between p-4 text-left font-bold text-xs text-slate-900 dark:text-white hover:bg-slate-50/80 dark:hover:bg-surface transition-colors"
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1E5EFF] dark:text-blue-400 font-bold text-xs">
                    1
                  </span>
                  Personal &amp; Contact Details
                </span>
                {openSections.personal ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              </button>

              {openSections.personal && (
                <div className="p-4 pt-0 space-y-3 text-xs border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Alex Rivera"
                        value={resumeData.personal.fullName}
                        onChange={(e) => updatePersonal("fullName", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Target Role / Headline <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Full Stack Developer | Java & React"
                        value={resumeData.personal.headline}
                        onChange={(e) => updatePersonal("headline", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="resume-total-experience" className="font-semibold text-slate-700 dark:text-slate-300">
                      Total Experience
                    </label>
                    <input
                      id="resume-total-experience"
                      type="text"
                      maxLength={40}
                      placeholder="e.g. 4+ years (leave empty if you are a fresher)"
                      value={resumeData.personal.totalExperience ?? ""}
                      onChange={(e) => updatePersonal("totalExperience", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        placeholder="alex.rivera@example.com"
                        value={resumeData.personal.email}
                        onChange={(e) => updatePersonal("email", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">Phone Number (10 Digits)</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        value={resumeData.personal.phone}
                        onChange={(e) => updatePersonal("phone", e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">Location (City, Country)</label>
                      <input
                        type="text"
                        placeholder="Bengaluru, India"
                        value={resumeData.personal.location}
                        onChange={(e) => updatePersonal("location", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">Portfolio / Website URL</label>
                      <input
                        type="text"
                        placeholder="alexrivera.dev"
                        value={resumeData.personal.portfolio}
                        onChange={(e) => updatePersonal("portfolio", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">LinkedIn Profile</label>
                      <input
                        type="text"
                        placeholder="linkedin.com/in/alex-rivera"
                        value={resumeData.personal.linkedin}
                        onChange={(e) => updatePersonal("linkedin", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 dark:text-slate-300">GitHub Profile</label>
                      <input
                        type="text"
                        placeholder="github.com/alexrivera"
                        value={resumeData.personal.github}
                        onChange={(e) => updatePersonal("github", e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Professional Summary</label>
                    <textarea
                      rows={3}
                      placeholder="Brief 2-3 sentence overview highlighting your core tech stack, accomplishments, and career focus..."
                      value={resumeData.personal.summary}
                      onChange={(e) => updatePersonal("summary", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. TECHNICAL SKILLS */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection("skills")}
                className="w-full flex items-center justify-between p-4 text-left font-bold text-xs text-slate-900 dark:text-white hover:bg-slate-50/80 dark:hover:bg-surface transition-colors"
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 font-bold text-xs">
                    2
                  </span>
                  Technical Expertise &amp; Skills
                </span>
                {openSections.skills ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              </button>

              {openSections.skills && (
                <div className="p-4 pt-0 space-y-3 text-xs border-t border-slate-100 dark:border-slate-800">
                  {profileTech.technologies.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3 dark:border-blue-900/50 dark:bg-blue-950/20">
                      <div className="min-w-0 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="font-bold text-slate-800 dark:text-white">Your profile: </span>
                        {profileTech.technologies.join(", ")}
                        {profileTech.level ? ` · ${profileTech.level}` : ""}
                      </div>
                      <button
                        type="button"
                        onClick={importProfileTech}
                        className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                      >
                        Add to my resume
                      </button>
                    </div>
                  )}
                  <div className="pt-3">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Languages</label>
                    <input
                      type="text"
                      placeholder="e.g. Java 21, TypeScript, Python, SQL"
                      value={resumeData.skills.languages}
                      onChange={(e) => updateSkills("languages", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Frameworks &amp; Libraries</label>
                    <input
                      type="text"
                      placeholder="e.g. Spring Boot 3, React 19, Next.js, Node.js"
                      value={resumeData.skills.frameworks}
                      onChange={(e) => updateSkills("frameworks", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Databases &amp; ORM</label>
                    <input
                      type="text"
                      placeholder="e.g. PostgreSQL, MongoDB, Redis, Hibernate/JPA"
                      value={resumeData.skills.databases}
                      onChange={(e) => updateSkills("databases", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Cloud &amp; DevOps</label>
                    <input
                      type="text"
                      placeholder="e.g. AWS (S3, ECS, Lambda), Docker, Kubernetes, CI/CD"
                      value={resumeData.skills.cloudDevOps}
                      onChange={(e) => updateSkills("cloudDevOps", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Core CS &amp; Methodologies</label>
                    <input
                      type="text"
                      placeholder="e.g. Data Structures & Algorithms, Distributed Systems, REST APIs"
                      value={resumeData.skills.coreCS}
                      onChange={(e) => updateSkills("coreCS", e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2.5 text-xs outline-none focus:border-[#1E5EFF] dark:focus:border-blue-500 transition-colors"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 3. WORK EXPERIENCE */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary shadow-xs overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => toggleSection("experience")}
                  className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white text-left hover:opacity-80 transition-opacity"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold text-xs">
                    3
                  </span>
                  Work Experience ({resumeData.experiences.length})
                </button>
                <button
                  type="button"
                  onClick={addExperience}
                  className="flex items-center gap-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Job
                </button>
              </div>

              {openSections.experience && (
                <div className="p-4 space-y-3 text-xs">
                  {resumeData.experiences.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-slate-500">
                      <p className="text-xs">No work experiences added yet.</p>
                      <button
                        type="button"
                        onClick={addExperience}
                        className="mt-2 text-xs font-bold text-[#1E5EFF] hover:underline"
                      >
                        + Add your first position or internship
                      </button>
                    </div>
                  ) : (
                    resumeData.experiences.map((exp, index) => (
                      <div
                        key={exp.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5 bg-slate-50/50 dark:bg-surface"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                            Position #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeExperience(exp.id)}
                            className="text-red-500 hover:text-red-700 p-1 transition-colors"
                            title="Remove position"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Job Title / Role</label>
                            <input
                              type="text"
                              placeholder="e.g. Full Stack Engineer"
                              value={exp.role}
                              onChange={(e) => updateExperience(exp.id, "role", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Company Name</label>
                            <input
                              type="text"
                              placeholder="e.g. Apex Cloud Solutions"
                              value={exp.company}
                              onChange={(e) => updateExperience(exp.id, "company", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Location</label>
                            <input
                              type="text"
                              placeholder="Bengaluru or Remote"
                              value={exp.location}
                              onChange={(e) => updateExperience(exp.id, "location", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Start Date</label>
                            <input
                              type="text"
                              placeholder="e.g. Jul 2024"
                              value={exp.startDate}
                              onChange={(e) => updateExperience(exp.id, "startDate", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">End Date</label>
                            <input
                              type="text"
                              placeholder="e.g. Present"
                              value={exp.endDate}
                              onChange={(e) => updateExperience(exp.id, "endDate", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="font-semibold text-slate-600 dark:text-slate-400">
                            Key Bullet Points (1 per line)
                          </label>
                          <PointsField
                            label="Bullet points, one per line"
                            placeholder="Architected microservices using Spring Boot 3...&#10;Reduced query latencies by 38% using Redis caching...&#10;Mentored 3 junior developers in code review sessions..."
                            points={exp.points}
                            onChange={(points) => updateExperience(exp.id, "points", points)}
                            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 4. KEY PROJECTS */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary shadow-xs overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => toggleSection("projects")}
                  className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white text-left hover:opacity-80 transition-opacity"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                    4
                  </span>
                  Technical Projects ({resumeData.projects.length})
                </button>
                <button
                  type="button"
                  onClick={addProject}
                  className="flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Project
                </button>
              </div>

              {openSections.projects && (
                <div className="p-4 space-y-3 text-xs">
                  {resumeData.projects.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-slate-500">
                      <p className="text-xs">No projects added yet.</p>
                      <button
                        type="button"
                        onClick={addProject}
                        className="mt-2 text-xs font-bold text-[#1E5EFF] hover:underline"
                      >
                        + Add a capstone or GitHub project
                      </button>
                    </div>
                  ) : (
                    resumeData.projects.map((proj, index) => (
                      <div
                        key={proj.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5 bg-slate-50/50 dark:bg-surface"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                            Project #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeProject(proj.id)}
                            className="text-red-500 hover:text-red-700 p-1 transition-colors"
                            title="Remove project"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Project Title</label>
                            <input
                              type="text"
                              placeholder="e.g. Fintech Settlement Ledger"
                              value={proj.title}
                              onChange={(e) => updateProject(proj.id, "title", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Tech Stack Used</label>
                            <input
                              type="text"
                              placeholder="e.g. Java 21, Spring Cloud, Kafka, Docker"
                              value={proj.techStack}
                              onChange={(e) => updateProject(proj.id, "techStack", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="font-semibold text-slate-600 dark:text-slate-400">
                            Project Link (GitHub / Live Demo)
                          </label>
                          <input
                            type="text"
                            placeholder="github.com/username/project"
                            value={proj.liveUrl || ""}
                            onChange={(e) => updateProject(proj.id, "liveUrl", e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                          />
                        </div>

                        <div>
                          <label className="font-semibold text-slate-600 dark:text-slate-400">
                            Highlights &amp; Impact (1 per line)
                          </label>
                          <PointsField
                            label="Bullet points, one per line"
                            placeholder="Implemented distributed transaction orchestration...&#10;Handled 5,000 TPS under Apache JMeter stress testing..."
                            points={proj.points}
                            onChange={(points) => updateProject(proj.id, "points", points)}
                            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 5. EDUCATION */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary shadow-xs overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => toggleSection("education")}
                  className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white text-left hover:opacity-80 transition-opacity"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 font-bold text-xs">
                    5
                  </span>
                  Education ({resumeData.educations.length})
                </button>
                <button
                  type="button"
                  onClick={addEducation}
                  className="flex items-center gap-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 px-2.5 py-1 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Degree
                </button>
              </div>

              {openSections.education && (
                <div className="p-4 space-y-3 text-xs">
                  {resumeData.educations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-slate-500">
                      <p className="text-xs">No education records added yet.</p>
                      <button
                        type="button"
                        onClick={addEducation}
                        className="mt-2 text-xs font-bold text-[#1E5EFF] hover:underline"
                      >
                        + Add university or college degree
                      </button>
                    </div>
                  ) : (
                    resumeData.educations.map((edu, index) => (
                      <div
                        key={edu.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5 bg-slate-50/50 dark:bg-surface"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                            Education #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeEducation(edu.id)}
                            className="text-red-500 hover:text-red-700 p-1 transition-colors"
                            title="Remove education"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Degree / Qualification</label>
                            <input
                              type="text"
                              placeholder="e.g. B.Tech in Computer Science"
                              value={edu.degree}
                              onChange={(e) => updateEducation(edu.id, "degree", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Institution / University</label>
                            <input
                              type="text"
                              placeholder="e.g. Visvesvaraya Technological University"
                              value={edu.institution}
                              onChange={(e) => updateEducation(edu.id, "institution", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Location</label>
                            <input
                              type="text"
                              placeholder="e.g. Karnataka, India"
                              value={edu.location || ""}
                              onChange={(e) => updateEducation(edu.id, "location", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Year of Graduation</label>
                            <input
                              type="text"
                              placeholder="e.g. 2020 - 2024"
                              value={edu.year}
                              onChange={(e) => updateEducation(edu.id, "year", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Grade / CGPA</label>
                            <input
                              type="text"
                              placeholder="e.g. 8.8 CGPA"
                              value={edu.score}
                              onChange={(e) => updateEducation(edu.id, "score", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 6. CERTIFICATIONS & HONORS */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-secondary shadow-xs overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => toggleSection("certifications")}
                  className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white text-left hover:opacity-80 transition-opacity"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold text-xs">
                    6
                  </span>
                  Verified Certifications ({resumeData.certifications.length})
                </button>
                <button
                  type="button"
                  onClick={addCertification}
                  className="flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 px-2.5 py-1 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Certificate
                </button>
              </div>

              {openSections.certifications && (
                <div className="p-4 space-y-3 text-xs">
                  {resumeData.certifications.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-slate-500">
                      <p className="text-xs">No certifications added yet.</p>
                      <button
                        type="button"
                        onClick={addCertification}
                        className="mt-2 text-xs font-bold text-[#1E5EFF] hover:underline"
                      >
                        + Add JKS Learning verified certificate or cloud credential
                      </button>
                    </div>
                  ) : (
                    resumeData.certifications.map((cert, index) => (
                      <div
                        key={cert.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2 bg-slate-50/50 dark:bg-surface"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                            Certification #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCertification(cert.id)}
                            className="text-red-500 hover:text-red-700 p-1 transition-colors"
                            title="Remove certification"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">Certification Name</label>
                            <input
                              type="text"
                              placeholder="e.g. Java Full Stack Developer Mastery"
                              value={cert.title}
                              onChange={(e) => updateCertification(cert.id, "title", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-600 dark:text-slate-400">
                              Issuing Org / Credential ID
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. JKS Learning (ID: JKS-CERT-2026)"
                              value={cert.issuer}
                              onChange={(e) => updateCertification(cert.id, "issuer", e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                            />
                          </div>
                        </div>

                        <div className="w-1/2">
                          <label className="font-semibold text-slate-600 dark:text-slate-400">Year / Date</label>
                          <input
                            type="text"
                            placeholder="e.g. 2025"
                            value={cert.year}
                            onChange={(e) => updateCertification(cert.id, "year", e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-input-bg text-slate-900 dark:text-white p-2 text-xs outline-none focus:border-[#1E5EFF]"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ===================================================================== */}
          {/* RIGHT: REAL-TIME ATS PREVIEW CONTAINER (7 Cols on desktop)            */}
          {/* ===================================================================== */}
          <div
            id="resume-preview-sticky-col"
            className={`lg:col-span-7 sticky top-16 lg:top-[4.5rem] self-start flex flex-col items-center resume-print-wrapper print:!flex print:!col-span-12 print:!w-full print:!p-0 print:!m-0 transition-all duration-300 lg:max-h-[calc(100vh-5.5rem)] overflow-hidden ${
              mobileTab === "edit" ? "hidden lg:flex" : "flex"
            }`}
          >
            {/* Desktop Preview Header & Controls */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 px-1 text-xs text-slate-500 dark:text-slate-400 print:hidden shrink-0 border-b border-slate-100 dark:border-slate-800/80 mb-1">
              <span className="font-semibold flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-[#1E5EFF] dark:text-blue-400" />
                <span>Live preview</span>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#1E5EFF] dark:bg-blue-950/40 dark:text-blue-400">
                  {pageStarts.length + 1} A4 page{pageStarts.length ? "s" : ""}
                </span>
              </span>

              <div className="flex items-center gap-2">
                {/* Scale / Fit and Custom Zoom toggle */}
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-surface-elevated p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFitMode(true);
                      const fitVal = Math.round(fitScale * 100);
                      setZoomPercent(fitVal);
                      setZoomInputVal(String(fitVal));
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                      isFitMode
                        ? "bg-white dark:bg-surface-secondary text-[#1E5EFF] dark:text-blue-400 shadow-2xs"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                    }`}
                    title="Fit to available preview width"
                  >
                    Fit Screen {isFitMode ? `(${Math.round(fitScale * 100)}%)` : ""}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(30, (isFitMode ? Math.round(fitScale * 100) : zoomPercent) - 10);
                      setIsFitMode(false);
                      setZoomPercent(next);
                      setZoomInputVal(String(next));
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-white dark:hover:bg-surface-secondary hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-all cursor-pointer text-xs font-bold"
                    title="Zoom Out (-10%)"
                  >
                    <Minus className="h-3 w-3" />
                  </button>

                  {/* Editable Zoom Percentage Input */}
                  <div className="flex items-center bg-white dark:bg-surface-secondary rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 shadow-2xs">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={isFitMode ? Math.round(fitScale * 100) : zoomInputVal}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, "");
                        setZoomInputVal(val);
                        const num = parseInt(val, 10);
                        if (!isNaN(num) && num >= 20 && num <= 250) {
                          setIsFitMode(false);
                          setZoomPercent(num);
                        }
                      }}
                      onBlur={() => {
                        let num = parseInt(zoomInputVal, 10);
                        if (isNaN(num) || num < 30) num = 30;
                        if (num > 200) num = 200;
                        setIsFitMode(false);
                        setZoomPercent(num);
                        setZoomInputVal(String(num));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      className="w-7 text-center text-[11px] font-bold text-slate-900 dark:text-white outline-none bg-transparent"
                      title="Type zoom percentage (e.g. 70, 100) and press Enter"
                    />
                    <span className="text-[10px] font-bold text-slate-400 select-none">%</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.min(200, (isFitMode ? Math.round(fitScale * 100) : zoomPercent) + 10);
                      setIsFitMode(false);
                      setZoomPercent(next);
                      setZoomInputVal(String(next));
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-white dark:hover:bg-surface-secondary hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-all cursor-pointer text-xs font-bold"
                    title="Zoom In (+10%)"
                  >
                    <Plus className="h-3 w-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsFitMode(false);
                      setZoomPercent(100);
                      setZoomInputVal("100");
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                      !isFitMode && zoomPercent === 100
                        ? "bg-white dark:bg-surface-secondary text-[#1E5EFF] dark:text-blue-400 shadow-2xs"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                    }`}
                    title="Reset to 100%"
                  >
                    100%
                  </button>
                </div>

                <span className="text-[11px] font-medium hidden sm:inline">Template:</span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white bg-slate-100 dark:bg-surface-elevated px-2 py-0.5 rounded-md">
                  {template === "modern" ? "Modern Tech" : template === "minimalist" ? "ATS Minimalist" : "Executive Pro"}
                </span>
              </div>
            </div>

            {years >= 4 && !pageStarts.length && !showsSample && (
              <p className="mb-1 w-full rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-semibold text-blue-800 print:hidden dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                With {resumeData.personal.totalExperience}, a two-page resume is normal. Add more points about what you built and achieved in each job, and page 2 appears by itself.
              </p>
            )}

            {/* Printable & Scaled Preview Container - Independently Scrollable */}
            <div
              ref={previewContainerRef}
              className="w-full flex-1 overflow-y-auto overflow-x-auto pb-12 pt-2 px-1 [scrollbar-width:thin] focus:outline-none"
            >
              <div
                className="mx-auto transition-all duration-150"
                style={{
                  width: `${Math.round(794 * activeScale)}px`,
                  minHeight: `${Math.round(sheetHeight * activeScale)}px`,
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {pageStarts.map((y, i) => (
                  <div
                    key={i}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 z-10 flex items-center border-t-2 border-dashed border-[#1E5EFF]/60 print:hidden"
                    style={{ top: `${Math.round((y - 4) * activeScale)}px` }}
                  >
                    <span className="ml-auto -translate-y-1/2 rounded-l-full bg-[#1E5EFF] px-2.5 py-0.5 text-[10px] font-bold text-white">Page {i + 2}</span>
                  </div>
                ))}
                <div
                  id="printable-resume-sheet"
                  ref={sheetRef}
                  className="w-[794px] min-w-[794px] max-w-[794px] bg-white text-slate-900 shadow-xl rounded-2xl overflow-hidden print:w-full print:min-w-0 print:max-w-none print:shadow-none print:rounded-none"
                  style={{
                    backgroundColor: "#ffffff",
                    color: "#0f172a",
                    transformOrigin: "top left",
                    transform: `scale(${activeScale})`,
                  }}
                >
                {/* ─────────────────────────────────────────────────────────────────── */}
                {/* TEMPLATE 1: MODERN TECH                                            */}
                {/* ─────────────────────────────────────────────────────────────────── */}
                {template === "modern" && (
                  <div
                    className="w-full min-h-[1123px] print:min-h-0 print:h-auto bg-white p-8 shadow-xl sm:shadow-2xl rounded-2xl border-t-8 border-t-[#1E5EFF] border border-slate-200 text-slate-800 space-y-4 print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-full font-sans"
                    style={{ borderTopColor: "#1E5EFF", backgroundColor: "#ffffff", color: "#0f172a" }}
                  >
                    {/* Header */}
                    <div className="border-b border-slate-200 pb-3 space-y-2" style={{ borderColor: "#e2e8f0" }}>
                      <div>
                        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-none" style={{ color: "#0f172a" }}>
                          {resumeData.personal.fullName || "Your Full Name"}
                        </h1>
                        <div className="text-sm font-bold text-[#1E5EFF] mt-1.5" style={{ color: "#1e5eff" }}>
                          {resumeData.personal.headline || "Target Engineering Headline"}
                          {experienceLine(resumeData.personal.totalExperience) && (
                            <span className="font-semibold text-slate-600" style={{ color: "#475569" }}> · {experienceLine(resumeData.personal.totalExperience)}</span>
                          )}
                        </div>
                      </div>

                      {/* Contact row with pills */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        {resumeData.personal.location && (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1 text-[11px] leading-none text-slate-700 border border-slate-200 shrink-0"
                            style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#334155" }}
                          >
                            <MapPin className="h-3 w-3 text-[#1E5EFF] shrink-0" style={{ color: "#1e5eff" }} />
                            <span className="leading-none">{resumeData.personal.location}</span>
                          </span>
                        )}
                        {resumeData.personal.email && (
                          <a
                            href={`mailto:${resumeData.personal.email}`}
                            className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1 text-[11px] leading-none text-slate-700 border border-slate-200 hover:underline shrink-0"
                            style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#334155" }}
                          >
                            <Mail className="h-3 w-3 text-[#1E5EFF] shrink-0" style={{ color: "#1e5eff" }} />
                            <span className="leading-none">{resumeData.personal.email}</span>
                          </a>
                        )}
                        {resumeData.personal.phone && (
                          <a
                            href={`tel:${resumeData.personal.phone}`}
                            className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1 text-[11px] leading-none text-slate-700 border border-slate-200 hover:underline shrink-0"
                            style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#334155" }}
                          >
                            <Phone className="h-3 w-3 text-[#1E5EFF] shrink-0" style={{ color: "#1e5eff" }} />
                            <span className="leading-none">{resumeData.personal.phone}</span>
                          </a>
                        )}
                        {resumeData.personal.linkedin && (
                          <a
                            href={normalizeLinkedInUrl(resumeData.personal.linkedin)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md bg-blue-50/80 px-2.5 py-1 text-[11px] leading-none text-[#1E5EFF] border border-blue-200 font-medium hover:underline cursor-pointer shrink-0"
                            style={{ backgroundColor: "#eff6ff", borderColor: "#bfdbfe", color: "#1e5eff" }}
                            title={normalizeLinkedInUrl(resumeData.personal.linkedin)}
                          >
                            <Link2 className="h-3 w-3 shrink-0" style={{ color: "#1e5eff" }} />
                            <span className="leading-none">{formatLinkedInDisplay(resumeData.personal.linkedin)}</span>
                          </a>
                        )}
                        {resumeData.personal.github && (
                          <a
                            href={normalizeGithubUrl(resumeData.personal.github)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] leading-none text-slate-800 border border-slate-300 font-medium hover:underline cursor-pointer shrink-0"
                            style={{ backgroundColor: "#f1f5f9", borderColor: "#cbd5e1", color: "#1e293b" }}
                            title={normalizeGithubUrl(resumeData.personal.github)}
                          >
                            <Code2 className="h-3 w-3 shrink-0" style={{ color: "#1e293b" }} />
                            <span className="leading-none">{formatGithubDisplay(resumeData.personal.github)}</span>
                          </a>
                        )}
                        {resumeData.personal.portfolio && (
                          <a
                            href={normalizeWebUrl(resumeData.personal.portfolio)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] leading-none text-emerald-800 border border-emerald-200 font-medium hover:underline cursor-pointer shrink-0"
                            style={{ backgroundColor: "#ecfdf5", borderColor: "#a7f3d0", color: "#065f46" }}
                            title={normalizeWebUrl(resumeData.personal.portfolio)}
                          >
                            <Globe className="h-3 w-3 shrink-0" style={{ color: "#059669" }} />
                            <span className="leading-none">{formatWebDisplay(resumeData.personal.portfolio)}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Dynamic Sections ordered by user preference */}
                    {sectionOrder.map((secId) => (
                      <React.Fragment key={secId}>
                        {renderModernSection(secId)}
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {/* ─────────────────────────────────────────────────────────────────── */}
                {/* TEMPLATE 2: ATS MINIMALIST (Strict Classic Monochrome)              */}
                {/* ─────────────────────────────────────────────────────────────────── */}
                {template === "minimalist" && (
                  <div
                    className="w-full min-h-[1123px] print:min-h-0 print:h-auto bg-white p-9 shadow-xl sm:shadow-2xl rounded-2xl border border-slate-200 text-black space-y-3 print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-full font-sans leading-relaxed"
                    style={{ backgroundColor: "#ffffff", color: "#000000" }}
                  >
                    {/* Centered Traditional ATS Header */}
                    <div className="text-center pb-2 border-b border-black" style={{ borderColor: "#000000" }}>
                      <h1 className="text-3xl font-black uppercase text-black tracking-tight" style={{ color: "#000000" }}>
                        {resumeData.personal.fullName || "YOUR FULL NAME"}
                      </h1>
                      {(resumeData.personal.headline || resumeData.personal.totalExperience) && (
                        <div className="text-xs font-bold text-black uppercase tracking-wider mt-1" style={{ color: "#000000" }}>
                          {[resumeData.personal.headline, experienceLine(resumeData.personal.totalExperience)].filter(Boolean).join(" · ")}
                        </div>
                      )}

                      {/* Single Line Clean Pipe Separators */}
                      <div className="flex flex-wrap justify-center items-center gap-x-2 gap-y-0.5 text-xs text-black pt-1.5 font-normal" style={{ color: "#000000" }}>
                        {resumeData.personal.email && (
                          <a
                            href={`mailto:${resumeData.personal.email}`}
                            className="hover:underline text-black font-normal"
                            style={{ color: "#000000" }}
                          >
                            {resumeData.personal.email}
                          </a>
                        )}
                        {resumeData.personal.phone && (
                          <span>
                            •{" "}
                            <a
                              href={`tel:${resumeData.personal.phone}`}
                              className="hover:underline text-black font-normal"
                              style={{ color: "#000000" }}
                            >
                              {resumeData.personal.phone}
                            </a>
                          </span>
                        )}
                        {resumeData.personal.location && <span>• {resumeData.personal.location}</span>}
                        {resumeData.personal.linkedin && (
                          <span>
                            •{" "}
                            <a
                              href={normalizeLinkedInUrl(resumeData.personal.linkedin)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline text-black font-normal"
                              style={{ color: "#000000" }}
                              title={normalizeLinkedInUrl(resumeData.personal.linkedin)}
                            >
                              {formatLinkedInDisplay(resumeData.personal.linkedin)}
                            </a>
                          </span>
                        )}
                        {resumeData.personal.github && (
                          <span>
                            •{" "}
                            <a
                              href={normalizeGithubUrl(resumeData.personal.github)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline text-black font-normal"
                              style={{ color: "#000000" }}
                              title={normalizeGithubUrl(resumeData.personal.github)}
                            >
                              {formatGithubDisplay(resumeData.personal.github)}
                            </a>
                          </span>
                        )}
                        {resumeData.personal.portfolio && (
                          <span>
                            •{" "}
                            <a
                              href={normalizeWebUrl(resumeData.personal.portfolio)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline text-black font-normal"
                              style={{ color: "#000000" }}
                              title={normalizeWebUrl(resumeData.personal.portfolio)}
                            >
                              {formatWebDisplay(resumeData.personal.portfolio)}
                            </a>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Dynamic Sections ordered by user preference */}
                    {sectionOrder.map((secId) => (
                      <React.Fragment key={secId}>
                        {renderMinimalistSection(secId)}
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {/* ─────────────────────────────────────────────────────────────────── */}
                {/* TEMPLATE 3: EXECUTIVE PRO (Serif Two-Column Sidebar Layout)         */}
                {/* ─────────────────────────────────────────────────────────────────── */}
                {template === "executive" && (
                  <div
                    className="w-full min-h-[1123px] print:min-h-0 print:h-auto bg-white p-8 shadow-xl sm:shadow-2xl rounded-2xl border-t-8 border-t-slate-900 border border-slate-200 text-slate-900 space-y-4 print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-full font-serif"
                    style={{ borderTopColor: "#0f172a", backgroundColor: "#ffffff", color: "#0f172a" }}
                  >
                    {/* Editorial Serif Header */}
                    <div className="border-b-2 border-slate-900 pb-3" style={{ borderColor: "#0f172a" }}>
                      <h1 className="text-4xl font-normal tracking-wide text-slate-900" style={{ color: "#0f172a" }}>
                        {resumeData.personal.fullName || "Your Full Name"}
                      </h1>
                      <div className="mt-1 font-sans text-xs uppercase tracking-widest font-bold text-slate-600" style={{ color: "#475569" }}>
                        {resumeData.personal.headline || "Executive Engineering Leader"}
                        {experienceLine(resumeData.personal.totalExperience) && ` · ${experienceLine(resumeData.personal.totalExperience)}`}
                      </div>
                    </div>

                    {/* 2-Column Asymmetrical Grid */}
                    <div className="grid grid-cols-12 gap-5 items-start font-sans">
                      {/* Left Column (4 Cols): Contact, Skills, Education, Certs */}
                      <div className="col-span-4 bg-slate-50/80 p-4 rounded-xl border border-slate-200/80 space-y-4 text-xs" style={{ backgroundColor: "#F8FAFC", borderColor: "#E2E8F0" }}>
                        {/* Contact */}
                        <div className="space-y-2">
                          <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1" style={{ color: "#0F172A", borderColor: "#CBD5E1" }}>
                            Contact Info
                          </h3>
                          <div className="space-y-1.5 text-slate-700 text-[11px]" style={{ color: "#334155" }}>
                            {resumeData.personal.email && (
                              <div className="flex items-center gap-1.5" style={{ color: "#334155" }}>
                                <Mail className="h-3.5 w-3.5 text-slate-500 shrink-0" style={{ color: "#64748B" }} />
                                <a href={`mailto:${resumeData.personal.email}`} className="break-all hover:underline" style={{ color: "#334155" }}>
                                  {resumeData.personal.email}
                                </a>
                              </div>
                            )}
                            {resumeData.personal.phone && (
                              <div className="flex items-center gap-1.5" style={{ color: "#334155" }}>
                                <Phone className="h-3.5 w-3.5 text-slate-500 shrink-0" style={{ color: "#64748B" }} />
                                <a href={`tel:${resumeData.personal.phone}`} className="hover:underline" style={{ color: "#334155" }}>
                                  {resumeData.personal.phone}
                                </a>
                              </div>
                            )}
                            {resumeData.personal.location && (
                              <div className="flex items-center gap-1.5" style={{ color: "#334155" }}>
                                <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" style={{ color: "#64748B" }} />
                                <span>{resumeData.personal.location}</span>
                              </div>
                            )}
                            {resumeData.personal.linkedin && (
                              <div className="flex items-center gap-1.5 text-slate-900 font-semibold" style={{ color: "#0F172A" }}>
                                <Link2 className="h-3.5 w-3.5 text-slate-500 shrink-0" style={{ color: "#64748B" }} />
                                <a
                                  href={normalizeLinkedInUrl(resumeData.personal.linkedin)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="break-all hover:underline"
                                  style={{ color: "#0F172A" }}
                                  title={normalizeLinkedInUrl(resumeData.personal.linkedin)}
                                >
                                  {formatLinkedInDisplay(resumeData.personal.linkedin)}
                                </a>
                              </div>
                            )}
                            {resumeData.personal.github && (
                              <div className="flex items-center gap-1.5 text-slate-900 font-semibold" style={{ color: "#0F172A" }}>
                                <Code2 className="h-3.5 w-3.5 text-slate-500 shrink-0" style={{ color: "#64748B" }} />
                                <a
                                  href={normalizeGithubUrl(resumeData.personal.github)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="break-all hover:underline"
                                  style={{ color: "#0F172A" }}
                                  title={normalizeGithubUrl(resumeData.personal.github)}
                                >
                                  {formatGithubDisplay(resumeData.personal.github)}
                                </a>
                              </div>
                            )}
                            {resumeData.personal.portfolio && (
                              <div className="flex items-center gap-1.5 text-slate-900 font-semibold" style={{ color: "#0F172A" }}>
                                <Globe className="h-3.5 w-3.5 text-slate-500 shrink-0" style={{ color: "#64748B" }} />
                                <a
                                  href={normalizeWebUrl(resumeData.personal.portfolio)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="break-all hover:underline"
                                  style={{ color: "#0F172A" }}
                                  title={normalizeWebUrl(resumeData.personal.portfolio)}
                                >
                                  {formatWebDisplay(resumeData.personal.portfolio)}
                                </a>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Dynamic Left Column Sections */}
                        {sectionOrder
                          .filter((secId) => ["skills", "education", "certifications"].includes(secId))
                          .map((secId) => (
                            <React.Fragment key={secId}>
                              {renderExecutiveLeftSection(secId)}
                            </React.Fragment>
                          ))}
                      </div>

                      {/* Right Column (8 Cols): Dynamic Sections */}
                      <div className="col-span-8 space-y-3.5">
                        {sectionOrder
                          .filter((secId) => ["summary", "experience", "projects"].includes(secId))
                          .map((secId) => (
                            <React.Fragment key={secId}>
                              {renderExecutiveRightSection(secId)}
                            </React.Fragment>
                          ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* Floating Mobile Action Button (Switch to Preview) */}
      {mobileTab === "edit" && (
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className="lg:hidden fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full bg-[#1E5EFF] text-white px-5 py-3.5 shadow-2xl font-bold text-xs hover:bg-blue-700 active:scale-95 transition-all cursor-pointer print:hidden"
        >
          <Eye className="h-4 w-4" />
          <span>View Resume Preview</span>
        </button>
      )}
    </>
  );
}
