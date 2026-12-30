"use client";

import { useMachine } from "@xstate/react";
import { m } from "motion/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useStampLanding } from "@/components/case/use-stamp";
import { buttonVariants } from "@/components/ui/button";
import { Portrait } from "@/components/suspects/portrait";
import { WatchfulEyes } from "@/components/suspects/watchful-eyes";
import { Stamp } from "@/components/ui/case-primitives";
import { LockIcon } from "@/components/ui/icons";
import { miniInterrogationMachine } from "@/lib/machines/mini-interrogation";
import { cn } from "@/lib/utils";

export interface MiniInterrogationCopy {
  suspectMeta: string;
  lie: string;
  findClue: string;
  clueMeta: string;
  clue: string;
  replyPrompt: string;
  replies: { id: string; text: string; correct: boolean; comeback: string }[];
  hint: string;
  crack: string;
  caughtLabel: string;
  caughtIdea: string;
  caughtTruth: string;
  stamp: string;
  again: string;
  playFull: string;
  announceClue: string;
  announceWrong: string;
  announceCaught: string;
  teamLabel: string;
  triedLabel: string;
  wrongIdea: string;
  rightIdea: string;
}

const pop = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { type: "spring", duration: 0.4, bounce: 0 },
} as const;

/**
 * The homepage taste of the game: read the neighbour's lie → find a clue →
 * pick a reply → "Misconception caught". The neighbour stands on the stage
 * and his face follows the story. All UI comes from the XState machine's state. A polite live region announces each change.
 */
export function MiniInterrogation({ copy }: { copy: MiniInterrogationCopy }) {
  const correctId = copy.replies.find((r) => r.correct)?.id ?? "";
  const [state, send] = useMachine(miniInterrogationMachine, { input: { correctId } });
  const stampRef = useRef<HTMLSpanElement>(null);
  const findRef = useRef<HTMLButtonElement>(null);
  const replyHeadRef = useRef<HTMLParagraphElement>(null);
  const caughtRef = useRef<HTMLHeadingElement>(null);

  const caught = state.matches("caught");
  const clueFound = !state.matches("lie");
  const wrongPick = state.matches("wrong") ? copy.replies.find((r) => r.id === state.context.picked) : undefined;

  useStampLanding(stampRef, caught, 250);

  // Move focus to whatever replaced the control the user just pressed.
  // Compared with the previous state, so Strict Mode's double effect run
  // never steals focus (and scrolls the page) on load.
  const stateKey = String(state.value);
  const prevKey = useRef(stateKey);
  useEffect(() => {
    if (prevKey.current === stateKey) return;
    prevKey.current = stateKey;
    if (stateKey === "lie") findRef.current?.focus();
    else if (stateKey === "reply") replyHeadRef.current?.focus();
    else if (stateKey === "caught") caughtRef.current?.focus();
  }, [stateKey]);

  const announcement = caught ? copy.announceCaught : wrongPick ? copy.announceWrong : clueFound ? copy.announceClue : "";

  const said = caught ? copy.crack : wrongPick ? wrongPick.comeback : copy.lie;

  return (
    <div className="mt-10 grid gap-x-14 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-end">
      <WatchfulEyes className="relative isolate mx-auto w-44 lg:w-full lg:max-w-md">
        {/* The interrogation lamp: one flat disc of light behind him. */}
        <span aria-hidden="true" className="absolute top-[2%] left-1/2 -z-10 aspect-square w-[92%] -translate-x-1/2 rounded-full bg-figure" />
        <Portrait look="B" prop="sheet" mood={caught ? "caught" : "smug"} />
      </WatchfulEyes>

      <div className="relative z-10 min-w-0 pb-14 lg:self-center lg:pb-24">
        {/* What the neighbour says right now */}
        <div className="relative rounded-[20px] bg-white p-5 text-[var(--ink)] sm:p-6">
          <span aria-hidden="true" className="absolute -top-3 left-1/2 size-6 -translate-x-1/2 rotate-45 rounded-[4px] bg-white lg:top-10 lg:-left-2.5 lg:translate-x-0" />
          <p className="relative text-sm font-semibold">{copy.suspectMeta}</p>
          <m.p key={said} {...pop} className="relative mt-1 font-display text-h3 font-extrabold">
            “{said}”
          </m.p>
        </div>

        {!clueFound && (
          <button ref={findRef} type="button" onClick={() => send({ type: "FIND_CLUE" })} className={cn(buttonVariants({ variant: "stage", size: "lg", shape: "pill" }), "mt-6")}>
            <LockIcon className="size-4" />
            {copy.findClue}
          </button>
        )}

        {clueFound && !caught && (
          <m.div {...pop} className="mt-4 rounded-[16px] border border-stage-fg px-5 py-4">
            <p className="text-sm text-stage-muted">{copy.clueMeta}</p>
            <p className="mt-0.5 text-lead font-bold">{copy.clue}</p>
          </m.div>
        )}

        {clueFound && !caught && (
          <m.div {...pop} className="mt-7">
            <p ref={replyHeadRef} tabIndex={-1} id="mini-reply-prompt" className="font-semibold outline-none">
              {copy.replyPrompt}
            </p>
            <ul aria-labelledby="mini-reply-prompt" className="mt-3 flex flex-col gap-2.5">
              {copy.replies.map((r) => {
                const tried = state.context.tried.includes(r.id);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => send({ type: "PICK", id: r.id })}
                      className={cn(
                        "flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-[14px] px-5 py-3 text-left font-semibold transition-[background-color,color,scale] duration-150 ease-[var(--ease-out)] active:scale-[0.98]",
                        tried ? "border border-stage-muted/50 text-stage-muted" : "border border-transparent bg-white/12 hover:bg-white hover:text-[var(--ink)]",
                      )}
                    >
                      <span className="flex-1">{r.text}</span>
                      {tried && <span className="text-sm font-normal">{copy.triedLabel}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            {wrongPick && <p className="mt-4 font-semibold text-stage-muted">{copy.hint}</p>}
          </m.div>
        )}

        {caught && (
          <m.div {...pop} className="mt-4">
            <div className="light rounded-[20px] bg-surface p-5 text-fg sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <h3 ref={caughtRef} tabIndex={-1} className="text-h2 text-accent outline-none">
                  {copy.caughtLabel}
                </h3>
                <Stamp ref={stampRef} tone="accent" className="mt-1 shrink-0 text-sm sm:text-base" style={{ opacity: 0 }}>
                  {copy.stamp}
                </Stamp>
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-5">
                <div>
                  <dt className="text-sm font-semibold text-fg-muted">{copy.wrongIdea}</dt>
                  <dd className="mt-0.5 text-fg-muted line-through decoration-2">{copy.caughtIdea}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-accent">{copy.rightIdea}</dt>
                  <dd className="mt-0.5 font-semibold">{copy.caughtTruth}</dd>
                </div>
              </dl>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/play" className={buttonVariants({ variant: "stage", size: "lg", shape: "pill" })}>
                {copy.playFull}
              </Link>
              <button type="button" onClick={() => send({ type: "RESET" })} className={buttonVariants({ variant: "stageOutline", size: "lg", shape: "pill" })}>
                {copy.again}
              </button>
            </div>
          </m.div>
        )}

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
    </div>
  );
}
