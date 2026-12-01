"use client";

import { useEffect, useState } from "react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { TrackerOverview } from "@/components/tracker/tracker-overview";
import { TrackerWorkspace } from "@/components/tracker/tracker-workspace";
import { listTrackers, type TrackerSummary } from "@/lib/data/tracker-api";

const ME = { kind: "me" } as const;

/** /dashboard/tracker lists courses; ?course=<slug> opens that course's sheet. */
export default function StudentTrackerPage() {
  const [list, setList] = useState<TrackerSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setSlug(new URLSearchParams(window.location.search).get("course"));
  }, []);

  useEffect(() => {
    if (dirty) return;
    listTrackers(ME)
      .then((l) => {
        setList(l);
        setError(null);
      })
      .catch((e) => {
        setList([]);
        setError(e instanceof Error ? e.message : "Could not load your trackers.");
      });
  }, [slug, dirty]);

  const open = list?.find((t) => t.courseSlug === slug) ?? null;

  const go = (next: string | null) => {
    if (dirty && !window.confirm("You have unsaved tracker changes. Leave without saving?")) return;
    setDirty(false);
    setSlug(next);
    window.history.replaceState(null, "", next ? `/dashboard/tracker?course=${encodeURIComponent(next)}` : "/dashboard/tracker");
  };

  return (
    <>
      <DashboardTopbar title="Student Tracker" subtitle="Record your daily learning activity, course by course." />
      <div className="flex-1 space-y-4 p-3 sm:p-5 lg:p-6">
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
        {open ? (
          <>
            <button type="button" onClick={() => go(null)} className="cursor-pointer text-xs font-bold text-[#2563EB] hover:underline">
              ← All my courses
            </button>
            <TrackerWorkspace key={open.enrollmentId} scope={ME} enrollmentId={open.enrollmentId} onDirtyChange={setDirty} />
          </>
        ) : (
          <TrackerOverview list={list} action="Update" onOpen={(t) => go(t.courseSlug)} emptyText="Your tracker appears here once you are enrolled in a course." />
        )}
      </div>
    </>
  );
}
