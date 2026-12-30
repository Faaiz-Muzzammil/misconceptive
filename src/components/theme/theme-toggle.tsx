"use client";

import { MoonIcon, SunIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { useTheme } from "./use-theme";

/**
 * Light and dark as a two option radio group. A lilac thumb slides under
 * the chosen option (250ms, ease out; the global reduced motion rule makes
 * it instant).
 */
export function ThemeToggle({ className, labels }: { className?: string; labels: { light: string; dark: string; toggle: string } }) {
  const [theme, choose] = useTheme();

  return (
    <div role="radiogroup" aria-label={labels.toggle} className={cn("relative inline-grid grid-cols-2 rounded-full border border-hairline bg-surface p-1", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-brand transition-[translate,opacity] duration-[250ms] ease-[var(--ease-out)]",
          theme === null && "opacity-0",
          theme === "dark" && "translate-x-full",
        )}
      />
      {(["light", "dark"] as const).map((t) => {
        const Icon = t === "light" ? SunIcon : MoonIcon;
        const on = theme === t;
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => choose(t)}
            className={cn(
              "relative inline-flex min-h-11 min-w-20 items-center justify-center gap-1.5 rounded-full px-3 font-mono text-label uppercase transition-colors duration-150",
              on ? "text-brand-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            <Icon className="size-4" />
            {labels[t]}
          </button>
        );
      })}
    </div>
  );
}
