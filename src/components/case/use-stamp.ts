"use client";

import { animate } from "animejs";
import { type RefObject, useEffect } from "react";

/**
 * Lands a rubber stamp (OPEN, SOLVED, CAUGHT) with anime.js: it drops from
 * large and tilted, then settles with a small overshoot. Reduced motion → a
 * plain fade. The stamp element must start with `opacity: 0` and must not
 * also be animated by Motion.
 */
export function useStampLanding(ref: RefObject<HTMLElement | null>, active: boolean, delayMs = 0) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    // Checked on the client only, so server and client render the same HTML.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anim = reduce
      ? animate(el, { opacity: [0, 1], duration: 200, delay: delayMs })
      : animate(el, {
          opacity: [0, 1],
          scale: [2.6, 1],
          rotate: [-24, -6],
          duration: 380,
          delay: delayMs,
          ease: "outBack(1.6)",
        });
    return () => {
      anim.pause();
    };
  }, [ref, active, delayMs]);
}
