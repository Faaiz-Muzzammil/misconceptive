"use client";

import { AnimatePresence, m } from "motion/react";
import { MoonIcon, SunIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { useTheme } from "./use-theme";

/**
 * A compact icon button for the header that flips the theme. The icon
 * cross fades (scale 0.25 to 1, blur 4px to 0, a 0.3s spring with no
 * bounce). It shows what you will switch to, and its label says so.
 * Must sit inside <MotionProvider>.
 */
export function ThemeSwitch({ className, labels }: { className?: string; labels: { toLight: string; toDark: string } }) {
  const [theme, choose] = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? labels.toLight : labels.toDark;
  const Icon = next === "light" ? SunIcon : MoonIcon;

  return (
    <button
      type="button"
      onClick={() => theme && choose(next)}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-grid size-11 place-items-center rounded-full text-fg-muted transition-colors duration-150 hover:bg-panel hover:text-fg",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {theme && (
          <m.span
            key={next}
            className="grid place-items-center"
            initial={{ opacity: 0, scale: 0.25, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.25, filter: "blur(4px)" }}
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
          >
            <Icon className="size-5" />
          </m.span>
        )}
      </AnimatePresence>
    </button>
  );
}
