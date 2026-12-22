"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { listBills, updateBill, type Bill } from "@/lib/api/staff-work-api";
import { BTN, BTN_GHOST, CARD, Field, INPUT, Modal, MUTED, Page, Status, day, errorText, inrCents, label, useLoad } from "@/components/staff/ui";
import { FeeRequestModal } from "@/components/staff/fee-request-modal";
import { InvoiceModal } from "@/components/common/invoice-modal";
import { ProspectBillModal } from "@/components/staff/prospect-bill-modal";
import type { Invoice } from "@/lib/data/invoices-store";
import { TableScroll } from "@/components/common/table-scroll";

type StatusTab = "ALL" | Bill["status"];
const STATUS_TABS: [StatusTab, string][] = [
  ["ALL", "All"],
  ["PENDING", "Unpaid"],
  ["PAID", "Paid"],
  ["REFUNDED", "Refunded"],
  ["CANCELLED", "Cancelled"],
];
const STATUS_STYLE: Record<Bill["status"], string> = {
  PAID: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  PENDING: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  REFUNDED: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  CANCELLED: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
};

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
  const [statusTab, setStatusTab] = useState<StatusTab>("ALL");
  const all = data ?? [];
  const rows = statusTab === "ALL" ? all : all.filter((b) => b.status === statusTab);
  const totals = {
    count: all.length,
    billed: all.filter((b) => b.status !== "CANCELLED").reduce((t, b) => t + b.totalCents, 0),
    paid: all.filter((b) => b.status === "PAID").reduce((t, b) => t + b.totalCents, 0),
    unpaid: all.filter((b) => b.status === "PENDING").reduce((t, b) => t + b.totalCents, 0),
    unpaidCount: all.filter((b) => b.status === "PENDING").length,
  };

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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Invoices", String(totals.count)],
          ["Total billed", inrCents(totals.billed)],
          ["Collected", inrCents(totals.paid)],
          ["Unpaid", `${totals.unpaidCount} · ${inrCents(totals.unpaid)}`],
        ].map(([k, v]) => (
          <div key={k} className={CARD}>
            <p className={`text-[10px] font-bold uppercase tracking-wide ${MUTED}`}>{k}</p>
            <p className="mt-1 text-lg font-black text-slate-900 dark:text-white">{v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <input className={`${INPUT} sm:w-80`} aria-label="Search" placeholder="Search name, number, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Invoice status">
          {STATUS_TABS.map(([key, name]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={statusTab === key}
              onClick={() => setStatusTab(key)}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                statusTab === key
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {sent ? <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Sent to the course head for approval.</p> : null}
      <Status loading={loading && !data} error={error} empty={!!data && rows.length === 0 && "No bills found."} />

      {rows.length > 0 ? (
        <TableScroll className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-surface-secondary">
          <table className="w-full min-w-[1000px] text-left text-xs">
            <thead>
              <tr className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="sticky-l min-w-[130px] py-3 pl-4 pr-3">Invoice #</th>
                <th className="sticky-l sticky-edge min-w-[190px] py-3 pr-3" style={{ "--sticky-left": "130px" } as React.CSSProperties}>Student</th>
                <th className="px-3 py-3">Course</th>
                <th className="px-3 py-3">Batch</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Date</th>
                <th className="sticky-r py-3 pl-3 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 dark:text-slate-300 [&>tr>td]:border-b [&>tr>td]:border-slate-100 dark:[&>tr>td]:border-slate-800/80">
              {rows.map((b) => (
                <tr key={b.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="sticky-l min-w-[130px] py-3 pl-4 pr-3 font-mono text-[11px] font-bold text-slate-900 dark:text-white">{b.invoiceNumber}</td>
                  <td className="sticky-l sticky-edge min-w-[190px] py-3 pr-3" style={{ "--sticky-left": "130px" } as React.CSSProperties}>
                    <p className="font-bold text-slate-900 dark:text-white">{b.studentName}</p>
                    <p className={`text-[11px] ${MUTED}`}>{b.studentPhone || b.studentEmail}</p>
                  </td>
                  <td className="max-w-[240px] truncate px-3 py-3" title={b.courseTitle}>{b.courseTitle}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{b.batchTiming || "—"}</td>
                  <td className="px-3 py-3 text-right font-black text-slate-900 dark:text-white">{inrCents(b.totalCents)}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold ${STATUS_STYLE[b.status]}`}>
                      {b.status === "PENDING" ? "Unpaid" : label(b.status)}
                    </span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{day(b.createdAt)}</td>
                  <td className="sticky-r py-3 pl-3 pr-4">
                    <div className="flex justify-end gap-1.5 whitespace-nowrap">
                      <button type="button" className={BTN_GHOST} onClick={() => setViewing(b)}>View</button>
                      {b.status === "PENDING" ? (
                        <>
                          <button type="button" className={BTN_GHOST} onClick={() => setEditing(b)}>Edit</button>
                          <button type="button" className={BTN_GHOST} onClick={() => setAmountFor(b)}>Change amount</button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      ) : null}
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
