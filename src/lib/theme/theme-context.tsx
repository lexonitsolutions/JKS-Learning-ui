"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

export type Theme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  /** `origin` (viewport px) is where the corner-sweep reveal starts, e.g. the clicked button. */
  setTheme: (theme: Theme, origin?: ThemeOrigin) => void;
  toggleTheme: (origin?: ThemeOrigin) => void;
}

export interface ThemeOrigin {
  x: number;
  y: number;
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

/**
 * Runs `apply` inside a view transition so the new theme is revealed as a
 * circle growing from `origin` (default: the top-right corner) to the far
 * corner. Falls back to an instant switch without the API or for reduced motion.
 */
function withThemeSweep(apply: () => void, origin?: ThemeOrigin) {
  const doc = document as ViewTransitionDoc;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce) {
    apply();
    return;
  }
  const x = origin?.x ?? window.innerWidth;
  const y = origin?.y ?? 0;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  root.classList.add("theme-sweeping");
  const transition = doc.startViewTransition(apply);
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => root.classList.remove("theme-sweeping"));
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const STORAGE_KEY = "jks-theme";

/** Light is the default until a visitor picks something else in the theme toggle. */
const DEFAULT_THEME: Theme = "light";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeClass(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (resolved === "dark") {
    root.classList.add("dark");
    root.setAttribute("data-theme", "dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
    root.style.colorScheme = "light";
  }
  // Dispatch custom event for 3D canvases, charts & non-react listeners
  window.dispatchEvent(new CustomEvent("jks_theme_changed", { detail: { theme: resolved } }));
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(DEFAULT_THEME);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [mounted, setMounted] = useState(false);

  // Initialize theme on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
      const initialTheme: Theme = stored === "light" || stored === "dark" || stored === "system" ? stored : DEFAULT_THEME;
      setThemeState(initialTheme);

      const resolved = initialTheme === "system" ? getSystemTheme() : initialTheme;
      setResolvedTheme(resolved);
      applyThemeClass(resolved);
    } catch {
      const resolved: ResolvedTheme = "light";
      setResolvedTheme(resolved);
      applyThemeClass(resolved);
    }
    setMounted(true);
  }, []);

  // Listen to system theme changes when in "system" mode
  useEffect(() => {
    if (!mounted) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleChange = () => {
      if (theme === "system") {
        const newResolved = mediaQuery.matches ? "dark" : "light";
        setResolvedTheme(newResolved);
        applyThemeClass(newResolved);
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme, mounted]);

  const setTheme = useCallback((newTheme: Theme, origin?: ThemeOrigin) => {
    try {
      localStorage.setItem(STORAGE_KEY, newTheme);
    } catch {}

    const resolved = newTheme === "system" ? getSystemTheme() : newTheme;
    const apply = () => {
      setThemeState(newTheme);
      setResolvedTheme(resolved);
      applyThemeClass(resolved);
    };
    // Only sweep when the colours actually change.
    if (resolved !== (document.documentElement.classList.contains("dark") ? "dark" : "light")) withThemeSweep(apply, origin);
    else apply();
  }, []);

  const toggleTheme = useCallback(
    (origin?: ThemeOrigin) => {
      const nextTheme: Theme = resolvedTheme === "dark" ? "light" : "dark";
      setTheme(nextTheme, origin);
    },
    [resolvedTheme, setTheme],
  );

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    // Fallback for components rendered outside provider
    return {
      theme: DEFAULT_THEME,
      resolvedTheme: "light" as ResolvedTheme,
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return context;
}
