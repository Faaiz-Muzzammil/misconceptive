import { cn } from "@/lib/utils";

/**
 * "Misconceptive" wordmark: "Mis" in the lilac accent (the misconception),
 * "conceptive" in the main colour (white on dark surfaces, ink on light). The styled halves are hidden
 * from screen readers, which read the whole word once instead.
 */
export function Wordmark({ className, as: Tag = "span" }: { className?: string; as?: "span" | "h1" }) {
  return (
    <Tag className={cn("font-display font-extrabold tracking-[-0.02em]", className)}>
      <span className="sr-only">Misconceptive</span>
      <span aria-hidden="true" className="text-accent">
        Mis
      </span>
      <span aria-hidden="true">conceptive</span>
    </Tag>
  );
}
