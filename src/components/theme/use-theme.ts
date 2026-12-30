"use client";

import { useCallback, useEffect, useState } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";

const EVENT = "mc-theme-change";

/**
 * The current colour theme and a setter. Every toggle on the page shares it:
 * a change fires one window event that the others listen for. The swap turns
 * transitions off for one frame, so every colour changes at once instead of
 * smearing. `null` until mounted, so server and client render the same HTML.
 */
export function useTheme(): [Theme | null, (next: Theme) => void] {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const read = () => setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);

  const choose = useCallback((next: Theme) => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    // Force a style flush, then let transitions back on after the next frame.
    void root.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [theme, choose];
}
