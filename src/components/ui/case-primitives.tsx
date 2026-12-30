import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

/** Mono metadata label: "Case file · No. 001", "Suspect · the neighbour". */
export function MonoLabel({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("font-mono text-label uppercase tracking-[0.08em] text-fg-muted", className)}
      {...props}
    />
  );
}

/** Joins label parts with the "·" separator (never a dash). */
export function Meta({ parts, className }: { parts: ReactNode[]; className?: string }) {
  return (
    <MonoLabel className={className}>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          {p}
        </span>
      ))}
    </MonoLabel>
  );
}

/** Letter badge for suspects: small dark rounded square. */
export function LetterBadge({ letter, className, size = "md" }: { letter: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "size-6 text-xs", md: "size-8 text-sm", lg: "size-11 text-lg" }[size];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-[var(--radius-badge)] bg-badge font-mono font-bold text-badge-fg",
        dims,
        className,
      )}
    >
      {letter}
    </span>
  );
}

/** Concept pill: dark pill, white text. */
export function ConceptPill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-badge px-3 py-1 font-mono text-[0.75rem] font-medium uppercase tracking-[0.06em] text-badge-fg",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Outline tag, the solid replacement for the proposal's dashed "Culprit" tag. */
export function Tag({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[0.75rem] uppercase tracking-[0.06em]",
        tone === "accent" ? "border-accent text-accent" : "border-hairline text-fg-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Rubber stamp for OPEN, SOLVED, CAUGHT. Static here; Phase 2 animates the
 * landing with anime.js (rotate and settle).
 */
export function Stamp({
  children,
  tone = "ink",
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: "ink" | "accent"; ref?: Ref<HTMLSpanElement> }) {
  return (
    <span
      {...rest}
      className={cn(
        "inline-block rotate-[-6deg] select-none rounded-[8px] border-[3px] px-3 py-1 font-mono text-lg font-extrabold uppercase tracking-[0.18em]",
        "shadow-[inset_0_0_0_2px_var(--surface),inset_0_0_0_3.5px_currentColor]",
        tone === "accent" ? "border-accent text-accent" : "border-fg text-fg",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Card surface. `file` adds the stack of files shadow for the main case card. */
export function Card({ className, file = false, ...props }: HTMLAttributes<HTMLDivElement> & { file?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-hairline bg-surface",
        file ? "shadow-file" : "shadow-soft",
        className,
      )}
      {...props}
    />
  );
}

/** Solid hairline divider (dash dividers are banned). */
export function Hairline({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-hairline", className)} />;
}
