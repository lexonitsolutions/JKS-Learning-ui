"use client";

import { useState } from "react";
import { createFeeRequest, type FeeRequest } from "@/lib/api/staff-work-api";
import { BTN, Field, INPUT, Modal, MUTED, errorText, inrCents } from "./ui";

export function FeeRequestModal({
  target,
  onClose,
  onSent,
}: {
  target: { type: FeeRequest["type"]; id: string; title: string; currentCents: number };
  onClose: () => void;
  onSent: () => void;
}) {
  const [amount, setAmount] = useState(String(target.currentCents / 100));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rupees = Number(amount);
    if (!amount.trim() || !Number.isFinite(rupees) || rupees < 0) return setError("Enter a valid amount.");
    setSaving(true);
    setError(null);
    try {
      await createFeeRequest({
        type: target.type,
        ...(target.type === "FEE_CHANGE" ? { enrollmentId: target.id } : { invoiceId: target.id }),
        proposedAmountCents: Math.round(rupees * 100),
        reason: reason.trim(),
      });
      onSent();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={target.type === "FEE_CHANGE" ? "Request fee change" : "Request bill amount change"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className={`text-xs ${MUTED}`}>
          {target.title} · currently {inrCents(target.currentCents)}. Nothing changes until an admin and then the course head approve.
        </p>
        <Field name={target.type === "FEE_CHANGE" ? "New total course fee (₹)" : "New bill amount (₹)"}>
          <input className={INPUT} type="number" min="0" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field name="Reason (discount, concession or correction)">
          <textarea className={INPUT} rows={3} required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {error ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
        <button type="submit" className={`${BTN} w-full`} disabled={saving}>
          {saving ? "Sending…" : "Send for approval"}
        </button>
      </form>
    </Modal>
  );
}
