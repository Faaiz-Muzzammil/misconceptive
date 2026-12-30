"use client";

import { m, useReducedMotion } from "motion/react";
import { Children, type ReactNode } from "react";

/**
 * Plays a list in order the first time it scrolls into view, like messages
 * arriving in a chat. Each item rises 8px and fades in, `gap` seconds after
 * the last. Reduced motion shows the whole list with one fade. Renders an
 * <ol>, each child wrapped in an <li>. Must sit inside <MotionProvider>.
 */
export function Sequence({ children, className, gap = 0.45, itemClassName }: { children: ReactNode; className?: string; gap?: number; itemClassName?: string }) {
  const reduce = useReducedMotion();
  return (
    <m.ol
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.5 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : gap, delayChildren: 0.15 } } }}
    >
      {Children.toArray(children).map((child, i) => (
        <m.li
          key={i}
          className={itemClassName}
          variants={{
            hidden: { opacity: 0, y: 8 },
            show: {
              opacity: 1,
              y: 0,
              transition: reduce ? { duration: 0.2, y: { duration: 0 } } : { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
            },
          }}
        >
          {child}
        </m.li>
      ))}
    </m.ol>
  );
}
