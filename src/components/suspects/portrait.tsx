import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type PortraitLook = "A" | "B" | "C";
/** calm: the default. smug: thinks the lie is working. caught: the story broke. */
export type PortraitMood = "calm" | "smug" | "caught";
export type PortraitProp = "can" | "sheet" | "pot";

const COAT: Record<PortraitLook, string> = { A: "var(--figure-coat-a)", B: "var(--figure-coat-b)", C: "var(--figure-coat-c)" };
const COLLAR: Record<PortraitLook, string> = { A: "var(--figure-coat-c)", B: "var(--figure-coat-a)", C: "var(--figure-coat-b)" };

/** Pupils sit on two CSS variables, so <WatchfulEyes> can aim them without a render. */
const PUPIL: CSSProperties = {
  translate: "var(--look-x, 0px) var(--look-y, 0px)",
  transition: "translate 160ms var(--ease-out)",
};

/**
 * A flat suspect portrait: head, shoulders, one simple feature per letter
 * (A a cap, B glasses, C curls). The look comes from the letter only, never
 * from case data, so a portrait can never hint at who is guilty. Pass `mood`
 * only from facts the team has already earned (a story that broke, a debrief).
 * Always decorative: the name beside it carries the meaning.
 */
export function Portrait({ look, mood = "calm", prop, className }: { look: PortraitLook; mood?: PortraitMood; prop?: PortraitProp; className?: string }) {
  const caught = mood === "caught";
  return (
    <svg aria-hidden="true" data-portrait={look} viewBox="0 0 160 180" className={cn("block h-auto w-full", className)}>
      {/* Shoulders and collar */}
      <path d="M12 180c0-34 18-50 44-55l24 10 24-10c26 5 44 21 44 55Z" fill={COAT[look]} />
      <path d="M58 124l22 26 22-26-6-6H64Z" fill={COLLAR[look]} />
      {/* Neck and head */}
      <path d="M66 100h28v24c0 8-6 14-14 14s-14-6-14-14Z" fill="var(--figure-shade)" />
      {look === "C" && <path d="M44 66c-10-8-6-22 4-25-1-13 14-20 24-14 8-9 24-7 28 3 12-2 21 8 17 19 8 6 6 16-1 19l-6 14H50Z" fill="var(--figure-hair)" />}
      <ellipse cx="46" cy="78" rx="6" ry="9" fill="var(--figure-shade)" />
      <ellipse cx="114" cy="78" rx="6" ry="9" fill="var(--figure-shade)" />
      <path d="M48 60c0-20 13-31 32-31s32 11 32 31v22c0 20-14 33-32 33S48 102 48 82Z" fill="var(--figure-skin)" />

      {/* Hair or hat */}
      {look === "A" && (
        <>
          <path d="M46 66V54h68v12c-3-3-5-6-6-10H52c-1 4-3 7-6 10Z" fill="var(--figure-hair)" />
          <path d="M46 52c0-19 14-31 34-31s34 12 34 31Z" fill="var(--figure-coat-b)" />
          <path d="M44 50h78c6 0 10 3 10 7H46c-3 0-4-3-2-7Z" fill="var(--figure-hair)" />
        </>
      )}
      {look === "B" && <path d="M45 68c-5-29 11-46 36-46 24 0 39 16 34 45-3-4-5-9-6-15-17 1-33-3-42-11-4 10-11 14-18 15-1 5-2 9-4 12Z" fill="var(--figure-hair)" />}
      {look === "C" && <path d="M50 62c0-10 6-16 12-15 3-8 14-9 18-3 6-6 16-3 17 4 7 0 12 5 13 14 5-22-9-36-30-36S45 40 50 62Z" fill="var(--figure-hair)" />}

      {/* Eyes: whites, pupils that can follow the pointer, brows */}
      <g>
        <ellipse cx="66" cy="75" rx={caught ? 8 : 7} ry={caught ? 9 : mood === "smug" ? 4.5 : 6.5} fill="var(--figure-eye)" />
        <ellipse cx="94" cy="75" rx={caught ? 8 : 7} ry={caught ? 9 : mood === "smug" ? 4.5 : 6.5} fill="var(--figure-eye)" />
        <g style={PUPIL} data-pupils>
          <circle cx="66" cy="75" r={caught ? 2.6 : 3.4} fill="var(--figure-hair)" />
          <circle cx="94" cy="75" r={caught ? 2.6 : 3.4} fill="var(--figure-hair)" />
        </g>
      </g>
      <g fill="none" stroke="var(--figure-hair)" strokeWidth="3.4" strokeLinecap="round">
        {caught ? <path d="M57 60q8-7 16-3M87 57q8-4 16 3" /> : mood === "smug" ? <path d="M58 66h15M87 63q8-6 16-1" /> : <path d="M58 64q8-4 15-1M87 63q7-3 15 1" />}
      </g>
      {look === "B" && (
        <g fill="none" stroke="var(--figure-hair)" strokeWidth="2.6">
          <circle cx="66" cy="75" r="12" />
          <circle cx="94" cy="75" r="12" />
          <path d="M78 74q2-2 4 0M54 73l-7-2M106 73l7-2" />
        </g>
      )}

      {/* Nose and mouth */}
      <path d="M80 80v8q0 3-4 3" fill="none" stroke="var(--figure-shade)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {caught ? (
        <ellipse cx="80" cy="102" rx="6" ry="5" fill="var(--figure-hair)" />
      ) : (
        <path d={mood === "smug" ? "M71 101q11 5 20-3" : "M71 101h18"} fill="none" stroke="var(--figure-hair)" strokeWidth="3.2" strokeLinecap="round" />
      )}
      {caught && <path d="M119 48c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14Z" fill="var(--figure-eye)" />}

      {prop && <Prop kind={prop} />}
    </svg>
  );
}

/** What each suspect in Case 001 was holding. Ink and white, so it reads on any coat. */
function Prop({ kind }: { kind: PortraitProp }) {
  if (kind === "can") {
    return (
      <g>
        <path d="M118 148c0-22 30-22 30 0" fill="none" stroke="var(--figure-eye)" strokeWidth="5" />
        <path d="M112 146h36v34h-36ZM114 166 92 146l-6 4 26 28Z" fill="var(--figure-eye)" />
        <path d="m82 150 12-9 4 5-12 9Z" fill="var(--figure-eye)" />
      </g>
    );
  }
  if (kind === "sheet") {
    return (
      <g>
        <path d="M96 142c14-7 36-7 50 0v38H96Z" fill="var(--figure-hair)" />
        <path d="M108 146v34M121 144v36M134 146v34" stroke="var(--figure-fold)" strokeWidth="2.5" fill="none" />
      </g>
    );
  }
  return (
    <g>
      <path d="M100 150h46l-6 30h-34Z" fill="var(--figure-eye)" />
      <path d="M102 150c4-9 13-6 16-10 6-5 14 0 15 4 6-1 10 2 11 6Z" fill="var(--figure-hair)" />
    </g>
  );
}

const SIZES = { sm: "size-8 rounded-[9px]", md: "size-12 rounded-[12px]", lg: "size-16 rounded-[14px]", xl: "size-24 rounded-[18px]" } as const;

/**
 * Portrait tile with the suspect's letter in the corner. The letter stays
 * visible everywhere, because clues, votes and reports refer to it.
 */
export function SuspectAvatar({ id, size = "md", mood, letter = true, className }: { id: string; size?: keyof typeof SIZES; mood?: PortraitMood; letter?: boolean; className?: string }) {
  const look: PortraitLook = id === "B" || id === "C" ? id : "A";
  return (
    <span aria-hidden="true" className={cn("relative inline-block shrink-0", className)}>
      <span className={cn("block overflow-hidden bg-figure", SIZES[size])}>
        <Portrait look={look} mood={mood} className="-mt-[4%] scale-[1.12]" />
      </span>
      {letter && (
        <span
          className={cn(
            "absolute -right-1 -bottom-1 grid place-items-center rounded-[6px] bg-badge font-mono font-bold text-badge-fg ring-2 ring-surface",
            size === "sm" ? "size-4 text-[0.625rem]" : size === "xl" ? "size-8 text-base" : "size-5.5 text-xs",
          )}
        >
          {id}
        </span>
      )}
    </span>
  );
}
