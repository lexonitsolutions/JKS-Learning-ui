"use client";

import { useEffect, useState } from "react";
import { CalendarPlus, Timer } from "lucide-react";

const DEFAULT_LENGTH_MS = 60 * 60 * 1000;

function parts(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 };
}

/** Ticking "Starts in …" / "Live now" badge for an event card. Renders nothing once it has ended. */
export function EventTiming({ start, end }: { start: string; end?: string | null }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);

  // Rendered after mount only, so server and client markup always agree.
  if (now === null) return null;
  const startMs = new Date(start).getTime();
  const endMs = end ? new Date(end).getTime() : startMs + DEFAULT_LENGTH_MS;
  if (Number.isNaN(startMs) || now >= endMs) return null;

  if (now >= startMs) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow-lg shadow-rose-500/40">
        <span className="jks-live-dot text-white" /> Live now
      </span>
    );
  }

  const { d, h, m } = parts(startMs - now);
  const label = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-slate-900 shadow-md backdrop-blur dark:bg-slate-900/85 dark:text-white">
      <Timer className="h-3.5 w-3.5 text-[#1E5EFF]" /> Starts in <span className="tabular-nums">{label}</span>
    </span>
  );
}

const gcalDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** A Google Calendar "add event" link, filled from the event. */
export function AddToCalendar({
  title,
  start,
  end,
  details,
  location,
}: {
  title: string;
  start: string;
  end?: string | null;
  details?: string;
  location?: string | null;
}) {
  const s = new Date(start);
  if (Number.isNaN(s.getTime())) return null;
  const e = end ? new Date(end) : new Date(s.getTime() + DEFAULT_LENGTH_MS);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${gcalDate(s)}/${gcalDate(e)}`,
    details: details ?? "",
  });
  if (location) params.set("location", location);
  return (
    <a
      href={`https://calendar.google.com/calendar/render?${params.toString()}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Add ${title} to Google Calendar`}
      title="Add to Google Calendar"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#1E5EFF] dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
    >
      <CalendarPlus className="h-4 w-4" />
    </a>
  );
}
