"use client";

import { useState } from "react";
import { createProspectBill, listBillableCourses } from "@/lib/api/staff-ops-api";
import { BTN, Field, INPUT, MUTED, Modal, Status, errorText, inrCents, useLoad } from "./ui";
import { EmailInput } from "@/components/common/email-input";

const EMPTY = { name: "", email: "", phone: "", courseId: "", address: "" };

export function ProspectBillModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const courses = useLoad(listBillableCourses);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const course = courses.data?.find((c) => c.id === form.courseId);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createProspectBill({ ...form, address: form.address.trim() || undefined });
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  const text = (key: "name" | "email" | "phone" | "address", name: string, type = "text", required = true) => (
    <Field name={name}>
      {type === "email" ? (
        <EmailInput className={INPUT} required={required} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      ) : (
        <input className={INPUT} type={type} required={required} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      )}
    </Field>
  );

  return (
    <Modal title="Bill someone not yet enrolled" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        {text("name", "Name")}
        {text("email", "Email", "email")}
        {text("phone", "Phone", "tel")}
        <Field name="Course">
          <select className={INPUT} required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
            <option value="" disabled>Choose a course</option>
            {courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </Field>
        {text("address", "Address (optional)", "text", false)}
        {course ? <p className={`text-xs ${MUTED}`}>Billed at the list price of {inrCents(course.priceCents)}. For any other amount, create the bill and then request a change.</p> : null}
        <Status loading={false} error={error || courses.error} />
        <button type="submit" className={`${BTN} w-full`} disabled={saving}>Create bill</button>
      </form>
    </Modal>
  );
}
