import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { Stamp } from "@/components/ui/case-primitives";
import { ArrowIcon, LockIcon, OpenLockIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Items arrive one after another, like a real turn of play. The delay runs the
 * plain list; `--at` (0 to 4) is the same order for the scroll driven stage.
 */
const after = (i: number) => ({ animationDelay: `${120 + i * 220}ms`, "--at": i }) as CSSProperties;

/**
 * Three stills of the student case room, one per step: question a suspect,
 * open a locked clue, make the accusation. Copy comes from site.how.window.
 */
export function CaseScene({ step, className }: { step: number; className?: string }) {
  return (
    <div className={cn("flex flex-col justify-center overflow-hidden rounded-[24px] bg-panel p-5 sm:p-8", className)}>
      {step === 0 ? <AskScene /> : step === 1 ? <CatchScene /> : <SolveScene />}
    </div>
  );
}

function AskScene() {
  const t = useTranslations("site.how.window");
  return (
    <div className="flex flex-col gap-3">
      <div className="enter mb-2 flex items-center gap-3">
        <SuspectAvatar id="B" size="lg" />
        <p className="font-semibold">{t("chatWith")}</p>
      </div>
      <Said mine style={after(1)}>{t("q1")}</Said>
      <Said style={after(2)}>{t("a1")}</Said>
      <Said mine style={after(3)}>{t("q2")}</Said>
      <Said style={after(4)}>{t("a2")}</Said>
      <div aria-hidden="true" className="mt-3 flex items-center gap-2 rounded-full border border-hairline-strong bg-surface py-1.5 pr-1.5 pl-5">
        <span className="flex-1 text-fg-muted">{t("inputHint")}</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-fg">
          <ArrowIcon className="size-4" />
        </span>
      </div>
    </div>
  );
}

function CatchScene() {
  const t = useTranslations("site.how.window");
  return (
    <div className="flex flex-col gap-4">
      <div className="enter rounded-[16px] border border-hairline bg-surface p-5">
        <p className="flex items-center gap-2 text-[0.9375rem] font-semibold text-accent">
          <LockIcon className="size-4" /> {t("clueLocked")}
        </p>
        <p className="mt-2 text-h3 leading-snug font-bold">{t("gate")}</p>
      </div>
      <div className="enter flex flex-col items-end gap-1.5" style={after(2)}>
        <p className="text-[0.9375rem] text-panel-muted">{t("answerLabel")}</p>
        <p className="max-w-[90%] rounded-[18px] rounded-br-[6px] bg-brand px-4 py-2.5 leading-snug text-brand-fg">{t("answer")}</p>
      </div>
      <div className="enter rounded-[16px] bg-badge p-5 text-badge-fg" style={after(4)}>
        <p className="flex items-center gap-2 text-[0.9375rem] font-semibold">
          <OpenLockIcon className="size-4" /> {t("clueOpened")}
        </p>
        <p className="mt-2 text-h3 leading-snug font-bold">{t("clue")}</p>
      </div>
    </div>
  );
}

function SolveScene() {
  const t = useTranslations("site.how.window");
  const ts = useTranslations("stamps");
  return (
    <div className="flex flex-col gap-5">
      <div className="enter flex items-center gap-5">
        <SuspectAvatar id="B" size="xl" mood="caught" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.9375rem] text-panel-muted">{t("accused")}</p>
          <Stamp tone="accent" className="how-stamp mt-3 text-base shadow-[inset_0_0_0_2px_var(--panel),inset_0_0_0_3.5px_currentColor] sm:text-lg">
            {ts("caught")}
          </Stamp>
        </div>
      </div>
      <p className="enter rounded-[16px] border border-hairline bg-surface p-5 text-lead leading-snug" style={after(1)}>
        “{t("reason")}”
      </p>
      <div className="enter" style={after(3)}>
        <p className="flex items-baseline justify-between gap-3 font-semibold">
          {t("scoreTitle")} <span className="tabular-nums">{t("total", { n: 6 })}</span>
        </p>
        <ScorePips value={6} className="mt-3" />
      </div>
    </div>
  );
}

/** Six segments, the reasoning score. The number beside it carries the meaning. */
export function ScorePips({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid grid-cols-6 gap-1.5", className)}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn("h-3 rounded-full", i < value ? "bg-accent" : "bg-hairline-strong")} />
      ))}
    </span>
  );
}

function Said({ mine = false, style, children }: { mine?: boolean; style: CSSProperties; children: ReactNode }) {
  const t = useTranslations("site.how.window");
  const suspect = useTranslations("common")("suspect");
  return (
    <p
      style={style}
      className={cn(
        "enter max-w-[85%] rounded-[18px] px-4 py-2.5 leading-snug",
        mine ? "self-end rounded-br-[6px] bg-brand text-brand-fg" : "self-start rounded-bl-[6px] border border-hairline bg-surface",
      )}
    >
      <span className="sr-only">{mine ? t("you") : `${suspect} B`}: </span>
      {children}
    </p>
  );
}
