"use client";

import { m } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { useStampLanding } from "@/components/case/use-stamp";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { Card, Stamp } from "@/components/ui/case-primitives";
import type { GradedAccusation, TeamView } from "@/lib/game/view-types";
import { cn } from "@/lib/utils";
import { ActionBar, Screen, ScreenTitle } from "./shared";

/**
 * Three bars, one per rubric row, each 0 to 2. Numbers shown, not only bars.
 * Earned segments fill left to right, 100ms apart, when the score appears
 * (an infrequent moment; reduced motion shows them filled).
 */
export function ScoreRows({ a }: { a: GradedAccusation }) {
  const t = useTranslations("play.result");
  const total = a.scores.clue + a.scores.concept + a.scores.conclusion;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h2 className="font-extrabold">{t("scoreTitle")}</h2>
        <span className="font-semibold tabular-nums">{t("total", { n: total })}</span>
      </div>
      <dl className="mt-3 flex flex-col gap-2.5">
        {(["clue", "concept", "conclusion"] as const).map((k) => (
          <div key={k} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3">
            <dt className="text-[0.9375rem]">{t(`rows.${k}`)}</dt>
            <dd aria-hidden="true" className="flex gap-1">
              {[0, 1].map((i) => (
                <span key={i} className="h-2.5 flex-1 overflow-hidden rounded-full bg-hairline-strong">
                  {i < a.scores[k] && (
                    <m.span
                      className="block h-full origin-left rounded-full bg-accent"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: 0.35 + (["clue", "concept", "conclusion"].indexOf(k) * 2 + i) * 0.1 }}
                    />
                  )}
                </span>
              ))}
            </dd>
            <dd className="text-sm font-semibold tabular-nums">{a.scores[k]}/2</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Straight after an accusation: the stamp, the scores, feedback, and what next. */
export function Result({ view, onContinue }: { view: TeamView; onContinue: () => void }) {
  const t = useTranslations("play");
  const ts = useTranslations("stamps");
  const a = view.accusations[view.accusations.length - 1];
  const stampRef = useRef<HTMLSpanElement>(null);
  useStampLanding(stampRef, true, 200);
  if (!a) return null;

  const accused = view.case.suspects.find((s) => s.id === a.suspect_id);
  const title = a.correct
    ? a.misconception_caught
      ? t("result.caughtTitle")
      : t("result.solvedTitle")
    : view.outcome === "closed"
      ? t("result.closedTitle")
      : t("result.wrongTitle", { name: accused?.name ?? a.suspect_id });
  const stamp = a.correct ? (a.misconception_caught ? ts("caught") : ts("solved")) : ts("notQuite");
  const total = a.scores.clue + a.scores.concept + a.scores.conclusion;
  const next =
    view.stage === "investigating" ? t("result.backToCase") : view.stage === "post_check" ? t("result.continueCheck") : t("result.continue");

  return (
    <Screen className="flex-1">
      <Card file className="flex flex-col gap-5 p-5">
        <div className="flex items-center gap-5">
          <SuspectAvatar id={a.suspect_id} size="xl" mood={a.correct ? "caught" : "calm"} />
          <Stamp ref={stampRef} tone={a.correct ? "accent" : "ink"} className="shrink-0 text-lg sm:text-xl" style={{ opacity: 0 }}>
            {stamp}
          </Stamp>
        </div>
        <ScreenTitle className={cn("text-h1 max-[359px]:text-[2rem]", a.correct && "text-accent")}>{title}</ScreenTitle>
        <ul className="flex flex-col gap-1.5">
          {a.student_feedback.map((line) => (
            <li key={line} className="text-lead">
              {line}
            </li>
          ))}
        </ul>
        <ScoreRows a={a} />
      </Card>

      {view.stage === "investigating" && <p className="rounded-[12px] bg-panel px-4 py-3 font-semibold">{t("result.retryNote", { n: view.accusationsLeft })}</p>}

      <p aria-live="polite" className="sr-only">
        {t("result.announce", { title, n: total })}
      </p>

      <ActionBar>
        <button type="button" onClick={onContinue} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
          {next} <span aria-hidden="true" data-arrow>→</span>
        </button>
      </ActionBar>
    </Screen>
  );
}
