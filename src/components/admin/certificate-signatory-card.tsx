"use client";

import React, { useState } from "react";
import { AlertTriangle, Loader2, PenLine } from "lucide-react";
import { saveCertificateSignatory, type CertificateSignatory } from "@/lib/data/certificates-api";

const INPUT =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-primary-blue dark:border-slate-700 dark:bg-surface-elevated dark:text-white";

/**
 * Who signs certificates. Nothing can be issued or approved until this is set.
 * Mount it with a `key` tied to the saved value so the fields follow it.
 */
export function CertificateSignatoryCard({
  signatory,
  onSaved,
}: {
  signatory: CertificateSignatory | null;
  onSaved: (signatory: CertificateSignatory) => void;
}) {
  const [name, setName] = useState(signatory?.name ?? "");
  const [role, setRole] = useState(signatory?.role ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const unchanged = name.trim() === (signatory?.name ?? "") && role.trim() === (signatory?.role ?? "");
  const complete = name.trim().length >= 2 && role.trim().length >= 2;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const res = await saveCertificateSignatory({ name: name.trim(), role: role.trim() });
    setSaving(false);
    if (res.signatory) {
      onSaved(res.signatory);
    } else {
      setMessage({ ok: false, text: res.error || "Could not save the signatory." });
    }
  };

  return (
    <form
      id="certificate-signatory"
      onSubmit={handleSubmit}
      className="rounded-[20px] border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-surface-secondary"
    >
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <PenLine className="h-4 w-4 text-primary-blue" aria-hidden="true" />
        Certificate signatory
      </h2>
      {signatory ? (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          New certificates are signed with this name. You can use a different one when issuing a certificate.
        </p>
      ) : (
        <p className="mt-1 flex items-start gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Decide who signs certificates before approving or issuing any.
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Full name of the signing person"
            className={`mt-1 font-normal ${INPUT}`}
          />
        </label>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
          Designation
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            maxLength={80}
            placeholder="e.g. Academic Director"
            className={`mt-1 font-normal ${INPUT}`}
          />
        </label>
        <button
          type="submit"
          disabled={saving || !complete || unchanged}
          className="inline-flex h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary-fill px-5 text-xs font-bold text-white hover:bg-blue-600 disabled:cursor-default disabled:opacity-50"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          Save
        </button>
      </div>
      {message && <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">{message.text}</p>}
    </form>
  );
}
