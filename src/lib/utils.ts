import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's default scale, so it would read our
 * custom type sizes (`text-label`, `text-h1`, ...) as colours and drop them
 * whenever a colour such as `text-fg-muted` came later in the list. Teaching
 * it the scale keeps both.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["label", "body", "lead", "h3", "h2", "h1", "display"],
    },
  },
});

/** shadcn style class merge helper. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "No. 001" style case numbers. */
export function caseNumber(n: number): string {
  return String(n).padStart(3, "0");
}
