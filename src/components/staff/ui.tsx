"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, MessageCircle, PhoneCall, Search, X } from "lucide-react";

export const CARD =
  "rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-surface-secondary sm:p-5";
export const INPUT =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
export const BTN =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_GHOST =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800";
export const MUTED = "text-slate-500 dark:text-slate-400";

export const inrCents = (cents: number) => `₹${(cents / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
export const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");

/** Loads data once, and again whenever `reload` is called or `load` changes. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);
  const reload = useCallback(() => {
    const id = ++latest.current;
    setLoading(true);
    load()
      .then((value) => {
        if (id !== latest.current) return;
        setData(value);
        setError(null);
      })
      .catch((e) => id === latest.current && setError(errorText(e)))
      .finally(() => id === latest.current && setLoading(false));
  }, [load]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching on mount
    reload();
  }, [reload]);
  return { data, error, loading, reload };
}

export function Page({ title, subtitle, actions, children }: { title: string; subtitle: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">{title}</h1>
          <p className={`mt-1 text-xs ${MUTED}`}>{subtitle}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function Status({ loading, error, empty }: { loading: boolean; error: string | null; empty?: string | false }) {
  if (error) return <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>;
  if (loading) return <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-slate-400" aria-label="Loading" />;
  if (empty) return <p className={`py-6 text-center text-xs ${MUTED}`}>{empty}</p>;
  return null;
}

export function SearchBox({
  value,
  onChange,
  label: name,
  placeholder,
  busy = false,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  busy?: boolean;
  className?: string;
}) {
  const Icon = busy ? Loader2 : Search;
  return (
    <div className={`relative ${className}`}>
      <Icon className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 ${busy ? "animate-spin" : ""}`} />
      {/* 16px on phones, or iOS zooms the page in. */}
      <input
        type="text"
        inputMode="search"
        autoComplete="off"
        aria-label={name}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        className={`${INPUT} !pl-9 !pr-9 max-sm:!text-base`}
      />
      {value ? (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-surface-secondary">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-base font-black text-slate-900 dark:text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">{name}</span>
      {children}
    </label>
  );
}

export const WHATSAPP_TEMPLATES: { key: string; name: string; text: (name: string, about: string) => string }[] = [
  { key: "enquiry", name: "Enquiry reply", text: (n, a) => `Hi ${n}, thank you for your enquiry about ${a} at JKS Learning. When is a good time to talk?` },
  { key: "demo", name: "Demo reminder", text: (n, a) => `Hi ${n}, a reminder about your JKS Learning demo session for ${a}. We look forward to seeing you.` },
  { key: "fee", name: "Fee reminder", text: (n, a) => `Hi ${n}, this is a reminder from JKS Learning about the pending fee for ${a}. Please let us know when you can pay.` },
  { key: "event", name: "Event confirmation", text: (n, a) => `Hi ${n}, please confirm that you will join ${a}. Reply YES to confirm your seat.` },
  { key: "admission", name: "Admission follow-up", text: (n, a) => `Hi ${n}, we would be happy to help you complete your admission for ${a}. Shall we go over the next steps?` },
];

const waNumber = (raw: string) => {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return digits.length === 10 ? `91${digits}` : digits;
};

/** One-tap call, and WhatsApp click-to-chat with a ready message. */
export function ContactButtons({ phone, name, about }: { phone: string | null | undefined; name: string; about: string }) {
  const number = phone ? waNumber(phone) : null;
  if (!number) return <span className={`text-[11px] ${MUTED}`}>No phone</span>;
  return (
    <div className="flex items-center gap-1.5">
      <a className={BTN_GHOST} href={`tel:+${number}`} aria-label={`Call ${name}`}>
        <PhoneCall className="h-3.5 w-3.5" /> Call
      </a>
      <span className="relative inline-flex">
        <span className={BTN_GHOST} aria-hidden="true">
          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
        </span>
        <select
          aria-label={`Send ${name} a WhatsApp message`}
          className="absolute inset-0 cursor-pointer opacity-0"
          value=""
          onChange={(e) => {
            const t = WHATSAPP_TEMPLATES.find((x) => x.key === e.target.value);
            if (t) window.open(`https://wa.me/${number}?text=${encodeURIComponent(t.text(name, about))}`, "_blank", "noopener,noreferrer");
          }}
        >
          <option value="" disabled>Choose a message</option>
          {WHATSAPP_TEMPLATES.map((t) => (
            <option key={t.key} value={t.key}>{t.name}</option>
          ))}
        </select>
      </span>
    </div>
  );
}
