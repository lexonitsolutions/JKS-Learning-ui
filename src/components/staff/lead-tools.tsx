"use client";

import { useState } from "react";
import { DuplicateLeadError, createLead, getMyLeads, logLeadContact, type DuplicateLead } from "@/lib/api/staff-work-api";
import { useMockSession } from "@/lib/auth/use-mock-auth";
import { BTN, BTN_GHOST, Field, INPUT, Modal, MUTED, errorText, label, useLoad } from "./ui";
import { EmailInput } from "@/components/common/email-input";

const SOURCES = ["WALK_IN", "PHONE_CALL", "WHATSAPP", "REFERRAL", "SOCIAL_MEDIA", "ENQUIRY", "COURSE_REGISTRATION", "EVENT", "WEBSITE", "MANUAL"];
const NEW_LEAD = { name: "", phone: "", email: "", interestedCourse: "", source: "WALK_IN", followUpAt: "", note: "" };
const iso = (local: string) => (local ? new Date(local).toISOString() : undefined);
const Problem = ({ text }: { text: string | null }) =>
  text ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{text}</p> : null;

function AddLead({ isStaff, onClose }: { isStaff: boolean; onClose: (added: boolean) => void }) {
  const [form, setForm] = useState(NEW_LEAD);
  const [duplicates, setDuplicates] = useState<DuplicateLead[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof NEW_LEAD) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [key]: e.target.value });
    if (key === "phone" || key === "email") setDuplicates([]);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createLead({
        ...form,
        email: form.email.trim() || undefined,
        note: form.note.trim() || undefined,
        followUpAt: iso(form.followUpAt),
        assignToMe: isStaff,
        allowDuplicate: duplicates.length > 0,
      });
      onClose(true);
    } catch (err) {
      if (err instanceof DuplicateLeadError) setDuplicates(err.duplicates);
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <Modal title="Add lead" onClose={() => onClose(false)}>
      <form onSubmit={save} className="space-y-3">
        <Field name="Name"><input className={INPUT} required minLength={2} value={form.name} onChange={set("name")} /></Field>
        <Field name="Phone"><input className={INPUT} required minLength={10} inputMode="tel" value={form.phone} onChange={set("phone")} /></Field>
        <Field name="Email (optional)"><EmailInput className={INPUT} value={form.email} onChange={set("email")} /></Field>
        <Field name="Interested course"><input className={INPUT} required minLength={2} value={form.interestedCourse} onChange={set("interestedCourse")} /></Field>
        <Field name="Source">
          <select className={INPUT} value={form.source} onChange={set("source")}>
            {SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </Field>
        <Field name="Follow up on (optional)"><input className={INPUT} type="datetime-local" value={form.followUpAt} onChange={set("followUpAt")} /></Field>
        <Field name="Remarks (optional)"><input className={INPUT} value={form.note} onChange={set("note")} /></Field>
        <Problem text={error} />
        {duplicates.length ? (
          <ul className={`text-[11px] ${MUTED}`}>
            {duplicates.map((d) => (
              <li key={d.id}>{d.name} · {label(d.status)} · {d.assignedTo ? `with ${d.assignedTo}` : "unassigned"}</li>
            ))}
          </ul>
        ) : null}
        <button type="submit" className={`${BTN} w-full`} disabled={saving}>
          {duplicates.length ? "Add anyway" : "Save lead"}
        </button>
      </form>
    </Modal>
  );
}

function LogContact({ onClose }: { onClose: (saved: boolean) => void }) {
  const { data, error: loadError } = useLoad(getMyLeads);
  const [form, setForm] = useState({ leadId: "", channel: "CALL", note: "", followUpAt: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await logLeadContact(form.leadId, { channel: form.channel, note: form.note.trim(), followUpAt: iso(form.followUpAt) });
      onClose(true);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <Modal title="Log call or message" onClose={() => onClose(false)}>
      <form onSubmit={save} className="space-y-3">
        <Field name="My lead">
          <select className={INPUT} required value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}>
            <option value="" disabled>{data && data.length === 0 ? "Assign a lead to yourself first" : "Choose a lead"}</option>
            {data?.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.phone}</option>)}
          </select>
        </Field>
        <Field name="Contact type">
          <select className={INPUT} value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
            {["CALL", "WHATSAPP", "EMAIL", "VISIT"].map((c) => <option key={c} value={c}>{label(c)}</option>)}
          </select>
        </Field>
        <Field name="What was discussed"><textarea className={INPUT} rows={3} required minLength={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        <Field name="Next follow-up (optional)"><input className={INPUT} type="datetime-local" value={form.followUpAt} onChange={(e) => setForm({ ...form, followUpAt: e.target.value })} /></Field>
        <Problem text={error || loadError} />
        <button type="submit" className={`${BTN} w-full`} disabled={saving}>Save contact</button>
      </form>
    </Modal>
  );
}

export function StaffLeadTools({ onChanged }: { onChanged: () => void }) {
  const [open, setOpen] = useState<"add" | "log" | null>(null);
  const isStaff = useMockSession()?.role === "staff";
  const close = (changed: boolean) => {
    setOpen(null);
    if (changed) onChanged();
  };
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-wrap gap-2 px-4 pt-4 sm:px-6 lg:px-8">
      <button type="button" className={BTN} onClick={() => setOpen("add")}>Add lead</button>
      {isStaff ? <button type="button" className={BTN_GHOST} onClick={() => setOpen("log")}>Log call or message</button> : null}
      {open === "add" ? <AddLead isStaff={isStaff} onClose={close} /> : null}
      {open === "log" ? <LogContact onClose={close} /> : null}
    </div>
  );
}
