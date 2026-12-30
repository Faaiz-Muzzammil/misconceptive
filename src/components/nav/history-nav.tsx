"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { ArrowIcon } from "@/components/ui/icons";
import { usePageHistory, useSteps } from "@/lib/nav/history";
import { parentOf } from "@/lib/nav/parent";
import { cn } from "@/lib/utils";

/**
 * Back and Forward, on every app screen (not the landing page). A step inside the page comes first (see
 * `useStepNav`), then the page history. With no history, Back opens the page
 * one level up. `labels` shows the words beside the arrows.
 */
export function HistoryNav({ labels = false, className }: { labels?: boolean; className?: string }) {
  const t = useTranslations("common.history");
  const router = useRouter();
  const parent = parentOf(usePathname());
  const history = usePageHistory();
  const steps = useSteps();

  const pageBack = history.back ? () => router.back() : parent ? () => router.push(parent) : null;
  const pageForward = history.forward ? () => router.forward() : null;
  const back = steps.back === undefined ? pageBack : steps.back;
  const forward = steps.forward === undefined ? pageForward : steps.forward;

  const style = cn(buttonVariants({ variant: "ghost", size: "sm", shape: "pill" }), !labels && "w-11 px-0");
  return (
    <div role="group" aria-label={t("label")} className={cn("flex shrink-0 items-center print:hidden", className)}>
      <button type="button" onClick={() => back?.()} disabled={!back} className={style}>
        <ArrowIcon className="size-4 rotate-180" />
        {labels ? t("back") : <span className="sr-only">{t("goBack")}</span>}
      </button>
      <button type="button" onClick={() => forward?.()} disabled={!forward} className={style}>
        {labels ? t("forward") : <span className="sr-only">{t("goForward")}</span>}
        <ArrowIcon className="size-4" />
      </button>
    </div>
  );
}
