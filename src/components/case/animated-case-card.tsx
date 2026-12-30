"use client";

import { domAnimation, LazyMotion, m, MotionConfig, useInView } from "motion/react";
import { useRef } from "react";
import { ConceptPill, LetterBadge, Meta, MonoLabel, Stamp, Tag } from "@/components/ui/case-primitives";
import { cn } from "@/lib/utils";
import { useStampLanding } from "./use-stamp";

export interface AnimatedCaseCardProps {
  number: string;
  subject: string;
  title: string;
  hook: string;
  concept: string;
  conceptLabel: string;
  stamp: string;
  suspects: { id: string; role: string; did: string; tag?: string }[];
  /** Tilt of the whole stack, for variety between layouts. */
  tilt?: number;
  className?: string;
}

/**
 * Case 001 card with the signature entrance:
 * 1. two file sheets settle (Motion)
 * 2. the card slides up out of the stack (Motion, spring)
 * 3. the OPEN stamp lands with a rotate and settle (anime.js, stamp only)
 * 4. suspects reveal one by one, the culprit tag last (Motion)
 * Motion and anime.js never touch the same element. Reduced motion → fades.
 */
export function AnimatedCaseCard({ number, subject, title, hook, concept, conceptLabel, stamp, suspects, tilt = 0, className }: AnimatedCaseCardProps) {
  const root = useRef<HTMLDivElement>(null);
  const stampRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(root, { once: true, amount: 0.35 });

  const STAMP_AT = 0.62; // seconds
  const SUSPECTS_AT = 0.82;

  useStampLanding(stampRef, inView, STAMP_AT * 1000);

  const show = inView ? "show" : "hidden";
  const spring = { type: "spring", stiffness: 260, damping: 26 } as const;

  return (
    <LazyMotion features={domAnimation} strict>
      {/* reducedMotion="user": Motion drops movement and keeps fades for users who ask. */}
      <MotionConfig reducedMotion="user">
      <div ref={root} className={cn("relative w-full max-w-[26rem]", className)} style={{ rotate: `${tilt}deg` }}>
        {/* File stack behind the card */}
        {[
          { r: -4, x: -10, y: 14, d: 0 },
          { r: 3, x: 12, y: 8, d: 0.06 },
        ].map((s, i) => (
          <m.div
            key={i}
            aria-hidden="true"
            className="absolute inset-0 rounded-[var(--radius-card)] border border-hairline bg-surface"
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.25, delay: s.d }}
            style={{ rotate: `${s.r}deg`, x: s.x, y: s.y }}
          />
        ))}

        <m.article
          aria-label={`${title}. ${hook}`}
          className="relative rounded-[var(--radius-card)] border border-hairline bg-surface p-5 shadow-file sm:p-6"
          initial={{ opacity: 0, y: 56 }}
          animate={inView ? { opacity: 1, y: 0 } : undefined}
          transition={{ ...spring, delay: 0.12 }}
        >
          <div className="flex items-start justify-between gap-4">
            <Meta parts={[`Case ${number}`, subject]} className="whitespace-nowrap" />
            <Stamp
              ref={stampRef}
              tone="accent"
              className="-mt-1 shrink-0 rotate-0 text-sm sm:text-base"
              style={{ opacity: 0, transform: "rotate(-6deg)" }}
            >
              {stamp}
            </Stamp>
          </div>
          <h3 className="mt-3 text-h3 font-extrabold">{title}</h3>
          <p className="mt-1 text-fg-muted">{hook}</p>
          <div className="mt-4 flex items-center gap-2">
            <MonoLabel>{conceptLabel}</MonoLabel>
            <ConceptPill>{concept}</ConceptPill>
          </div>

          <m.ul
            className="mt-5 divide-y divide-hairline border-t border-hairline"
            initial="hidden"
            animate={show}
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: SUSPECTS_AT } } }}
          >
            {suspects.map((s) => (
              <m.li
                key={s.id}
                className="flex items-start gap-3 py-3"
                variants={{
                  hidden: { opacity: 0, x: -10 },
                  show: { opacity: 1, x: 0, transition: spring },
                }}
              >
                <LetterBadge letter={s.id} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{s.role}</p>
                  <p className="text-[0.9375rem] leading-snug text-fg-muted">{s.did}</p>
                </div>
                {s.tag && (
                  <m.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={inView ? { opacity: 1, scale: 1 } : undefined}
                    transition={{ ...spring, delay: SUSPECTS_AT + suspects.length * 0.12 + 0.35 }}
                  >
                    <Tag tone="accent">{s.tag}</Tag>
                  </m.span>
                )}
              </m.li>
            ))}
          </m.ul>
        </m.article>
      </div>
      </MotionConfig>
    </LazyMotion>
  );
}
