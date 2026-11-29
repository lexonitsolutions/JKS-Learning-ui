"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import {
  VIDEO_PLACEMENTS,
  adminDeleteVideo,
  adminGoogleReviewsStatus,
  adminListVideos,
  adminReorderVideos,
  adminSaveVideo,
  type AdminSiteVideo,
  type GoogleReviewsStatus,
  type VideoPlacement,
} from "@/lib/data/site-videos-api";
import { youtubeThumbnail } from "@/components/video/youtube-card";
import { ModalShell, TPL_BTN, TPL_BTN_GHOST, TPL_INPUT } from "@/components/admin/question-templates/modal-shell";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const LABEL = "block text-xs font-semibold text-slate-600 dark:text-slate-300";
const ICON =
  "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

function VideoForm({ video, onClose, onSaved }: { video: AdminSiteVideo | null; onClose: () => void; onSaved: () => void }) {
  const [youtube, setYoutube] = useState(video ? `https://www.youtube.com/${video.isShort ? "shorts/" : "watch?v="}${video.youtubeId}` : "");
  const [title, setTitle] = useState(video?.title ?? "");
  const [studentName, setStudentName] = useState(video?.studentName ?? "");
  const [description, setDescription] = useState(video?.description ?? "");
  const [thumbnailUrl, setThumbnail] = useState(video?.thumbnailUrl ?? "");
  const [isShort, setShort] = useState(video?.isShort ?? false);
  const [published, setPublished] = useState(video?.published ?? true);
  const [placements, setPlacements] = useState<VideoPlacement[]>(video?.placements ?? ["MORE_LEARNERS"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!youtube.trim()) return setError("Paste a YouTube link or video id.");
    if (title.trim().length < 2) return setError("Give the video a title.");
    if (placements.length === 0) return setError("Choose at least one place to show the video.");
    setBusy(true);
    setError(null);
    try {
      await adminSaveVideo(video?.id ?? null, {
        youtube: youtube.trim(),
        title: title.trim(),
        studentName: studentName.trim() || undefined,
        description: description.trim() || undefined,
        thumbnailUrl: thumbnailUrl.trim() || undefined,
        isShort,
        published,
        placements,
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={video ? "Edit video" : "Add YouTube video"}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <button type="button" onClick={onClose} className={TPL_BTN_GHOST}>Cancel</button>
          <button type="button" onClick={save} disabled={busy} className={TPL_BTN}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <label className={LABEL}>
          YouTube link, Shorts link, embed URL or video ID
          <input
            value={youtube}
            onChange={(e) => {
              setYoutube(e.target.value);
              if (/\/shorts\//i.test(e.target.value)) setShort(true);
            }}
            placeholder="https://www.youtube.com/watch?v=…"
            className={`${TPL_INPUT} mt-1`}
          />
        </label>
        <label className={LABEL}>Video title<input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} className={`${TPL_INPUT} mt-1`} /></label>
        <label className={LABEL}>Student name (optional)<input value={studentName} maxLength={100} onChange={(e) => setStudentName(e.target.value)} className={`${TPL_INPUT} mt-1`} /></label>
        <label className={LABEL}>Description (optional)<textarea rows={2} value={description} maxLength={600} onChange={(e) => setDescription(e.target.value)} className={`${TPL_INPUT} mt-1`} /></label>
        <label className={LABEL}>Custom thumbnail URL (optional; YouTube&apos;s is used otherwise)<input value={thumbnailUrl} onChange={(e) => setThumbnail(e.target.value)} placeholder="https://…" className={`${TPL_INPUT} mt-1`} /></label>
        <fieldset>
          <legend className={LABEL}>Show this video on</legend>
          <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {VIDEO_PLACEMENTS.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={placements.includes(p.id)}
                  onChange={(e) => setPlacements((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))}
                  className="accent-[#2563EB]"
                />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <label className="flex items-center gap-2"><input type="checkbox" checked={isShort} onChange={(e) => setShort(e.target.checked)} className="accent-[#2563EB]" /> Vertical (Shorts) video</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="accent-[#2563EB]" /> Visible on the website</label>
        </div>
        {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
      </div>
    </ModalShell>
  );
}

export default function AdminVideosPage() {
  const [videos, setVideos] = useState<AdminSiteVideo[] | null>(null);
  const [placement, setPlacement] = useState<"" | VideoPlacement>("");
  const [editing, setEditing] = useState<AdminSiteVideo | null | undefined>(undefined);
  const [google, setGoogle] = useState<GoogleReviewsStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setVideos(await adminListVideos());
    } catch (e) {
      setVideos((v) => v ?? []);
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load();
    adminGoogleReviewsStatus().then(setGoogle).catch(() => undefined);
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      await load();
      setBusy(false);
    }
  };

  const shown = (videos ?? []).filter((v) => !placement || v.placements.includes(placement));

  /** Swaps a video with its visible neighbour, keeping every other position. */
  const move = (index: number, dir: -1 | 1) => {
    if (!videos) return;
    const a = shown[index];
    const b = shown[index + dir];
    if (!a || !b) return;
    const ids = videos.map((v) => v.id);
    const i = ids.indexOf(a.id);
    const j = ids.indexOf(b.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void run(() => adminReorderVideos(ids));
  };

  return (
    <>
      <DashboardTopbar title="Website Videos & Reviews" subtitle="Add YouTube videos and Shorts, choose where they appear and check Google reviews." />
      <div className="flex-1 space-y-4 p-4 pt-3 sm:p-6 lg:p-8 lg:pt-4">
        {google && (
          <div className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs ${google.available ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300" : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"}`}>
            {google.available ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <div>
              <p className="font-bold">
                {google.available
                  ? `Google reviews connected: ${google.reviewCount} review(s) from ${google.placeName}`
                  : "Google reviews are not showing on the homepage"}
              </p>
              {!google.available && (
                <p className="mt-0.5">
                  {!google.hasApiKey || !google.hasPlaceId
                    ? `Set ${[!google.hasApiKey && "GOOGLE_PLACES_API_KEY", !google.hasPlaceId && "GOOGLE_PLACE_ID"].filter(Boolean).join(" and ")} in the backend environment (Google Cloud: enable "Places API (New)"), then restart the API.`
                    : google.error || "Google did not return any reviews."}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select value={placement} onChange={(e) => setPlacement(e.target.value as typeof placement)} aria-label="Filter by placement" className={`${TPL_INPUT} !w-auto`}>
            <option value="">All placements</option>
            {VIDEO_PLACEMENTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <button type="button" onClick={() => setEditing(null)} className={TPL_BTN}><Plus className="h-4 w-4" /> Add video</button>
        </div>

        {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}

        {videos === null ? (
          <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading videos…</p>
        ) : shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">No videos here yet.</p>
        ) : (
          <ul className="space-y-3">
            {shown.map((v, i) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-surface-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={youtubeThumbnail(v)} alt="" referrerPolicy="no-referrer" className={`rounded-lg bg-slate-100 object-cover ${v.isShort ? "h-24 w-14" : "h-20 w-36"}`} />
                <div className="min-w-[180px] flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{v.title}</p>
                  <p className="text-xs text-slate-500">
                    {[v.studentName, v.isShort ? "Short" : "Video", v.published ? "Visible" : "Hidden"].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {v.placements.map((p) => (
                      <span key={p} className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-300">
                        {VIDEO_PLACEMENTS.find((x) => x.id === p)?.label ?? p}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="ml-auto flex gap-1.5">
                  <button type="button" className={ICON} disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" className={ICON} disabled={busy || i === shown.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" className={ICON} onClick={() => setEditing(v)} aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                  <button type="button" className={`${ICON} !text-rose-600`} disabled={busy} onClick={() => window.confirm(`Delete "${v.title}"?`) && run(() => adminDeleteVideo(v.id))} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editing !== undefined && <VideoForm video={editing} onClose={() => setEditing(undefined)} onSaved={() => void load()} />}
    </>
  );
}
