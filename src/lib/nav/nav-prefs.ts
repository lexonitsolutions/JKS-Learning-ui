"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/base-url";

export type NavWorkspace = "student" | "admin" | "staff" | "head" | "instructor";

interface WorkspacePrefs {
  order: string[];
  autoCollapse: boolean;
}

const KEY = (w: NavWorkspace) => `jks_nav_prefs:${w}`;
const DEFAULTS: WorkspacePrefs = { order: [], autoCollapse: true };

function readLocal(w: NavWorkspace): WorkspacePrefs {
  try {
    const raw = localStorage.getItem(KEY(w));
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<WorkspacePrefs>;
    return {
      order: Array.isArray(parsed.order) ? parsed.order.filter((x) => typeof x === "string") : [],
      autoCollapse: parsed.autoCollapse !== false,
    };
  } catch {
    return DEFAULTS;
  }
}

function writeLocal(w: NavWorkspace, prefs: WorkspacePrefs) {
  try {
    localStorage.setItem(KEY(w), JSON.stringify(prefs));
  } catch {
    // Storage full or blocked: the order still applies for this visit.
  }
}

/**
 * The menu order and auto-collapse choice for one workspace. It is kept in this
 * browser at once and saved to the account, so it follows the person to other
 * devices. A signed-out or offline browser simply keeps the local copy.
 */
export function useNavPrefs(workspace: NavWorkspace) {
  const [prefs, setPrefs] = useState<WorkspacePrefs>(DEFAULTS);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the browser copy after mount
    setPrefs(readLocal(workspace));
    let alive = true;
    apiFetch("/me/nav-prefs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((all: Record<string, { order?: string[]; autoCollapse?: "on" | "off" }> | null) => {
        const saved = all?.[workspace];
        if (!alive || !saved || !Array.isArray(saved.order)) return;
        const next = { order: saved.order, autoCollapse: saved.autoCollapse !== "off" };
        writeLocal(workspace, next);
        setPrefs(next);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [workspace]);

  const save = useCallback(
    (next: WorkspacePrefs) => {
      setPrefs(next);
      writeLocal(workspace, next);
      void apiFetch("/me/nav-prefs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspace, order: next.order, autoCollapse: next.autoCollapse ? "on" : "off" }),
      }).catch(() => undefined);
    },
    [workspace],
  );

  return { prefs, save };
}

/** Puts items in the saved order; anything new or unknown keeps its default place after them. */
export function applyOrder<T extends { href: string }>(items: T[], order: string[]): T[] {
  if (!order.length) return items;
  const rank = new Map(order.map((href, i) => [href, i]));
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      const ra = rank.get(a.item.href);
      const rb = rank.get(b.item.href);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return a.i - b.i;
    })
    .map(({ item }) => item);
}
