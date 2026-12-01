"use client";

import { useCallback, useState } from "react";
import { getPageAccess, listPageFeatures, savePageAccess, ROLE_NAMES, type ManagedRole, type PageAccess, type PageFeature } from "@/lib/api/access-api";
import { BTN, BTN_GHOST, MUTED, Modal, Status, errorText, useLoad } from "@/components/staff/ui";

export const NO_CHANGES: PageAccess = { hidden: [], granted: [] };

const toggle = (list: string[], key: string, include: boolean) =>
  include ? [...new Set([...list, key])] : list.filter((k) => k !== key);

function Group({ title, items, isOn, set }: { title: string; items: PageFeature[]; isOn: (f: PageFeature) => boolean; set: (f: PageFeature, on: boolean) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[11px] font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">{title}</legend>
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {items.map((f) => (
          <label key={f.key} className="flex items-center gap-2 rounded-lg px-1 py-1 text-xs text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800">
            <input type="checkbox" checked={isOn(f)} onChange={(e) => set(f, e.target.checked)} />
            <span>{f.label}</span>
            {f.sensitive ? <span className="rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">sensitive</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Tick boxes for what one person sees: their own pages, plus any admin pages. */
export function PagePicker({ role, value, onChange }: { role: ManagedRole; value: PageAccess; onChange: (next: PageAccess) => void }) {
  const { data, error, loading } = useLoad(listPageFeatures);
  if (!data) return <Status loading={loading} error={error} />;
  const own = data.filter((f) => f.roles.includes(role));
  const extra = data.filter((f) => f.grantable && !f.roles.includes(role));
  return (
    <div className="space-y-4">
      <Group
        title={`${ROLE_NAMES[role]} workspace pages (untick to hide)`}
        items={own}
        isOn={(f) => !value.hidden.includes(f.key)}
        set={(f, on) => onChange({ ...value, hidden: toggle(value.hidden, f.key, !on) })}
      />
      <Group
        title="Extra admin pages (tick to give)"
        items={extra}
        isOn={(f) => value.granted.includes(f.key)}
        set={(f, on) => onChange({ ...value, granted: toggle(value.granted, f.key, on) })}
      />
      <p className={`text-[11px] ${MUTED}`}>
        A given admin page lets this person view and change what is on it, as an administrator would, but never delete. Account management, settings and permissions cannot be given.
      </p>
    </div>
  );
}

/** Edit the pages of an existing user. */
export function PageAccessModal({ userId, onClose, onSaved }: { userId: string; onClose: () => void; onSaved?: () => void }) {
  const load = useCallback(() => getPageAccess(userId), [userId]);
  const { data, error, loading } = useLoad(load);
  const [draft, setDraft] = useState<PageAccess | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const value = draft ?? data;

  const save = async () => {
    if (!value) return;
    setSaving(true);
    setProblem(null);
    try {
      await savePageAccess(userId, value);
      onSaved?.();
      onClose();
    } catch (e) {
      setProblem(errorText(e));
      setSaving(false);
    }
  };

  return (
    <Modal title={data ? `Page access: ${data.name}` : "Page access"} onClose={onClose}>
      <Status loading={loading && !data} error={error || problem} />
      {data && value ? (
        <div className="space-y-4">
          <p className={`break-all text-xs ${MUTED}`}>{data.email} · {ROLE_NAMES[data.role]}</p>
          <PagePicker role={data.role} value={value} onChange={setDraft} />
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" className={BTN_GHOST} onClick={() => setDraft(NO_CHANGES)}>Reset to default</button>
            <button type="button" className={BTN} disabled={saving} onClick={save}>{saving ? "Saving…" : "Save access"}</button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
