"use client";

import { m, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { type PointerEvent, type ReactNode, useEffect, useState } from "react";

/**
 * Tilts its child a few degrees toward the pointer, like a file you lean in
 * to read. Only for a mouse or trackpad (never touch), never under reduced
 * motion, and it settles flat again when the pointer leaves. Decorative:
 * nothing here carries meaning. Must sit inside <MotionProvider>.
 */
export function PointerTilt({ children, className, max = 5 }: { children: ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const [fine, setFine] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setFine(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const spring = { stiffness: 180, damping: 22, mass: 0.6 };
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-max, max]), spring);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [max, -max]), spring);

  const active = fine && !reduce;

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (!active) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  }

  function onLeave() {
    px.set(0);
    py.set(0);
  }

  return (
    <div className={className} onPointerMove={onMove} onPointerLeave={onLeave} style={{ perspective: 1200 }}>
      <m.div style={active ? { rotateX, rotateY, transformStyle: "preserve-3d" } : undefined}>{children}</m.div>
    </div>
  );
}
