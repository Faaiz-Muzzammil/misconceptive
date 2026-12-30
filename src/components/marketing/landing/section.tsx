import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Page width and side padding shared by the header, every section and the footer. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}

/**
 * One landing section. Every section has its own ground and its own layout, so
 * no two neighbours look alike. In page order: hero (page), problem (soft
 * lilac), how (page), try (black stage), features (solid lilac), teachers
 * (surface), research (plum), FAQ (page), closing call (black panel).
 */
export function Section({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("py-16 sm:py-20 lg:py-28", className)}>
      {children}
    </section>
  );
}

/** Section title and lede, left aligned. */
export function SectionHead({ id, title, lede, className, ledeClassName }: { id: string; title: ReactNode; lede?: ReactNode; className?: string; ledeClassName?: string }) {
  return (
    <header className={cn("flex max-w-2xl flex-col gap-4", className)}>
      <h2 id={`${id}-title`} className="text-h1">
        {title}
      </h2>
      {lede && <p className={cn("text-lead text-fg-muted", ledeClassName)}>{lede}</p>}
    </header>
  );
}
