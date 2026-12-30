"use client";

import { m } from "motion/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import type { ClientErrorCode } from "@/lib/play/client-api";
import { cn } from "@/lib/utils";

/** Friendly copy for an API error code. role=alert so it is announced. */
export function ErrorNote({ code, className, action }: { code: ClientErrorCode | null; className?: string; action?: ReactNode }) {
  const t = useTranslations("play.errors");
  if (!code) return null;
  return (
    <div role="alert" className={cn("flex flex-wrap items-center gap-3 rounded-[12px] border border-accent bg-accent-soft px-4 py-3 text-[0.9375rem]", className)}>
      <span className="min-w-0 flex-1">{t(code)}</span>
      {action}
    </div>
  );
}

/**
 * One screen of the game. Rises 8px and fades in over 250ms, ease out (no
 * movement under reduced motion), and moves focus to its heading so screen
 * reader users hear where they are.
 */
export function Screen({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <m.section
      aria-label={label}
      className={cn("flex flex-col gap-6", className)}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </m.section>
  );
}

/** A heading that takes focus when it mounts (a new screen opened). */
export function ScreenTitle({ children, className, as: Tag = "h1" }: { children: ReactNode; className?: string; as?: "h1" | "h2" }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, []);
  return (
    <Tag ref={ref} tabIndex={-1} className={cn("text-h2 outline-none", className)}>
      {children}
    </Tag>
  );
}

/** Sticky bottom action area, thumb reachable on phones. */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("sticky bottom-0 z-20 short:static -mx-4 mt-auto border-t border-hairline bg-bg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]", className)}>
      {children}
    </div>
  );
}

/** Small spinner made of a rotating ring; static under reduced motion. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none", className)}
    />
  );
}
