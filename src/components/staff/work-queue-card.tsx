"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ClipboardCheck } from "lucide-react";
import { getMyDayQueue, type QueueItem, type WorkQueue } from "@/lib/api/staff-work-api";
import { LeadStatusSelect } from "@/components/crm/lead-status";
import { FeeFollowUpModal } from "@/components/staff/fee-follow-up-modal";
import { FollowUpStatusBadge, StudentStatusModal } from "@/components/staff/student-status";
import { BTN_GHOST, CARD, ContactButtons, MUTED, SearchBox, errorText } from "@/components/staff/ui";

const TONE: Record<WorkQueue["priority"], string> = {
  HIGH: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  MEDIUM: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  LOW: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

/** Marks the searched words in a name. */
function Highlight({ text, search }: { text: string; search: string }) {
  const words = search.split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return text;
  return text.split(new RegExp(`(${words.join("|")})`, "gi")).map((part, i) =>
    i % 2 ? <mark key={i} className="rounded bg-amber-200/80 text-inherit dark:bg-amber-500/40">{part}</mark> : part,
  );
}

/** What the page already holds, shown while the server searches the whole list. */
const quickMatch = (items: QueueItem[], search: string) => {
  const words = search.toLowerCase().split(/\s+/);
  return items.filter((i) => words.every((w) => `${i.title} ${i.detail} ${i.phone ?? ""}`.toLowerCase().includes(w)));
};

/** One My day list: opens to a search box over the whole list, however long it is. */
export function WorkQueueCard({ q, onChanged }: { q: WorkQueue; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const term = search.trim();
  const [found, setFound] = useState<{ term: string; total: number; items: QueueItem[] } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Status changes are shown at once; the next refresh re-sorts the queues.
  const [leads, setLeads] = useState<Record<string, NonNullable<QueueItem["lead"]>>>({});
  const [logged, setLogged] = useState<Record<string, string>>({});
  const [active, setActive] = useState<QueueItem | null>(null);
  const saved = useRef(false);
  const panelId = useId();

  useEffect(() => {
    if (!term) return;
    let cancelled = false;
    const t = setTimeout(() => {
      getMyDayQueue(q.key, { search: term })
        .then((r) => {
          if (cancelled) return;
          setFound({ term, ...r });
          setError(null);
        })
        .catch((e) => !cancelled && setError(errorText(e)));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [term, q]);

  const current = found && found.term === term ? found : null;
  const items = current?.items ?? (term ? quickMatch(q.items, term) : q.items);
  const total = current?.total ?? (term ? items.length : q.count);
  const searching = !!term && !current && !error;

  const showMore = async () => {
    setLoadingMore(true);
    try {
      const next = await getMyDayQueue(q.key, { search: term, skip: items.length });
      const known = new Set(items.map((i) => i.id));
      setFound({ term, total: next.total, items: [...items, ...next.items.filter((i) => !known.has(i.id))] });
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const onSaved = (id: string, outcome?: string) => {
    saved.current = true;
    if (outcome) setLogged((c) => ({ ...c, [id]: outcome }));
  };
  const closeForm = () => {
    setActive(null);
    // Reloaded once the form is closed, so the list does not move behind it.
    if (saved.current) {
      saved.current = false;
      setFound(null);
      onChanged();
    }
  };

  return (
    <section className={CARD}>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <span className="text-sm font-black text-slate-900 dark:text-white">{q.label}</span>
        <span className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${TONE[q.priority]}`}>{q.count}</span>
          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open ? (
        <div id={panelId} className="mt-3">
          <SearchBox
            value={search}
            onChange={setSearch}
            busy={searching}
            label={`Search ${q.label}`}
            placeholder={q.group === "CONTENT" ? "Search by title" : "Search name, phone, email or course"}
          />
          <p aria-live="polite" className={`mt-2 text-[11px] ${MUTED}`}>
            {term
              ? searching
                ? "Searching the whole list…"
                : `${total} match${total === 1 ? "" : "es"} for "${term}"`
              : items.length < total
                ? `Showing ${items.length} of ${total}. Search to find anyone in the list.`
                : `${total} in this list`}
          </p>
          {error ? <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}

          <ul className="mt-1 max-h-[28rem] divide-y divide-slate-100 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin] dark:divide-slate-800">
            {items.map((i) => {
              const lead = leads[i.id] ?? i.lead;
              const status = logged[i.id] ?? i.followUpStatus;
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <Link href={i.href} className="text-xs font-bold text-slate-900 hover:underline dark:text-white">
                      <Highlight text={i.title} search={term} />
                    </Link>
                    <p className={`text-[11px] ${MUTED}`}>{i.detail}</p>
                    {status ? <p className="mt-1"><FollowUpStatusBadge value={status} /></p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {lead ? (
                      <LeadStatusSelect
                        leadId={i.id}
                        status={lead.status}
                        statusOptionId={lead.statusOptionId}
                        onChanged={(next) => setLeads((c) => ({ ...c, [i.id]: next }))}
                      />
                    ) : null}
                    {i.enrollmentId ? (
                      <button type="button" className={BTN_GHOST} onClick={() => setActive(i)} aria-label={`Update status for ${i.title}`}>
                        <ClipboardCheck className="h-3.5 w-3.5" /> Update status
                      </button>
                    ) : null}
                    {i.phone ? <ContactButtons phone={i.phone} name={i.title} about={i.detail.split(" · ")[0]} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {!items.length && !searching ? <p className={`py-5 text-center text-xs ${MUTED}`}>Nobody in this list matches &ldquo;{term}&rdquo;.</p> : null}
          {items.length < total && !searching ? (
            <button type="button" className={`${BTN_GHOST} mt-2 w-full`} disabled={loadingMore} onClick={() => void showMore()}>
              {loadingMore ? "Loading…" : `Show more (${total - items.length} left)`}
            </button>
          ) : null}
        </div>
      ) : null}

      {active?.fee ? (
        <FeeFollowUpModal
          row={{ installmentItemId: active.id, studentName: active.title, courseTitle: active.fee.courseTitle, overdueBalanceRupees: active.fee.overdueRupees }}
          onClose={closeForm}
          onSaved={(outcome) => onSaved(active.id, outcome)}
        />
      ) : active?.enrollmentId ? (
        <StudentStatusModal enrollmentId={active.enrollmentId} name={active.title} onClose={closeForm} onSaved={() => onSaved(active.id)} />
      ) : null}
    </section>
  );
}
