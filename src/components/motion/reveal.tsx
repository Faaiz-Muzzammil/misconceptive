"use client";

import { m } from "motion/react";
import type { ReactNode } from "react";

/**
 * Fades a block up once as it scrolls into view. Spring, under 400ms feel.
 * Must sit inside <MotionProvider>. Reduced motion keeps the fade only.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "li";
}) {
  const Tag = as === "li" ? m.li : m.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ type: "spring", stiffness: 260, damping: 30, delay }}
    >
      {children}
    </Tag>
  );
}
