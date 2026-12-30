"use client";

import { useMessages, useTranslations } from "next-intl";
import { useRef } from "react";
import { useStampLanding } from "@/components/case/use-stamp";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { Card, Meta, Stamp } from "@/components/ui/case-primitives";
import type { TeamView } from "@/lib/game/view-types";
import { cn } from "@/lib/utils";
import { ActionBar, Screen, ScreenTitle } from "./shared";

/** The case file opens: hook, suspects, roles, the rules, then go (once the teacher starts the case). */
export function Briefing({ view, onStart, waiting }: { view: TeamView; onStart: () => void; waiting: boolean }) {
  const t = useTranslations("play");
  const ts = useTranslations("stamps");
  const how = (useMessages() as { play: { briefing: { how: string[] } } }).play.briefing.how;
  const stampRef = useRef<HTMLSpanElement>(null);
  useStampLanding(stampRef, true, 350);

  return (
    <Screen className="flex-1">
      <Card file className="p-5">
        <div className="flex items-start justify-between gap-3">
          <Meta parts={[t("briefing.eyebrow", { n: String(view.session.caseNumber).padStart(3, "0") }), view.case.concept.name]} />
          <Stamp ref={stampRef} tone="accent" className="-mt-1 shrink-0 text-sm" style={{ opacity: 0 }}>
            {ts("open")}
          </Stamp>
        </div>
        <ScreenTitle className="mt-3 text-h1">{view.case.title}</ScreenTitle>
        <p className="mt-3 text-lead">{view.case.hook}</p>
        <p className="mt-2 text-fg-muted">{view.case.setting}</p>
        <ul className="mt-6 flex flex-col gap-4">
          {view.case.suspects.map((s, i) => (
            <li key={s.id} className="enter flex items-center gap-4" style={{ animationDelay: `${300 + i * 100}ms` }}>
              <SuspectAvatar id={s.id} size="lg" />
              <div className="min-w-0">
                <p className="font-semibold leading-snug">
                  {s.name} · {s.role}
                </p>
                <p className="text-[0.9375rem] leading-snug text-fg-muted">{s.what_they_did}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <section aria-labelledby="roles-title">
        <h2 id="roles-title" className="text-h3 font-extrabold">
          {t("briefing.rolesTitle")}
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {view.team.members.map((m) => (
            <li key={m.nickname} className="rounded-[14px] border border-hairline bg-surface px-4 py-3 leading-snug">
              <span className="font-semibold">{m.nickname}</span>
              <span className="font-semibold text-accent"> · {t(`roles.${m.role}`)}</span>
              <span className="mt-0.5 block text-[0.9375rem] text-fg-muted">{t(`roleJobs.${m.role}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="text-h3 font-extrabold">
          {t("briefing.howTitle")}
        </h2>
        <ol className="mt-3 flex flex-col gap-3">
          {how.map((line, i) => (
            <li key={line} className="flex gap-3">
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent tabular-nums">{i + 1}</span>
              <span className="pt-0.5 leading-snug">{line}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 font-semibold">
          {t("briefing.limits", { q: view.session.maxQuestions, a: view.session.maxAccusations, m: view.session.timerMinutes })}
        </p>
      </section>

      <p className="rounded-[12px] border border-hairline bg-panel px-4 py-3 text-[0.9375rem]">
        {t("briefing.rejoinNote", { code: view.team.resumeCode })}
      </p>

      <ActionBar className="flex flex-col gap-2">
        {waiting && (
          <p role="status" className="text-center text-[0.9375rem] text-fg-muted">
            {t("briefing.waiting")}
          </p>
        )}
        <button type="button" onClick={onStart} disabled={waiting} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
          {t("briefing.start")} <span aria-hidden="true" data-arrow>→</span>
        </button>
      </ActionBar>
    </Screen>
  );
}
