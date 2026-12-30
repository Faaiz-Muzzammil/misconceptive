"use client";

import { cubicBezier, m, useScroll, useSpring, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { useRef } from "react";
import { CaseScene } from "./case-scenes";

export interface HowStep {
  word: string;
  title: string;
  body: string;
}

/** Scroll position (0 to 1 through the pinned track) where each step takes over. */
const TURNS = [0, 0.32, 0.66];
const glide = { ease: cubicBezier(0.45, 0, 0.2, 1) };
/** Takes the steps out of wheel scrolling without trailing behind the reader. */
const SMOOTH = { stiffness: 170, damping: 32, mass: 0.5, restDelta: 0.0005 };

/**
 * Ask, Catch, Solve, told as one pinned shot. On wide screens the whole stage
 * holds still while the page scrolls: each new case file slides up over the
 * last one, the words change behind a mask, and the turn plays out beat by
 * beat. Every movement follows the scroll position, so it runs backwards too.
 *
 * This component only writes progress into CSS variables; how-story.css turns
 * them into movement. Phones, short windows and reduced motion ignore them
 * and get a plain list, each step with its own scene.
 */
export function HowStory({ steps, label, previewLabel }: { steps: HowStep[]; label: string; previewLabel: string }) {
  const track = useRef<HTMLDivElement>(null);
  // The stage pins under the 64px site header.
  const pinned = useScroll({ target: track, offset: ["start 64px", "end end"] });
  const arriving = useScroll({ target: track, offset: ["start end", "start 64px"] });
  const progress = useSpring(pinned.scrollYProgress, SMOOTH);
  const approach = useSpring(arriving.scrollYProgress, SMOOTH);

  return (
    <div ref={track} className="how-track mt-12 lg:mt-4">
      <div className="how-stage">
        <ol aria-label={label} className="how-steps flex flex-col gap-14 lg:gap-24">
          {steps.map((s, i) => (
            <Step key={s.word} step={s} index={i} progress={progress} approach={approach} previewLabel={previewLabel} />
          ))}
        </ol>
      </div>
    </div>
  );
}

function Step({
  step,
  index,
  progress,
  approach,
  previewLabel,
}: {
  step: HowStep;
  index: number;
  progress: MotionValue<number>;
  approach: MotionValue<number>;
  previewLabel: string;
}) {
  const first = index === 0;
  const start = TURNS[index] ?? 1;
  const next = TURNS[index + 1];
  const later = TURNS.slice(index + 1);

  const textIn = useTransform(progress, [start - 0.03, start + 0.05], [first ? 1 : 0, 1], glide);
  const textOut = useTransform(progress, next ? [next - 0.09, next - 0.02] : [0, 1], [0, next ? 1 : 0], glide);
  const fileIn = useTransform(progress, [start - 0.12, start + 0.05], [first ? 1 : 0, 1], glide);
  // How many newer files lie on top of this one: 0, then 1, then 2.
  const depth = useTransform(progress, (p) => later.reduce((sum, t) => sum + glide.ease(Math.min(1, Math.max(0, (p - t + 0.12) / 0.17))), 0));
  // The first turn plays while the stage arrives, the others once their file has landed.
  const play = useTransform(first ? approach : progress, first ? [0.35, 1] : [start, start + 0.17], [0, 1]);

  const vars = { "--text-in": textIn, "--text-out": textOut, "--file-in": fileIn, "--depth": depth, "--play": play } as MotionStyle;

  return (
    <m.li style={vars} className="how-step lg:grid lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-20">
      <div>
        <p className="how-mask font-display text-display font-extrabold lg:text-accent">
          <span className="how-word block">{step.word}</span>
        </p>
        <div className="how-copy">
          <h3 className="mt-4 text-h3">{step.title}</h3>
          <p className="mt-2 max-w-md text-lead text-fg-muted">{step.body}</p>
        </div>
      </div>
      <figure aria-label={previewLabel} className="how-file mt-7 lg:mt-0">
        <CaseScene step={index} className="lg:h-[31rem]" />
      </figure>
    </m.li>
  );
}
