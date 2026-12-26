"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  CheckCircle2,
  Clock,
  Plus,
  HelpCircle,
  FileQuestion,
  ArrowRight,
  User,
  Search,
  RefreshCw,
  ArrowLeft,
  FileText,
  AlertCircle,
  ShieldCheck,
  Calendar,
  Eye,
  CheckCircle,
  Repeat,
  Layers,
  Sparkles,
  Trash2,
  XCircle,
  FileCheck,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { TiltCard } from "@/components/interactions/tilt-card";
import { Reveal } from "@/lib/motion/reveal";
import {
  fetchAdminTasks,
  type IndividualTask,
  type ReusableAssessment,
  getStoredMasterAssessments,
  fetchAllReusableAssessments,
  deleteAdminTask,
  deleteStoredMasterAssessment,
} from "@/lib/data/tasks-api";
import { CreateTaskModal } from "@/components/admin/create-task-modal";
import { ReviewTaskModal } from "@/components/admin/review-task-modal";
import { AddStudentsModal } from "@/components/admin/add-students-modal";
import { AiAssessmentTemplates } from "@/components/admin/ai-assessment-templates";
import { AssessmentOverview } from "@/components/admin/assessment-overview";
import { SaveTemplateButton } from "@/components/admin/question-templates/save-template-dialog";
import { groupAssessments, type AssessmentGroup } from "@/lib/data/assessment-groups";
import { normalizeTaskQuestion } from "@/lib/data/tasks-api";

function matchesGroupStatus(g: AssessmentGroup, status: string) {
  if (status === "PENDING") return g.pending > 0;
  if (status === "SUBMITTED") return g.awaitingReview > 0;
  if (status === "COMPLETED") return g.status === "COMPLETED";
  return true;
}

export default function AdminAssessmentsPage() {
  const [tasks, setTasks] = useState<IndividualTask[]>([]);
  const [reusableList, setReusableList] = useState<ReusableAssessment[]>([]);
  const [activeView, setActiveView] = useState<"ASSIGNMENTS" | "TEMPLATES" | "AI">("ASSIGNMENTS");
  
  /** The assessment whose students are being inspected; null shows the overview. */
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "ai") setActiveView("AI");
    setOpenKey(params.get("assessment"));
  }, []);

  const openAssessment = (key: string | null) => {
    setOpenKey(key);
    setStatusFilter("ALL");
    setSearchQuery("");
    const url = new URL(window.location.href);
    if (key) url.searchParams.set("assessment", key);
    else url.searchParams.delete("assessment");
    window.history.replaceState(null, "", url.toString());
  };

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedCourse, setSelectedCourse] = useState<string>("ALL");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isReuseMode, setIsReuseMode] = useState(false);
  const [reassignAssessment, setReassignAssessment] = useState<ReusableAssessment | null>(null);
  const [reviewingTask, setReviewingTask] = useState<IndividualTask | null>(null);
  const [addStudentsTask, setAddStudentsTask] = useState<IndividualTask | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadTasks = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      // 1. Immediately populate from local cache
      const cachedReusable = getStoredMasterAssessments();
      setReusableList(cachedReusable);

      // 2. Load live tasks and full aggregated reusable assessments from all courses
      const [data, reusable] = await Promise.all([
        fetchAdminTasks(),
        fetchAllReusableAssessments(),
      ]);
      setTasks(data);
      if (reusable && reusable.length > 0) {
        setReusableList(reusable);
      }
      if (isManual) {
        showToast(`Loaded ${data.length} student assignments and ${reusable.length} course assessments.`);
      }
    } catch (err) {
      console.error("Failed to load tasks:", err);
      if (isManual) showToast("Error connecting to tasks database.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTasks(false);
  }, [loadTasks]);

  // Helper to normalize task status safely
  const getNormalizedAdminStatus = (status?: string, submission?: any): "PENDING" | "SUBMITTED" | "COMPLETED" | "FAILED" => {
    const raw = String(status || "").trim().toUpperCase();
    if (raw === "COMPLETED" || raw === "REVIEWED") return "COMPLETED";
    if (raw === "FAILED") return "FAILED";
    if (raw === "SUBMITTED" || (submission && submission.submittedAt)) return "SUBMITTED";
    return "PENDING";
  };

  const groups = useMemo(() => groupAssessments(tasks), [tasks]);
  const openGroup = openKey ? groups.find((g) => g.key === openKey) ?? null : null;

  // Derived Metrics from live DB tasks
  const totalTasks = tasks.length;
  const pendingCount = tasks.filter((t) => getNormalizedAdminStatus(t.status, t.submission) === "PENDING").length;
  const submittedCount = tasks.filter((t) => getNormalizedAdminStatus(t.status, t.submission) === "SUBMITTED").length;
  const completedCount = tasks.filter((t) => getNormalizedAdminStatus(t.status, t.submission) === "COMPLETED").length;

  // Status tab counts follow what is on screen: assessments, or one assessment's students.
  const scopedCount = (status: string) =>
    openGroup
      ? openGroup.tasks.filter((t) => status === "ALL" || getNormalizedAdminStatus(t.status, t.submission) === status).length
      : groups.filter((g) => matchesGroupStatus(g, status)).length;

  // Distinct courses for dropdown filter
  const uniqueCourses = useMemo(() => {
    const set = new Set<string>();
    groups.forEach((g) => set.add(g.courseTitle));
    return Array.from(set).sort();
  }, [groups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return groups.filter(
      (g) =>
        matchesGroupStatus(g, statusFilter) &&
        (selectedCourse === "ALL" || g.courseTitle === selectedCourse) &&
        (!q ||
          g.title.toLowerCase().includes(q) ||
          g.courseTitle.toLowerCase().includes(q) ||
          g.tasks.some(
            (t) => t.assignedStudentEmail?.toLowerCase().includes(q) || t.assignedStudentName?.toLowerCase().includes(q),
          )),
    );
  }, [groups, statusFilter, selectedCourse, searchQuery]);

  // Filtered List with course and student search
  const filteredTasks = useMemo(() => {
    let list = openGroup ? openGroup.tasks : [];

    if (statusFilter !== "ALL") {
      list = list.filter((t) => getNormalizedAdminStatus(t.status, t.submission) === statusFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((t) => {
        const titleMatch = t.title.toLowerCase().includes(q);
        const emailMatch =
          (t.assignedStudentEmail || "").toLowerCase().includes(q) ||
          (t.assignedStudentName || "").toLowerCase().includes(q);
        const idMatch = t.assignedStudentId ? t.assignedStudentId.toLowerCase().includes(q) : false;
        const courseMatch = t.courseTitle ? t.courseTitle.toLowerCase().includes(q) : false;
        const descMatch = t.description ? t.description.toLowerCase().includes(q) : false;
        return titleMatch || emailMatch || idMatch || courseMatch || descMatch;
      });
    }

    return list;
  }, [openGroup, statusFilter, searchQuery]);

  const handleOpenAssignModal = (tpl?: ReusableAssessment, isReuse?: boolean) => {
    if (tpl && (tpl.questions?.length || 0) === 0) {
      showToast("This assessment has no questions yet. Add questions before assigning it.");
      return;
    }
    setReassignAssessment(tpl || null);
    setIsReuseMode(Boolean(isReuse || tpl));
    setIsCreateModalOpen(true);
  };

  const handleReassignFromTask = (task: IndividualTask) => {
    const tpl: ReusableAssessment = {
      id: `asm-${Date.now()}`,
      title: task.title,
      description: task.description,
      instructions: task.instructions,
      courseId: task.courseId,
      courseTitle: task.courseTitle,
      dueDate: task.dueDate,
      requiredFiles: task.requiredFiles,
      questions: task.questions,
      timesAssigned: 1,
      assignedStudents: [task.assignedStudentEmail],
      createdAt: task.createdAt,
    };
    setReassignAssessment(tpl);
    setIsReuseMode(true);
    setIsCreateModalOpen(true);
  };

  const handleDeleteTask = async (task: IndividualTask) => {
    const studentInfo = task.assignedStudentEmail || "this student";
    const confirmed = window.confirm(
      `Are you sure you want to delete "${task.title}" assigned to ${studentInfo}?\n\nThis will permanently delete the assessment from the database and remove it from the student workspace.`
    );
    if (!confirmed) return;

    setDeletingTaskId(task.id);
    try {
      const res = await deleteAdminTask(task.id);
      if (res.success) {
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
        showToast(`Assessment task for ${studentInfo} has been permanently deleted.`);
      } else {
        showToast(res.error || "Failed to delete task.");
      }
    } catch (err: any) {
      showToast(err?.message || "Error deleting task.");
    } finally {
      setDeletingTaskId(null);
    }
  };

  const handleDeleteTemplate = (tpl: ReusableAssessment) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete template "${tpl.title}"?`
    );
    if (!confirmed) return;
    deleteStoredMasterAssessment(tpl.id);
    setReusableList((prev) => prev.filter((t) => t.id !== tpl.id));
    showToast(`Template "${tpl.title}" removed.`);
  };

  return (
    <>
      <DashboardTopbar
        title="Assessments & Student Assignments"
        subtitle="Create, assign and review assessments."
        userInitials="AD"
      />

      <div className="flex-1 space-y-5 p-3 sm:p-6 lg:p-8 lg:pt-4">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-blue-200 dark:border-blue-800 bg-white/95 dark:bg-surface-hover/95 px-5 py-3.5 text-xs font-bold text-[#2563EB] dark:text-blue-400 shadow-2xl backdrop-blur-md animate-in fade-in">
            <CheckCircle2 className="h-4 w-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* View Mode Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-elevated p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveView("ASSIGNMENTS")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeView === "ASSIGNMENTS"
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              Assessments ({groups.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView("TEMPLATES")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeView === "TEMPLATES"
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              Reusable Assessments ({reusableList.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView("AI")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeView === "AI"
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              Question Templates
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadTasks(true)}
              disabled={isRefreshing}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-elevated px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-xs hover:bg-slate-50 dark:hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh task assignments"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-[#2563EB]" : ""}`} />
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </button>

            <Link
              href="/admin/assessments/questions"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#2563EB] hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-400 dark:hover:bg-blue-900/50 transition-all cursor-pointer"
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>Question Bank</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                handleOpenAssignModal(undefined, true);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#2563EB] hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-400 dark:hover:bg-blue-900/50 transition-all cursor-pointer shadow-xs"
              title="Reuse an existing course assignment or created assessment"
            >
              <Repeat className="h-4 w-4" />
              <span>Reuse Existing Assignment</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenAssignModal()}
              className="flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Create &amp; Assign Assessment</span>
            </button>
          </div>
        </div>

        {/* Live Metric Cards */}
        <Reveal variant="stagger" className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
          <TiltCard>
            <div className="rounded-2xl border border-white/70 bg-white/75 p-3.5 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-surface-secondary dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">Total Assigned</span>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400">
                  <ClipboardCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                {totalTasks}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-slate-500 font-medium">Student attempt records</div>
            </div>
          </TiltCard>

          <TiltCard>
            <div className="rounded-2xl border border-white/70 bg-white/75 p-3.5 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-surface-secondary dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">Pending</span>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">{pendingCount}</div>
              <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-slate-500 font-medium">Awaiting student work</div>
            </div>
          </TiltCard>

          <TiltCard>
            <div className="rounded-2xl border border-white/70 bg-white/75 p-3.5 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-surface-secondary dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">Submitted</span>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                  <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400">{submittedCount}</div>
              <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-indigo-600 font-semibold">Requires faculty review</div>
            </div>
          </TiltCard>

          <TiltCard>
            <div className="rounded-2xl border border-white/70 bg-white/75 p-3.5 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-surface-secondary dark:shadow-none">
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">Completed</span>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">{completedCount}</div>
              <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-emerald-600 font-semibold">Evaluated &amp; feedback sent</div>
            </div>
          </TiltCard>
        </Reveal>

        {activeView === "AI" ? (
          <AiAssessmentTemplates
            aiStudioHref="/admin/ai-studio"
            onToast={showToast}
          />
        ) : activeView === "TEMPLATES" ? (
          /* REUSABLE ASSESSMENTS LIBRARY VIEW */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Reusable Master Assessments
                </h3>
                <p className="text-xs text-slate-500">
                  Select any assessment below to assign to single or multiple students at once without recreating questions.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenAssignModal()}
                className="flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Master Assessment</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {reusableList.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-surface-secondary p-4 shadow-sm hover:shadow-md transition-all space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 px-2.5 py-0.5 text-[10px] font-bold border border-blue-200 dark:border-blue-800/60">
                        {tpl.courseTitle || "All Courses"}
                      </span>
                      <span className="text-[11px] text-slate-400 font-semibold">
                        {tpl.questions?.length || 0} Questions
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {tpl.title}
                    </h4>

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-medium">
                      Assigned <span className="font-bold text-slate-700 dark:text-slate-300">{tpl.timesAssigned}</span> time(s)
                    </span>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {(tpl.questions?.length || 0) > 0 && (
                        <SaveTemplateButton
                          source="ASSESSMENT"
                          label="Template"
                          defaults={{
                            title: tpl.title,
                            description: tpl.description,
                            courseId: tpl.courseId,
                            courseTitle: tpl.courseTitle,
                          }}
                          getQuestions={() => (tpl.questions ?? []).map((q, i) => normalizeTaskQuestion(q, i))}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl)}
                        title="Delete template"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenAssignModal(tpl)}
                        disabled={(tpl.questions?.length || 0) === 0}
                        title={
                          (tpl.questions?.length || 0) === 0
                            ? "Add questions to this assessment before assigning it"
                            : "Assign to students"
                        }
                        className="flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400 disabled:hover:bg-slate-300"
                      >
                        <Repeat className="h-3 w-3" />
                        <span>Assign to Students</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* STUDENT ASSIGNMENTS & ATTEMPTS VIEW */
          <div className="space-y-4">
            {openGroup && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-surface-secondary">
                <button
                  type="button"
                  onClick={() => openAssessment(null)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> All assessments
                </button>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">{openGroup.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {openGroup.courseTitle} · {openGroup.type} · Created{" "}
                      {new Date(openGroup.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <SaveTemplateButton
                      source="ASSESSMENT"
                      defaults={{
                        title: openGroup.title,
                        description: openGroup.tasks[0]?.description,
                        courseId: openGroup.tasks[0]?.courseId,
                        courseTitle: openGroup.tasks[0]?.courseTitle,
                      }}
                      getQuestions={() => (openGroup.tasks[0]?.questions ?? []).map((q, i) => normalizeTaskQuestion(q, i))}
                    />
                    <button
                      type="button"
                      onClick={() => setAddStudentsTask(openGroup.tasks[0])}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add students
                    </button>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    ["Assigned", openGroup.assigned],
                    ["Completed", openGroup.completed],
                    ["Pending", openGroup.pending],
                    ["Completion", `${openGroup.completionPercent}%`],
                    ["Average score", openGroup.averageScore === null ? "—" : `${openGroup.averageScore}/100`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-surface-elevated">
                      <dt className="text-[10.5px] font-semibold text-slate-500">{label}</dt>
                      <dd className="text-lg font-black text-slate-900 dark:text-white">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Search and Filters Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={openGroup ? "Search students by name or email..." : "Search by assessment, course, or student..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-elevated pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#2563EB] transition-all"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Course Dropdown Filter */}
                <div className={openGroup ? "hidden" : "relative max-w-full"}>
                  <select
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                    className="appearance-none rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-elevated px-3 py-2 pr-8 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-xs outline-none cursor-pointer"
                  >
                    <option value="ALL">All Courses ({uniqueCourses.length})</option>
                    {uniqueCourses.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-elevated p-1 shadow-xs overflow-x-auto">
                  {[
                    { id: "ALL", label: `All (${scopedCount("ALL")})` },
                    { id: "PENDING", label: `Pending (${scopedCount("PENDING")})` },
                    { id: "SUBMITTED", label: `${openGroup ? "Submitted" : "Needs review"} (${scopedCount("SUBMITTED")})` },
                    { id: "COMPLETED", label: `Completed (${scopedCount("COMPLETED")})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        statusFilter === tab.id
                          ? "bg-[#2563EB] text-white shadow-xs"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RESPONSIVE TABLE & CARD CONTAINER */}
            <div className="rounded-2xl border border-white/70 bg-white/80 p-3 sm:p-5 shadow-[0_8px_30px_rgb(20,50,100,0.06)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-surface-secondary dark:shadow-none overflow-hidden">
              {!openGroup ? (
                <AssessmentOverview
                  groups={filteredGroups}
                  loading={isLoading}
                  emptyMessage={
                    groups.length > 0
                      ? "No assessments match your filters."
                      : "Click 'Create & Assign Assessment' above to assign to students."
                  }
                  onOpen={openAssessment}
                />
              ) : (
              <>
              {/* DESKTOP TABLE VIEW (Visible on md and larger) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs table-fixed">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      <th className="pb-3 pr-3 pl-0 w-[30%]">Task &amp; Assigned Student</th>
                      <th className="px-3 pb-3 w-[22%]">Course / Track</th>
                      <th className="px-3 pb-3 w-[15%]">Due Date</th>
                      <th className="px-3 pb-3 text-center w-[11%]">Status</th>
                      <th className="px-3 pb-3 text-center w-[10%]">Score / Grade</th>
                      <th className="pr-1 pb-3 pl-3 text-right w-[12%]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {isLoading ? (
                      [1, 2, 3].map((i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="py-4 pr-3 pl-0">
                            <div className="h-4 w-44 rounded bg-slate-200 dark:bg-slate-700" />
                            <div className="h-3 w-32 rounded bg-slate-100 dark:bg-slate-800 mt-1" />
                          </td>
                          <td className="px-3 py-4"><div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-700" /></td>
                          <td className="px-3 py-4"><div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-700" /></td>
                          <td className="px-3 py-4"><div className="h-6 w-18 rounded bg-slate-200 dark:bg-slate-700 mx-auto" /></td>
                          <td className="px-3 py-4"><div className="h-3.5 w-10 rounded bg-slate-200 dark:bg-slate-700 mx-auto" /></td>
                          <td className="pr-1 py-4 pl-3 text-right"><div className="h-8 w-20 rounded bg-slate-200 dark:bg-slate-700 inline-block" /></td>
                        </tr>
                      ))
                    ) : filteredTasks.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <ClipboardCheck className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                            <span className="font-bold text-slate-700 dark:text-slate-200">No student tasks found</span>
                            <span className="text-xs text-slate-400">
                              {searchQuery
                                ? "No assignments match your search."
                                : "Click 'Create & Assign Assessment' above to assign to students."}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredTasks.map((task) => {
                        const normStatus = getNormalizedAdminStatus(task.status, task.submission);
                        const isSubmitted = normStatus === "SUBMITTED";
                        const isReviewed = normStatus === "COMPLETED";
                        const isFailed = normStatus === "FAILED";
                        const questionsCount = task.questions?.length || 0;

                        return (
                          <tr key={task.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-surface-hover">
                            {/* Task Title & Student */}
                            <td className="py-3.5 pr-3 pl-0">
                              <div className="font-bold text-slate-900 dark:text-white leading-snug truncate" title={task.title}>
                                {task.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                                <User className="h-3 w-3 text-[#2563EB] dark:text-blue-400 shrink-0" />
                                <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                                  {task.assignedStudentName ? `${task.assignedStudentName} · ` : ""}
                                  {task.assignedStudentEmail}
                                </span>
                                {questionsCount > 0 && (
                                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 text-[9.5px] text-slate-500 shrink-0">
                                    {questionsCount} Q
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Course */}
                            <td className="px-3 py-3.5 font-medium text-slate-700 dark:text-slate-300 truncate" title={task.courseTitle || "General Track"}>
                              {task.courseTitle || "General Track"}
                            </td>

                            {/* Due Date */}
                            <td className="px-3 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                              {task.dueDate ? (
                                <div className="flex items-center gap-1 text-[11px]">
                                  <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                                  <span>{new Date(task.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                                </div>
                              ) : (
                                <span className="text-slate-400 italic text-[11px]">No deadline</span>
                              )}
                            </td>

                            {/* Status Badge */}
                            <td className="px-3 py-3.5 text-center whitespace-nowrap">
                              {isSubmitted ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/50 px-2 py-0.5 text-[10.5px] font-bold text-[#2563EB] dark:text-blue-400">
                                  <Clock className="h-2.5 w-2.5" /> Submitted
                                </span>
                              ) : isReviewed ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="h-2.5 w-2.5" /> Completed
                                </span>
                              ) : isFailed ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/50 px-2 py-0.5 text-[10.5px] font-bold text-rose-700 dark:text-rose-300">
                                  <XCircle className="h-2.5 w-2.5" /> Failed
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/50 px-2 py-0.5 text-[10.5px] font-bold text-amber-700 dark:text-amber-300">
                                  <Clock className="h-2.5 w-2.5" /> Pending
                                </span>
                              )}
                              {task.submission?.submittedAt && (
                                <div className="mt-1 text-[10px] text-slate-400">
                                  Submitted {new Date(task.submission.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                                </div>
                              )}
                            </td>

                            {/* Score */}
                            <td className="px-3 py-3.5 text-center font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {task.submission?.score !== undefined ? (
                                <span
                                  className={`rounded-lg px-2 py-0.5 text-xs font-black ${
                                    isFailed || task.submission.score < 50
                                      ? "bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300"
                                      : task.submission.score >= 70
                                      ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
                                      : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                                  }`}
                                >
                                  {task.submission.score}/100
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            {/* Actions */}
                            <td className="pr-1 py-3.5 pl-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {isSubmitted ? (
                                  <button
                                    type="button"
                                    onClick={() => setReviewingTask(task)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
                                  >
                                    <FileText className="h-3 w-3" />
                                    <span>Review</span>
                                  </button>
                                ) : isReviewed || isFailed ? (
                                  <button
                                    type="button"
                                    onClick={() => setReviewingTask(task)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
                                  >
                                    <FileCheck className="h-3 w-3" />
                                    <span>View Review</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setReviewingTask(task)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-elevated px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3" />
                                    <span>Details</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setAddStudentsTask(task)}
                                  title="Add students to this assessment"
                                  aria-label="Add students to this assessment"
                                  className="inline-flex items-center justify-center h-6 w-6 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleReassignFromTask(task)}
                                  title="Reassign this assessment to more students"
                                  className="inline-flex items-center justify-center h-6 w-6 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                                >
                                  <Repeat className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteTask(task)}
                                  disabled={deletingTaskId === task.id}
                                  title="Delete assessment from database and student workspace"
                                  className="inline-flex items-center justify-center h-6 w-6 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS VIEW (Clean responsive stack for mobile devices) */}
              <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <div className="p-4 text-center text-xs text-slate-400">Loading assignments...</div>
                ) : filteredTasks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">No assignments found.</div>
                ) : (
                  filteredTasks.map((task) => {
                    const normStatus = getNormalizedAdminStatus(task.status, task.submission);
                    const isSubmitted = normStatus === "SUBMITTED";
                    const isReviewed = normStatus === "COMPLETED";
                    const isFailed = normStatus === "FAILED";

                    return (
                      <div key={task.id} className="py-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-slate-900 dark:text-white text-xs leading-snug">
                              {task.title}
                            </h4>
                            <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                              <User className="h-3 w-3 text-[#2563EB]" />
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {task.assignedStudentEmail}
                              </span>
                            </div>
                          </div>

                          {isSubmitted ? (
                            <span className="rounded-full bg-blue-50 text-[#2563EB] border border-blue-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              Submitted
                            </span>
                          ) : isReviewed ? (
                            <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              Completed
                            </span>
                          ) : isFailed ? (
                            <span className="rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              Failed
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              Pending
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 gap-2">
                          <span className="truncate max-w-[200px]">
                            {task.submission?.submittedAt
                              ? `Submitted ${new Date(task.submission.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                              : task.courseTitle || "General Track"}
                          </span>
                          {task.dueDate && (
                            <span>Due: {new Date(task.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div className="text-xs font-bold">
                            {task.submission?.score !== undefined ? (
                              <span
                                className={
                                  isFailed || task.submission.score < 50
                                    ? "text-rose-600 dark:text-rose-400 font-bold"
                                    : task.submission.score >= 70
                                    ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                    : "text-amber-600 dark:text-amber-400 font-bold"
                                }
                              >
                                Score: {task.submission.score}/100
                              </span>
                            ) : (
                              <span className="text-slate-400">Score: —</span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewingTask(task)}
                              className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-bold text-slate-700 dark:text-slate-300"
                            >
                              {isSubmitted ? "Review" : isReviewed || isFailed ? "View Review" : "Details"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task)}
                              disabled={deletingTaskId === task.id}
                              title="Delete task from database and student workspace"
                              className="rounded-lg p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddStudentsTask(task)}
                              className="rounded-lg bg-emerald-50 text-emerald-700 px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add Students</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReassignFromTask(task)}
                              className="rounded-lg bg-blue-50 text-[#2563EB] px-2.5 py-1 text-xs font-bold flex items-center gap-1"
                            >
                              <Repeat className="h-3 w-3" />
                              <span>Assign Again</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* CREATE & ASSIGN ASSESSMENT MODAL */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        initialAssessment={reassignAssessment}
        isReuseMode={isReuseMode}
        onClose={() => {
          setIsCreateModalOpen(false);
          setReassignAssessment(null);
          setIsReuseMode(false);
        }}
        onCreated={(newTask) => {
          setTasks((prev) => [newTask, ...prev]);
          showToast(`Task assigned to ${newTask.assignedStudentEmail}.`);
        }}
        onBatchCreated={(newTasks) => {
          setTasks((prev) => [...newTasks, ...prev]);
          fetchAllReusableAssessments().then((reusable) => setReusableList(reusable));
          showToast(`Assessment assigned successfully to ${newTasks.length} student(s)!`);
        }}
      />

      {/* ADD STUDENTS TO AN EXISTING ASSESSMENT (additive; Reassign stays separate) */}
      <AddStudentsModal
        task={addStudentsTask}
        onClose={() => setAddStudentsTask(null)}
        onAdded={({ added, skipped, tasks: created }) => {
          setTasks((prev) => [...created, ...prev]);
          showToast(
            skipped > 0
              ? `Added ${added} student(s). ${skipped} skipped (already assigned or not eligible).`
              : `Added ${added} student(s) to the assessment.`,
          );
          void fetchAdminTasks().then((fresh) => setTasks(fresh));
        }}
      />

      {/* REVIEW TASK SUBMISSION MODAL */}
      {reviewingTask && (
        <ReviewTaskModal
          isOpen={Boolean(reviewingTask)}
          task={reviewingTask}
          onClose={() => setReviewingTask(null)}
          onReviewed={(updated) => {
            setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            showToast(`Task reviewed and feedback sent to ${updated.assignedStudentEmail}.`);
          }}
        />
      )}
    </>
  );
}
