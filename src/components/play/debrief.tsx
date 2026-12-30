"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { useStampLanding } from "@/components/case/use-stamp";
import { Sequence } from "@/components/motion/sequence";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { Card, ConceptPill, Stamp } from "@/components/ui/case-primitives";
import type { TeamView } from "@/lib/game/view-types";
import { playApi } from "@/lib/play/client-api";
import { cn } from "@/lib/utils";
import { ScoreRows } from "./result";
import { Screen, ScreenTitle } from "./shared";

/** After the case: the culprit, the lie, the science, and how to crack it. */
export function Debrief({ view }: { view: TeamView }) {
  const t = useTranslations("play.debrief");
  const ts = useTranslations("stamps");
  const router = useRouter();
  const stampRef = useRef<HTMLSpanElement>(null);
  useStampLanding(stampRef, true, 300);
  const r = view.reveal;
  if (!r) return null;

  const culprit = view.case.suspects.find((s) => s.id === r.culprit_id)!;
  const best = [...view.accusations].sort(
    (x, y) => y.scores.clue + y.scores.concept + y.scores.conclusion - (x.scores.clue + x.scores.concept + x.scores.conclusion),
  )[0];
  const caught = view.accusations.some((a) => a.misconception_caught);

  return (
    <Screen className="flex-1 pb-8">
      <div>
        <ScreenTitle className="text-h1">{t("title")}</ScreenTitle>
      </div>

      <Card file className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <SuspectAvatar id={culprit.id} size="xl" mood="caught" />
          <Stamp ref={stampRef} tone="accent" className="shrink-0 text-sm" style={{ opacity: 0 }}>
            {caught ? ts("caught") : view.outcome === "solved" ? ts("solved") : ts("notQuite")}
          </Stamp>
        </div>
        <div>
          <p className="text-sm text-fg-muted">{t("culprit")}</p>
          <p className="font-display text-h3 leading-tight font-extrabold">
            {culprit.name} · {culprit.role}
          </p>
        </div>
        <div>
          <p className="text-sm text-fg-muted">{t("lie")}</p>
          <p className="mt-1 text-lead font-semibold">“{r.lie}”</p>
        </div>
      </Card>

      <section aria-labelledby="idea-title" className="flex flex-col gap-3">
        <h2 id="idea-title" className="sr-only">
          {t("wrongIdea")} · {t("rightIdea")}
        </h2>
        <div className="rounded-[12px] border border-hairline bg-surface p-4">
          <p className="text-sm font-semibold text-fg-muted">
            <span aria-hidden="true">✕ </span>
            {t("wrongIdea")}
          </p>
          <p className="mt-1 text-fg-muted line-through decoration-2">{r.misconception.wrong_idea}</p>
        </div>
        <div className="rounded-[12px] border border-accent bg-accent-soft p-4">
          <p className="text-sm font-semibold text-accent">
            <span aria-hidden="true">✓ </span>
            {t("rightIdea")}
          </p>
          <p className="mt-1 font-semibold">{r.misconception.correct_idea}</p>
          <ConceptPill className="mt-3">{r.concept.name}</ConceptPill>
        </div>
      </section>

      <section aria-labelledby="chain-title">
        <h2 id="chain-title" className="text-h3 font-extrabold">
          {t("chainTitle")}
        </h2>
        <Sequence className="mt-3 flex flex-col gap-2" gap={0.15}>
          {(["clue", "concept", "conclusion"] as const).map((k, i) => (
            <div key={k} className="flex gap-3 rounded-[12px] bg-panel px-4 py-3">
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-badge text-sm font-bold text-badge-fg tabular-nums">{i + 1}</span>
              <div>
                <p className="text-sm font-semibold text-panel-muted">{t(`chain.${k}`)}</p>
                <p className="leading-snug">{r.reasoning_chain[k]}</p>
              </div>
            </div>
          ))}
        </Sequence>
      </section>

      <section aria-labelledby="real-title" className="rounded-[12px] border border-hairline bg-surface p-4">
        <h2 id="real-title" className="font-extrabold">
          {t("realWorld")}
        </h2>
        <p className="mt-1">{r.debrief.real_world_link}</p>
        <p className="mt-2 text-fg-muted">{r.debrief.explanation}</p>
      </section>

      {best && (
        <section aria-labelledby="yours-title" className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-hairline bg-surface p-4">
          <h2 id="yours-title" className="font-extrabold">
            {t("yourResult")}
          </h2>
          <p className={cn("font-semibold", caught && "text-accent")}>{caught ? t("caught") : t("missed")}</p>
          <ScoreRows a={best} />
        </section>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={async () => {
            await playApi.leave().catch(() => undefined);
            router.replace("/play");
          }}
          className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}
        >
          {t("leave")}
        </button>
        <Link href="/" className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
          {t("home")}
        </Link>
      </div>
    </Screen>
  );
}
