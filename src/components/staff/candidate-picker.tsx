"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Search, UserCheck, X } from "lucide-react";
import { searchCandidates, type CandidateMatch } from "@/lib/api/staff-work-api";

/**
 * Type a name, phone or email and pick an existing student account. Picking
 * fills the name and phone and keeps the account id; nothing new is created.
 * Free text is still allowed for people who have no account yet.
 */
export function CandidatePicker({
  value,
  onChange,
  className = "",
}: {
  value: { userId: string | null; name: string; phone: string };
  onChange: (next: { userId: string | null; name: string; phone: string }) => void;
  className?: string;
}) {
  const [query, setQuery] = useState(value.name);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<CandidateMatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const latest = useRef(0);
  const listId = useId();

  // Keep the box in step when the parent resets the form.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirror an external reset
    setQuery(value.name);
  }, [value.name]);

  useEffect(() => {
    const term = query.trim();
    if (!open || value.userId || term.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing to search for
      setResults([]);
      setBusy(false);
      return;
    }
    const id = ++latest.current;
    setBusy(true);
    const t = setTimeout(() => {
      searchCandidates(term)
        .then((rows) => {
          if (id !== latest.current) return;
          setResults(rows);
          setActive(0);
          setError(null);
        })
        .catch((e) => id === latest.current && setError(e instanceof Error ? e.message : "Search failed."))
        .finally(() => id === latest.current && setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [query, open, value.userId]);

  const pick = (c: CandidateMatch) => {
    onChange({ userId: c.id, name: c.name, phone: c.phone ?? "" });
    setQuery(c.name);
    setOpen(false);
  };

  const term = query.trim();
  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        {value.userId ? (
          <UserCheck className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-600" />
        ) : (
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        )}
        <input
          role="combobox"
          aria-expanded={open && term.length >= 2 && !value.userId}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="Search name or phone"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            // Typing again detaches the picked account; the text stays a free-form name.
            onChange({ userId: null, name: e.target.value, phone: value.userId ? "" : value.phone });
          }}
          onKeyDown={(e) => {
            if (!results.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && open) {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
          className={`w-full rounded-xl border bg-white py-2 pl-8 pr-8 text-xs text-slate-800 outline-none transition focus:border-[#1E5EFF] focus:ring-2 focus:ring-[#1E5EFF]/15 dark:bg-slate-900 dark:text-slate-100 ${
            value.userId ? "border-emerald-300 dark:border-emerald-800" : "border-slate-200 dark:border-slate-700"
          }`}
        />
        {busy ? (
          <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" />
        ) : value.userId || query ? (
          <button
            type="button"
            aria-label="Clear candidate"
            onClick={() => {
              setQuery("");
              onChange({ userId: null, name: "", phone: "" });
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-3 w-3" />
          </button>
        ) : null}
      </div>
      {value.userId ? <p className="mt-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">Linked to the existing student account</p> : null}
      {open && term.length >= 2 && !value.userId ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl animate-in fade-in slide-in-from-top-1 duration-100 dark:border-slate-700 dark:bg-slate-900"
        >
          {error ? (
            <li className="px-3 py-2 text-[11px] font-semibold text-rose-600">{error}</li>
          ) : busy && !results.length ? (
            <li className="flex items-center gap-2 px-3 py-2 text-[11px] text-slate-500"><Loader2 className="h-3 w-3 animate-spin" /> Searching…</li>
          ) : results.length === 0 ? (
            <li className="px-3 py-2 text-[11px] text-slate-500">No student matches “{term}”. The name will be saved as typed.</li>
          ) : (
            results.map((c, i) => (
              <li
                key={c.id}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(c)}
                className={`cursor-pointer rounded-lg px-3 py-2 ${i === active ? "bg-[#F5F8FF] dark:bg-slate-800" : ""}`}
              >
                <p className="truncate text-xs font-bold text-[#0B1F3A] dark:text-white">{c.name}</p>
                <p className="truncate text-[10.5px] text-slate-500">
                  {[c.phone, c.email].filter(Boolean).join(" · ")}
                </p>
                {c.courses.length ? <p className="truncate text-[10.5px] text-[#1E5EFF]">{c.courses.join(", ")}</p> : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
