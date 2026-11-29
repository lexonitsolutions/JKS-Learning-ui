"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { fetchSiteVideos, type SiteVideo, type VideoPlacement } from "@/lib/data/site-videos-api";
import { OptionalPlaybackContext } from "@/components/success-stories/playback";
import { YouTubeCard, youtubeEmbed } from "./youtube-card";

/** Loads the published videos an administrator placed in one section. */
export function useSiteVideos(placement: VideoPlacement) {
  const [videos, setVideos] = useState<SiteVideo[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    fetchSiteVideos(placement, ctrl.signal)
      .then(setVideos)
      // An unreachable API simply leaves the optional section out.
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [placement]);
  return videos;
}

function VideoDialog({ video, onClose }: { video: SiteVideo; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={video.title} onClick={onClose} className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-3 sm:p-6">
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full"
        // Sized so the whole frame fits both narrow and short screens.
        style={{ maxWidth: video.isShort ? "min(420px, calc((100dvh - 6rem) * 9 / 16))" : "min(1100px, calc((100dvh - 6rem) * 16 / 9))" }}
      >
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close video" className="mb-2 ml-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
          <X className="h-5 w-5" />
        </button>
        <div className={`overflow-hidden rounded-2xl bg-black ${video.isShort ? "aspect-[9/16]" : "aspect-video"}`}>
          <iframe
            src={youtubeEmbed(video.youtubeId, { autoplay: "1", rel: "0", playsinline: "1" })}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A row of videos: swipeable on every screen, with arrow controls. */
export function VideoRow({ videos }: { videos: SiteVideo[] }) {
  const [open, setOpen] = useState<SiteVideo | null>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const rail = useRef<HTMLUListElement>(null);
  const stories = useContext(OptionalPlaybackContext);

  const measure = () => {
    const el = rail.current;
    if (el) setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [videos.length]);

  const scroll = (dir: 1 | -1) =>
    rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.85, behavior: "smooth" });

  const arrow =
    "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-default disabled:opacity-30 dark:border-slate-700 dark:bg-surface-elevated dark:text-slate-200";

  return (
    <div className="min-w-0">
      <ul ref={rail} onScroll={measure} className="flex snap-x snap-mandatory items-start gap-4 overflow-x-auto overscroll-x-contain pb-3 [scrollbar-width:none] sm:gap-5 [&::-webkit-scrollbar]:hidden">
        {videos.map((v) => (
          <li
            key={v.id}
            className={`shrink-0 snap-start ${
              v.isShort ? "w-[62%] sm:w-[30%] lg:w-[calc((100%-5rem)/5)]" : "w-[86%] sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
            }`}
          >
            <YouTubeCard
              video={v}
              onOpen={(video) => {
                stories?.setModalOpen(true);
                setOpen(video);
              }}
            />
          </li>
        ))}
      </ul>
      {!(edges.start && edges.end) && (
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={() => scroll(-1)} disabled={edges.start} aria-label="Previous videos" className={arrow}><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => scroll(1)} disabled={edges.end} aria-label="Next videos" className={arrow}><ChevronRight className="h-5 w-5" /></button>
        </div>
      )}
      {open && (
        <VideoDialog
          video={open}
          onClose={() => {
            stories?.setModalOpen(false);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

interface Props {
  placement: VideoPlacement;
  /** Omit the heading when the surrounding section already has one. */
  title?: string;
  eyebrow?: string;
  className?: string;
}

/** The one video section used across the website. Renders nothing without videos. */
export function VideoShowcase({ placement, title, eyebrow, className = "" }: Props) {
  const videos = useSiteVideos(placement);
  if (videos.length === 0) return null;
  return (
    <section aria-label={title ?? "Videos"} className={`mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-16 ${className}`}>
      {title && (
        <div className="mb-8">
          {eyebrow && <span className="text-label text-primary-blue">{eyebrow}</span>}
          <h2 className="text-h2 mt-2 text-text-heading">{title}</h2>
        </div>
      )}
      <VideoRow videos={videos} />
    </section>
  );
}
