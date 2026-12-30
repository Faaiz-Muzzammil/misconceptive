"use client";

import { m, useInView } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Four students in a row; one steps forward in lilac when scrolled into
 * view. A picture of "1 in 4": the number and sentence beside it carry the meaning.
 */
export function OneInFour({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });

  return (
    <div ref={ref} aria-hidden="true" className={cn("grid grid-cols-4 items-end gap-3 sm:gap-5", className)}>
      {[0, 1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 100 120" className="block h-auto w-full overflow-visible">
          {i === 1 ? (
            <m.g style={{ originX: "50%", originY: "100%" }} initial={{ scale: 1 }} animate={inView ? { scale: 1.12 } : undefined} transition={{ type: "spring", duration: 0.4, bounce: 0, delay: 0.2 }}>
              <Student className={cn("transition-[fill] delay-200 duration-300", inView ? "fill-accent" : "fill-hairline-strong")} />
            </m.g>
          ) : (
            <Student className="fill-hairline-strong" />
          )}
        </svg>
      ))}
    </div>
  );
}

function Student({ className }: { className: string }) {
  return (
    <g className={className}>
      <circle cx="50" cy="34" r="26" />
      <path d="M2 120c0-32 18-50 48-50s48 18 48 50Z" />
    </g>
  );
}
