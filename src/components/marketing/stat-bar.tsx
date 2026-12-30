"use client";

import { m } from "motion/react";

/**
 * A share of 100 as one bar that fills when it scrolls into view. The number
 * above it carries the meaning. The track watches the viewport, not the fill:
 * a fill scaled to zero has no area, so the browser can miss it entirely.
 */
export function StatBar({ value }: { value: number }) {
  return (
    <m.span
      aria-hidden="true"
      className="block h-2.5 overflow-hidden rounded-full bg-hairline-strong"
      initial="empty"
      whileInView="full"
      viewport={{ once: true, amount: 0.5 }}
    >
      <m.span
        className="block h-full origin-left rounded-full bg-accent"
        variants={{ empty: { scaleX: 0 }, full: { scaleX: value / 100 } }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
      />
    </m.span>
  );
}
