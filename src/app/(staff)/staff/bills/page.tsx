"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { listBills, updateBill, type Bill } from "@/lib/api/staff-work-api";
import { BTN, BTN_GHOST, CARD, Field, INPUT, Modal, MUTED, Page, Status, day, errorText, inrCents, label, useLoad } from "@/components/staff/ui";
import { FeeRequestModal } from "@/components/staff/fee-request-modal";
import { InvoiceModal } from "@/components/common/invoice-modal";
import { ProspectBillModal } from "@/components/staff/prospect-bill-modal";
import type { Invoice } from "@/lib/data/invoices-store";

/** The shape the shared printable invoice expects. */
function printable(b: Bill): Invoice {
  const amount = b.totalCents / 100;
  return {
    id: b.id,
    invoiceNumber: b.invoiceNumber,
    issueDate: b.createdAt,
    dueDate: b.createdAt,
    studentName: b.studentName,
    studentEmail: b.studentEmail,
    studentPhone: b.studentPhone,
    studentAddress: b.studentAddress ?? "",
    items: [{ description: b.courseTitle, courseSlug: "", qty: 1, unitPrice: amount, totalPrice: amount }],
    subtotal: amount,
    discountAmount: 0,
    taxableAmount: amount,
    cgstRate: 0,
    cgstAmount: 0,
    sgstRate: 0,
    sgstAmount: 0,
    totalAmount: amount,
    paymentMode: "UPI",
    paymentStatus: b.status === "PAID" ? "Paid" : b.status === "REFUNDED" ? "Refunded" : "Pending",
    transactionRef: "—",
    batchTiming: b.batchTiming ?? undefined,
  };
}

function EditModal({ bill, onClose, onSaved }: { bill: Bill; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    studentName: bill.studentName,
    studentPhone: bill.studentPhone,
    studentAddress: bill.studentAddress ?? "",
    batchTiming: bill.batchTiming ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateBill(bill.id, form);
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };
  return (
    <Modal title={`Edit ${bill.invoiceNumber}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        {(
          [["studentName", "Student name"], ["studentPhone", "Phone"], ["studentAddress", "Address"], ["batchTiming", "Batch timing"]] as const
        ).map(([key, name]) => (
          <Field key={key} name={name}>
            <input className={INPUT} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </Field>
        ))}
        {error ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p> : null}
        <button type="submit" className={`${BTN} w-full`} disabled={saving}>Save details</button>
      </form>
    </Modal>
  );
}

export default function StaffBillsPage() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<Bill | null>(null);
  const [amountFor, setAmountFor] = useState<Bill | null>(null);
  const [sent, setSent] = useState(false);
  const [viewing, setViewing] = useState<Bill | null>(null);
  const [billingNew, setBillingNew] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const load = useCallback(() => listBills(term || undefined), [term]);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Page
      title="Invoices and bills"
      subtitle="Edit bill details freely. Any amount change goes to approval."
      actions={
        <>
          <Link href="/staff/students" className={BTN}>Bill a candidate</Link>
          <button type="button" className={BTN_GHOST} onClick={() => setBillingNew(true)}>Bill a new person</button>
        </>
      }
    >
      <input className={`${INPUT} sm:w-80`} aria-label="Search" placeholder="Search name, number, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
      {sent ? <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Sent to the course head for approval.</p> : null}
      <Status loading={loading && !data} error={error} empty={!!data && data.length === 0 && "No bills found."} />
      <ul className="space-y-3">
        {(data ?? []).map((b) => (
          <li key={b.id} className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{b.studentName} · {inrCents(b.totalCents)}</p>
              <p className={`text-[11px] ${MUTED}`}>
                {b.invoiceNumber} · {b.courseTitle} · {day(b.createdAt)} · {b.status === "PENDING" ? "Unpaid" : label(b.status)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN_GHOST} onClick={() => setViewing(b)}>View / download</button>
            {b.status === "PENDING" ? (
              <>
                <button type="button" className={BTN_GHOST} onClick={() => setEditing(b)}>Edit details</button>
                <button type="button" className={BTN_GHOST} onClick={() => setAmountFor(b)}>Request amount change</button>
              </>
            ) : null}
            </div>
          </li>
        ))}
      </ul>
      <InvoiceModal invoice={viewing ? printable(viewing) : null} onClose={() => setViewing(null)} />
      {billingNew ? <ProspectBillModal onClose={() => setBillingNew(false)} onSaved={reload} /> : null}
      {editing ? <EditModal bill={editing} onClose={() => setEditing(null)} onSaved={reload} /> : null}
      {amountFor ? (
        <FeeRequestModal
          target={{ type: "INVOICE_AMOUNT", id: amountFor.id, title: `${amountFor.studentName} · ${amountFor.invoiceNumber}`, currentCents: amountFor.totalCents }}
          onClose={() => setAmountFor(null)}
          onSent={() => setSent(true)}
        />
      ) : null}
    </Page>
  );
}
