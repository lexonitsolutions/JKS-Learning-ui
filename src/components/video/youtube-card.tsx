"use client";

import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Play } from "lucide-react";
import type { SiteVideo } from "@/lib/data/site-videos-api";
import { useMediaQuery } from "@/lib/motion/use-media-query";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { OptionalPlaybackContext } from "@/components/success-stories/playback";
import { videoSlot } from "./video-slot";

export const youtubeThumbnail = (v: Pick<SiteVideo, "youtubeId" | "thumbnailUrl">) =>
  v.thumbnailUrl || `https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`;

export function youtubeEmbed(id: string, params: Record<string, string>) {
  return `https://www.youtube-nocookie.com/embed/${id}?${new URLSearchParams(params)}`;
}

/** Delay before a hover starts a preview, so sweeping the pointer loads nothing. */
const HOVER_DELAY_MS = 180;

/**
 * A thumbnail that plays muted while hovered (or keyboard focused) and returns
 * to the thumbnail afterwards. Clicking or tapping opens the full player. Only
 * one preview plays on the page at a time.
 */
export function YouTubeCard({ video, onOpen }: { video: SiteVideo; onOpen: (v: SiteVideo) => void }) {
  const canHover = useMediaQuery("(hover: hover) and (pointer: fine)");
  const reduced = useReducedMotion();
  const key = `yt-${video.id}`;
  const activeKey = useSyncExternalStore(videoSlot.subscribe, videoSlot.get, () => null);
  // Success Stories has its own previews; they share one playback slot with this card.
  const stories = useContext(OptionalPlaybackContext);
  const [wanted, setWanted] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setWanted(false);
    videoSlot.release(key);
    stories?.release(key);
  };

  const start = () => {
    if (!canHover || reduced) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setWanted(true);
      videoSlot.claim(key);
      stories?.claim(key);
    }, HOVER_DELAY_MS);
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      videoSlot.release(key);
    },
    [key],
  );

  const playing = wanted && activeKey === key && (!stories || (stories.activeId === key && !stories.modalOpen));

  return (
    <article className="group flex h-full flex-col">
      <div
        onPointerEnter={(e) => e.pointerType === "mouse" && start()}
        onPointerLeave={stop}
        className={`relative isolate overflow-hidden rounded-2xl bg-[#0B1F3A] shadow-sm ring-1 ring-black/5 transition duration-300 group-hover:shadow-xl ${
          video.isShort ? "aspect-[9/16]" : "aspect-video"
        }`}
      >
        {!imgFailed && (
          // YouTube thumbnails and admin supplied images are external hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={youtubeThumbnail(video)}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        )}
        {playing && (
          <iframe
            src={youtubeEmbed(video.youtubeId, {
              autoplay: "1",
              mute: "1",
              controls: "0",
              playsinline: "1",
              loop: "1",
              playlist: video.youtubeId,
              rel: "0",
              disablekb: "1",
              iv_load_policy: "3",
            })}
            title={`Preview of ${video.title}`}
            allow="autoplay; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full border-0 bg-black"
          />
        )}
        <button
          type="button"
          onClick={() => {
            stop();
            onOpen(video);
          }}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && start()}
          onBlur={stop}
          aria-label={`Play video: ${video.title}`}
          className="absolute inset-0 flex cursor-pointer items-center justify-center bg-gradient-to-t from-black/50 via-transparent to-transparent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#1E5EFF]"
        >
          <span
            className={`flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-[#0B1F3A] shadow-lg transition duration-300 group-hover:scale-110 ${
              playing ? "opacity-0" : "opacity-100"
            }`}
          >
            <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
          </span>
        </button>
        {video.isShort && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            Short
          </span>
        )}
      </div>
      <div className="mt-3">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-text-heading">{video.title}</h3>
        {video.studentName && <p className="mt-0.5 text-xs font-semibold text-primary-blue">{video.studentName}</p>}
        {video.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-text-body">{video.description}</p>}
      </div>
    </article>
  );
}
