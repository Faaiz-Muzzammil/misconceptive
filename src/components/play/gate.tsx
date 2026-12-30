"use client";

import { m } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useStampLanding } from "@/components/case/use-stamp";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { Stamp } from "@/components/ui/case-primitives";
import { LockIcon, OpenLockIcon } from "@/components/ui/icons";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ErrorNote, Screen, ScreenTitle, Spinner } from "./shared";
import { clueNumber, type ScreenProps } from "./types";

/**
 * A concept gate: the Analyst answers the science question in their own
 * words. Correct opens the clue; partial gets a nudge; both are announced.
 * An opened clue leads straight on: show it to a suspect, with the science.
 */
export function Gate({ state, send }: ScreenProps) {
  const t = useTranslations("play");
  const { view: v, clueId, gateResult, error } = state.context;
  const clue = v.case.clues.find((c) => c.id === clueId)!;
  const checking = state.matches({ investigating: { gate: "checking" } });
  const failed = state.matches({ investigating: { gate: "failed" } });
  const opened = state.matches({ investigating: { gate: "opened" } });
  const answered = state.matches({ investigating: { gate: "answered" } });
  const tries = v.gateAttempts[clue.id] ?? 0;
  const [answer, setAnswer] = useState("");
  const stampRef = useRef<HTMLSpanElement>(null);
  useStampLanding(stampRef, opened, 250);

  const back = (
    <button type="button" onClick={() => send({ type: "BACK" })} className={buttonVariants({ variant: "ghost", size: opened ? "md" : "sm" })}>
      <span aria-hidden="true">←</span> {t("gate.back")}
    </button>
  );

  if (opened && clue.state === "open") {
    return (
      <Screen className="flex-1">
        <m.div
          className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-accent bg-surface p-5 shadow-file"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <OpenLockIcon className="size-4 text-accent" />
              <p className="text-sm font-semibold whitespace-nowrap text-accent">{t("hub.clueOpen", { n: clueNumber(clue.id) })}</p>
            </div>
            <Stamp ref={stampRef} tone="accent" className="shrink-0 text-sm" style={{ opacity: 0 }}>
              {t("gate.newClue")}
            </Stamp>
          </div>
          <ScreenTitle className="text-h2">{t("gate.correct")}</ScreenTitle>
          <p className="text-lead font-semibold">{clue.text}</p>
        </m.div>
        <p aria-live="polite" className="sr-only">
          {t("gate.announceOpen", { text: clue.text })}
        </p>

        <section aria-labelledby="show-title" className="flex flex-col gap-3 rounded-[20px] bg-accent-soft p-5">
          <h2 id="show-title" className="font-extrabold">
            {t("gate.showTitle")}
          </h2>
          <p className="text-[0.9375rem] leading-snug text-fg-muted">{t("gate.showBody")}</p>
          <ul className="grid grid-cols-3 gap-2">
            {v.case.suspects.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => send({ type: "OPEN_CHAT", suspectId: s.id })}
                  className="flex h-full w-full cursor-pointer flex-col items-center gap-3 rounded-[14px] border border-hairline bg-surface px-2 py-3 text-center text-[0.9375rem] leading-tight font-semibold transition-colors duration-150 hover:border-accent"
                >
                  <SuspectAvatar id={s.id} size="lg" />
                  <span>{t("gate.showTo", { name: s.name })}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-auto pb-4">{back}</div>
      </Screen>
    );
  }

  const question = clue.state === "locked" ? clue.gate_question : "";

  return (
    <Screen className="flex-1">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {back}
        <p className="text-sm text-fg-muted">{t("roleTips.gate")}</p>
      </div>

      <div>
        <ScreenTitle>{t("gate.title")}</ScreenTitle>
        <p className="mt-2 text-fg-muted">{t("gate.lede")}</p>
      </div>

      <div className="rounded-[20px] bg-badge p-5 text-badge-fg">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <LockIcon className="size-4" />
          {t("hub.clueLocked", { n: clueNumber(clue.id) })}
        </p>
        <p className="sr-only">{t("gate.questionLabel")}</p>
        <p className="mt-2 text-h3 leading-snug font-bold">{question}</p>
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (answer.trim() && !checking) send({ type: "GATE_SUBMIT", answer });
        }}
      >
        <label htmlFor="gate-answer" className="font-semibold">
          {t("gate.answerLabel")}
        </label>
        <Textarea
          id="gate-answer"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={t("gate.placeholder")}
          maxLength={300}
          rows={3}
          disabled={checking}
        />

        <div aria-live="polite">
          {answered && gateResult && (
            <div className={cn("rounded-[12px] border px-4 py-3", gateResult.verdict === "partial" ? "border-accent bg-accent-soft" : "border-hairline bg-surface")}>
              <p className="font-extrabold">{gateResult.verdict === "partial" ? t("gate.partial") : t("gate.incorrect")}</p>
              {gateResult.nudge && <p className="mt-1">{gateResult.nudge}</p>}
            </div>
          )}
        </div>
        {tries > 0 && <p className="text-sm text-fg-muted">{t("gate.tries", { n: tries })}</p>}

        <ErrorNote
          code={error}
          action={
            failed ? (
              <button type="button" onClick={() => send({ type: "RETRY" })} className={buttonVariants({ size: "sm" })}>
                {t("gate.tryAgain")}
              </button>
            ) : undefined
          }
        />

        <button type="submit" disabled={!answer.trim() || checking || failed} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
          {checking ? (
            <>
              <Spinner /> {t("gate.checking")}
            </>
          ) : answered ? (
            t("gate.tryAgain")
          ) : (
            t("gate.submit")
          )}
        </button>
      </form>
    </Screen>
  );
}
