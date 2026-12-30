"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** How far a pupil may travel, in portrait units. */
const REACH = 3.2;

/**
 * Every portrait inside follows the pointer with its eyes. One listener and
 * one frame per move, written straight to CSS variables, so React never
 * renders. Mouse and trackpad only, never under reduced motion. Decorative.
 */
export function WatchfulEyes({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;

    let frame = 0;
    let x = 0;
    let y = 0;
    const aim = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      for (const p of el.querySelectorAll<SVGElement>("[data-portrait]")) {
        const r = p.getBoundingClientRect();
        const dx = x - (r.left + r.width / 2);
        const dy = y - (r.top + r.height * 0.42);
        const far = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, far / 140) * REACH;
        p.style.setProperty("--look-x", `${((dx / far) * pull).toFixed(2)}px`);
        p.style.setProperty("--look-y", `${((dy / far) * pull * 0.7).toFixed(2)}px`);
      }
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      frame ||= requestAnimationFrame(aim);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
