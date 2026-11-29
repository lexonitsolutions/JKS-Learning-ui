"use client";

import { useState } from "react";
import { markRegistration } from "@/lib/api/staff-work-api";
import type { EventRegistrationItem } from "@/lib/data/events-api";
import { ContactButtons, INPUT, errorText } from "./ui";

/** Confirm a seat, mark attendance and message one registrant. */
export function RegistrationActions({ registration, eventTitle }: { registration: EventRegistrationItem; eventTitle: string }) {
  const [confirmed, setConfirmed] = useState(!!registration.confirmedAt);
  const [attendance, setAttendance] = useState(registration.attendance ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (input: Parameters<typeof markRegistration>[1], apply: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await markRegistration(registration.id, input);
      apply();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-w-[220px] flex-col gap-1.5">
      <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={busy}
          onChange={(e) => {
            const next = e.target.checked;
            void save({ confirmed: next }, () => setConfirmed(next));
          }}
        />
        Confirmed
      </label>
      <select
        className={INPUT}
        aria-label={`Attendance for ${registration.fullName}`}
        value={attendance}
        disabled={busy}
        onChange={(e) => {
          const next = e.target.value as "" | "ATTENDED" | "NO_SHOW";
          void save({ attendance: next || null }, () => setAttendance(next));
        }}
      >
        <option value="">Attendance not marked</option>
        <option value="ATTENDED">Attended</option>
        <option value="NO_SHOW">Did not join</option>
      </select>
      <ContactButtons phone={registration.mobile} name={registration.fullName} about={eventTitle} />
      {error ? <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
    </div>
  );
}
