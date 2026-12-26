"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Library,
  RefreshCw,
  Search,
  Shield,
  Users,
  X,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { apiFetch } from "@/lib/api/base-url";

interface ActivityLogItem {
  id: string;
  actorId: string;
  actorRole?: string;
  actorName?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  entityName?: string;
  description: string;
  courseName?: string;
  batchTiming?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

const CATEGORIES = [
  { id: "ALL", label: "All activity", icon: Activity, query: {} },
  { id: "STUDENTS", label: "Students", icon: Users, query: { role: "STUDENT" } },
  { id: "TUTORS", label: "Tutors", icon: GraduationCap, query: { role: "INSTRUCTOR" } },
  { id: "ENROLLMENTS", label: "Enrollments", icon: BookOpen, query: { action: "COURSE_ENROLLED" } },
  { id: "ASSIGNMENTS", label: "Assignments", icon: ClipboardCheck, query: { entityType: "ASSIGNMENT" } },
  { id: "COURSES", label: "Courses", icon: Library, query: { entityType: "COURSE" } },
  { id: "RESUME", label: "Resume maker", icon: FileText, query: { entityType: "RESUME" } },
  { id: "INTERVIEW", label: "AI interviews", icon: BrainCircuit, query: { entityType: "AI_INTERVIEW" } },
] as const;
type CategoryId = (typeof CATEGORIES)[number]["id"];

/** The icon and colour that tell one kind of event from another at a glance. */
function toneOf(action: string) {
  const a = action.toUpperCase();
  if (/RESUME/.test(a)) return { icon: FileText, box: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" };
  if (/INTERVIEW/.test(a)) return { icon: BrainCircuit, box: "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300" };
  if (/ENROLL|SIGNUP|REGISTER/.test(a)) return { icon: BookOpen, box: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" };
  if (/SUBMIT|COMPLETED|REVIEW|GRADE/.test(a)) return { icon: ClipboardCheck, box: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300" };
  return { icon: Activity, box: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" };
}

const sentence = (value: string) => {
  const words = value.replace(/_/g, " ").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const actorOf = (log: ActivityLogItem) => log.actorName || log.actorEmail || "Unknown user";
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function dayOf(iso: string) {
  const date = new Date(iso);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === new Date().toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default function AdminActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [category, setCategory] = useState<CategoryId>("ALL");
  const [typed, setTyped] = useState("");
  const [request, setRequest] = useState({ page: 1, search: "", nonce: 0 });
  const [selected, setSelected] = useState<ActivityLogItem | null>(null);
  const listTop = useRef<HTMLDivElement>(null);

  // Search once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => {
      const search = typed.trim();
      setRequest((r) => (r.search === search ? r : { ...r, page: 1, search }));
    }, 350);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    let current = true;
    const load = async () => {
      setStatus("loading");
      try {
        const params = new URLSearchParams({
          page: String(request.page),
          limit: "25",
          ...(request.search && { search: request.search }),
          ...CATEGORIES.find((c) => c.id === category)?.query,
        });
        const res = await apiFetch(`/activity-logs?${params}`);
        if (!res.ok) throw new Error(`Activity log answered ${res.status}`);
        const data = await res.json();
        if (!current) return;
        setLogs(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setStatus("ready");
      } catch {
        if (current) setStatus("failed");
      }
    };
    void load();
    return () => {
      current = false;
    };
  }, [category, request]);

  const days = useMemo(() => {
    const groups: { day: string; items: ActivityLogItem[] }[] = [];
    for (const log of logs) {
      const day = dayOf(log.timestamp);
      if (groups.at(-1)?.day === day) groups.at(-1)!.items.push(log);
      else groups.push({ day, items: [log] });
    }
    return groups;
  }, [logs]);

  const choose = (id: CategoryId) => {
    setCategory(id);
    setRequest((r) => ({ ...r, page: 1 }));
  };
  const goTo = (page: number) => {
    setRequest((r) => ({ ...r, page }));
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const loading = status === "loading";
  const field =
    "h-11 w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-surface-secondary dark:text-white";
  const pageButton =
    "inline-flex h-10 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-surface-secondary dark:text-slate-200 dark:hover:bg-white/5";

  return (
    <>
      <DashboardTopbar title="Activity log" subtitle="" />

      <div className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 pb-24 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-label="Search the activity log"
              placeholder="Search a person, action or course"
              className={`${field} pl-10 pr-3`}
            />
          </div>
          <button
            type="button"
            onClick={() => setRequest((r) => ({ ...r, nonce: r.nonce + 1 }))}
            disabled={loading}
            aria-label="Refresh"
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-60 sm:ml-auto dark:border-slate-700 dark:bg-surface-secondary dark:text-slate-200 dark:hover:bg-white/5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Phone: one picker. Larger screens: every category, wrapping instead of scrolling. */}
        <div className="relative sm:hidden">
          <select
            value={category}
            onChange={(e) => choose(e.target.value as CategoryId)}
            aria-label="Kind of activity"
            className={`${field} appearance-none pl-3.5 pr-10 font-semibold`}
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </div>
        <div className="hidden flex-wrap gap-2 sm:flex">
          {CATEGORIES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={category === id}
              onClick={() => choose(id)}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition active:scale-95 ${
                category === id
                  ? "bg-[#2563EB] text-white shadow-md shadow-blue-600/25"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-surface-secondary dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-white/5"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <div ref={listTop} className="scroll-mt-24" aria-busy={loading}>
          {status === "failed" ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center dark:border-rose-900 dark:bg-rose-950/30">
              <AlertCircle className="h-7 w-7 text-rose-600 dark:text-rose-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">The activity log could not be loaded.</p>
              <button type="button" className={pageButton} onClick={() => setRequest((r) => ({ ...r, nonce: r.nonce + 1 }))}>
                Try again
              </button>
            </div>
          ) : loading && logs.length === 0 ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex animate-pulse items-center gap-3 rounded-2xl bg-white p-4 dark:bg-surface-secondary">
                  <div className="h-10 w-10 shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-4/5 rounded bg-slate-100 dark:bg-slate-800/60" />
                  </div>
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
              <Shield className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 font-bold text-slate-900 dark:text-white">No activity found</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Try another word or another kind of activity.</p>
            </div>
          ) : (
            <div className={`space-y-6 transition-opacity ${loading ? "opacity-50" : ""}`}>
              {days.map(({ day, items }) => (
                <section key={`${day}-${items[0].id}`}>
                  <h2 className="mb-2 px-1 text-sm font-bold text-slate-900 dark:text-white">{day}</h2>
                  <ul className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
                    {items.map((log) => {
                      const { icon: Icon, box } = toneOf(log.action);
                      return (
                        <li key={log.id} className="border-b border-slate-100 last:border-b-0 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => setSelected(log)}
                            className="group grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-3.5 text-left transition hover:bg-slate-50 focus-visible:bg-blue-50 focus-visible:outline-none lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,220px)_auto_auto] lg:items-center lg:gap-x-4 dark:hover:bg-white/[0.04] dark:focus-visible:bg-blue-950/40"
                          >
                            <span className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${box}`}>
                              <Icon className="h-5 w-5" />
                            </span>
                            <span className="min-w-0">
                              <span className="flex flex-wrap items-baseline gap-x-2">
                                <span className="break-words text-sm font-bold text-slate-900 dark:text-white">{actorOf(log)}</span>
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{sentence(log.actorRole || "User")}</span>
                              </span>
                              <span className="mt-0.5 line-clamp-2 break-words text-sm text-slate-700 dark:text-slate-300">{log.description}</span>
                              {log.courseName && (
                                <span className="mt-1 block break-words text-xs font-medium text-slate-500 lg:hidden dark:text-slate-400">{log.courseName}</span>
                              )}
                            </span>
                            <span className="hidden min-w-0 text-xs text-slate-600 lg:block dark:text-slate-400">
                              <span className="block font-semibold text-slate-800 dark:text-slate-200">{sentence(log.action)}</span>
                              {log.courseName && <span className="line-clamp-1 break-all">{log.courseName}</span>}
                            </span>
                            <time dateTime={log.timestamp} className="whitespace-nowrap pt-0.5 text-xs tabular-nums text-slate-500 lg:w-16 lg:pt-0 lg:text-right dark:text-slate-400">
                              {timeOf(log.timestamp)}
                            </time>
                            <ChevronRight className="hidden h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 lg:block" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        {status !== "failed" && totalPages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3">
            <button type="button" disabled={request.page <= 1 || loading} onClick={() => goTo(request.page - 1)} className={pageButton}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <span className="text-center text-sm tabular-nums text-slate-600 dark:text-slate-400">
              Page <strong className="text-slate-900 dark:text-white">{request.page}</strong> of {totalPages}
              <span className="hidden sm:inline"> ({total.toLocaleString("en-IN")} entries)</span>
            </span>
            <button type="button" disabled={request.page >= totalPages || loading} onClick={() => goTo(request.page + 1)} className={pageButton}>
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </nav>
        )}
      </div>

      {selected && <ActivityDetails log={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

/** Everything recorded about one event: a sheet from the bottom on phones, a dialog on larger screens. */
function ActivityDetails({ log, onClose }: { log: ActivityLogItem; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const { icon: Icon, box } = toneOf(log.action);
  const facts: [string, React.ReactNode][] = [
    ["Person", actorOf(log)],
    ["Email", log.actorEmail],
    ["Role", log.actorRole && sentence(log.actorRole)],
    ["Date and time", new Date(log.timestamp).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })],
    ["Course", log.courseName],
    ["Batch", log.batchTiming],
    ["Record", [sentence(log.entityType || ""), log.entityName].filter(Boolean).join(": ")],
    ["Record ID", log.entityId],
    ["Event ID", log.id],
  ];
  const extra = Object.entries(log.metadata || {}).filter(([, v]) => v !== null && v !== undefined && v !== "");

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Activity details">
      <div className="animate-in fade-in absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-in slide-in-from-bottom-8 fade-in relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl duration-300 sm:max-w-lg sm:rounded-3xl dark:bg-surface-elevated">
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-300 sm:hidden dark:bg-slate-600" />
        <div className="flex items-start gap-3 p-5 pb-4">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${box}`}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="break-words font-bold text-slate-900 dark:text-white">{sentence(log.action)}</h3>
            <p className="mt-0.5 break-words text-sm text-slate-600 dark:text-slate-300">{log.description}</p>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <dl className="overflow-y-auto border-t border-slate-100 px-5 pb-6 dark:border-slate-800">
          {[...facts, ...extra.map(([k, v]) => [sentence(k.replace(/([a-z])([A-Z])/g, "$1 $2")), typeof v === "object" ? JSON.stringify(v) : String(v)] as [string, string])]
            .filter(([, value]) => value)
            .map(([label, value], i) => (
              <div key={`${label}-${i}`} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b border-slate-100 py-2.5 text-sm last:border-b-0 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="break-words font-medium text-slate-900 dark:text-slate-100">{value}</dd>
              </div>
            ))}
        </dl>
      </div>
    </div>
  );
}
