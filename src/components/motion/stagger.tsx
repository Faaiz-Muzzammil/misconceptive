"use client";

import { m, useReducedMotion, type Variants } from "motion/react";
import { Children, type ReactNode } from "react";

/**
 * A staged entrance for one infrequent moment (the hero, a closing panel).
 * Each child is one semantic chunk (title, lede, actions) and enters 100ms
 * after the one before: opacity, 4px of blur and 12px of rise over 300ms,
 * ease out. Reduced motion keeps a plain fade with no blur and no rise.
 * Must sit inside <MotionProvider>.
 */
export function Stagger({
  children,
  className,
  delay = 0,
  inView = false,
}: {
  children: ReactNode;
  className?: string;
  /** Seconds before the first chunk enters. */
  delay?: number;
  /** Start when scrolled into view instead of on mount. */
  inView?: boolean;
}) {
  const reduce = useReducedMotion();

  // One hidden state on server and client (so hydration matches); reduced
  // motion only changes the transition: rise and blur clear at once, the
  // opacity fades.
  const item: Variants = {
    hidden: { opacity: 0, y: 12, filter: "blur(4px)" },
    show: {
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: reduce
        ? { duration: 0.2, y: { duration: 0 }, filter: { duration: 0 } }
        : { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
    },
  };

  const trigger = inView
    ? { whileInView: "show", viewport: { once: true, amount: 0.4 } }
    : { animate: "show" };

  return (
    <m.div
      className={className}
      initial="hidden"
      {...trigger}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: delay } } }}
    >
      {Children.toArray(children).map((child, i) => (
        <m.div key={i} variants={item}>
          {child}
        </m.div>
      ))}
    </m.div>
  );
}
