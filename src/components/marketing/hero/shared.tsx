import Link from "next/link";
import { useTranslations } from "next-intl";
import type { AnimatedCaseCardProps } from "@/components/case/animated-case-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Case 001 card content, from the message catalogue. */
export function useHeroCard(): Omit<AnimatedCaseCardProps, "tilt" | "className"> {
  const t = useTranslations("hero.card");
  return {
    number: t("number"),
    subject: t("subject"),
    title: t("title"),
    hook: t("hook"),
    concept: t("concept"),
    conceptLabel: t("conceptLabel"),
    stamp: t("stamp"),
    suspects: (["A", "B", "C"] as const).map((id) => ({
      id,
      role: t(`suspects.${id}.role`),
      did: t(`suspects.${id}.did`),
      tag: id === "B" ? t("culprit") : undefined,
    })),
  };
}

/** The two ways in: play a case (students) and the teacher desk. */
export function HeroCtas({ className, center = false }: { className?: string; center?: boolean }) {
  const t = useTranslations("hero");
  return (
    <div className={cn("flex flex-wrap gap-3", center && "justify-center", className)}>
      <Link href="/play" className={buttonVariants({ variant: "brand", size: "lg", shape: "pill" })}>
        {t("play")} <span aria-hidden="true" data-arrow>→</span>
      </Link>
      <Link href="/teacher" className={buttonVariants({ variant: "secondary", size: "lg", shape: "pill" })}>
        {t("teacher")}
      </Link>
    </div>
  );
}
