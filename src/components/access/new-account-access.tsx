"use client";

import { savePageAccess, type ManagedRole, type PageAccess } from "@/lib/api/access-api";
import { errorText } from "@/components/staff/ui";
import { PagePicker } from "./page-picker";

/** The "which pages?" question asked while creating an account. */
export function NewAccountAccess({ role, value, onChange }: { role: ManagedRole; value: PageAccess; onChange: (next: PageAccess) => void }) {
  const changes = value.hidden.length + value.granted.length;
  return (
    <details className="w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <summary className="cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-100">
        Page access: {changes ? `${value.granted.length} extra, ${value.hidden.length} hidden` : "default pages"} (click to choose)
      </summary>
      <div className="mt-3">
        <PagePicker role={role} value={value} onChange={onChange} />
      </div>
    </details>
  );
}

/**
 * Applies the choice once the account exists. Returns a message when it could not
 * be saved, so the account is not silently left with the wrong pages.
 */
export async function applyNewAccountAccess(userId: string, access: PageAccess): Promise<string | null> {
  if (!access.hidden.length && !access.granted.length) return null;
  try {
    await savePageAccess(userId, access);
    return null;
  } catch (e) {
    return `The account was created, but its page access was not saved: ${errorText(e)} Set it under Settings → Workspaces & access.`;
  }
}
