"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "@/components/ui/case-primitives";

/** Shown while the dashboard adds up its sessions. */
export function InsightsLoading() {
  const t = useTranslations("teacher.insights");
  const block = "animate-pulse rounded-[var(--radius-card)] border border-hairline bg-surface motion-reduce:animate-none";
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <MonoLabel role="status">{t("loading")}</MonoLabel>
      <div className={`${block} h-32`} />
      <div className={`${block} h-96`} />
      <div className={`${block} h-72`} />
    </div>
  );
}

/** Prints the lesson plan. The rest of the page is hidden on paper. */
export function PrintPlanButton() {
  const t = useTranslations("teacher.insights");
  return (
    <Button variant="secondary" onClick={() => window.print()} className="self-start print:hidden">
      {t("printPlan")}
    </Button>
  );
}

/** The read failed or the connection dropped. Nothing is written here, so trying again is always safe. */
export function InsightsError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("teacher.insights");
  return (
    <div role="alert" className="flex max-w-xl flex-col items-start gap-4 py-10">
      <h1 className="text-h2 font-extrabold">{t("errorTitle")}</h1>
      <p className="text-fg-muted">{t("errorBody")}</p>
      <Button onClick={reset}>{t("retry")}</Button>
    </div>
  );
}
