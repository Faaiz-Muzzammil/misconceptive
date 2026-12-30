import { useTranslations } from "next-intl";
import { LetterBadge, MonoLabel } from "@/components/ui/case-primitives";
import { Sequence } from "@/components/motion/sequence";
import { LockIcon } from "@/components/ui/icons";

export { LockIcon };

/**
 * A static preview of the student case room for Case 001, shown in a window
 * frame: questioning the neighbour on the left, the clue board with one open
 * clue and one concept gated clue on the right. Not interactive; the copy
 * comes from site.how.window.
 */
export function CaseWindow() {
  const t = useTranslations("site.how.window");
  const tc = useTranslations("common");
  const suspectB = `${tc("suspect")} B`;

  return (
    <figure aria-label={t("label")} className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-surface shadow-file">
      {/* Title bar */}
      <div className="flex items-center gap-3 border-b border-hairline bg-panel px-4 py-3">
        <span aria-hidden="true" className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2.5 rounded-full border border-current opacity-60" />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-label uppercase tracking-[0.08em]">{t("title")}</span>
      </div>
      <div className="border-b border-hairline px-4 py-2">
        <MonoLabel>{t("status")}</MonoLabel>
      </div>

      {/* Tabs (decorative in the preview) */}
      <div aria-hidden="true" className="flex gap-1 border-b border-hairline px-2">
        {(["suspects", "clues", "notebook"] as const).map((k, i) => (
          <span
            key={k}
            className={
              i === 0
                ? "relative px-3 py-2.5 font-mono text-label uppercase text-fg after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-accent"
                : "px-3 py-2.5 font-mono text-label uppercase text-fg-muted"
            }
          >
            {t(`tabs.${k}`)}
          </span>
        ))}
      </div>

      <div className="grid lg:grid-cols-[1.35fr_1fr]">
        {/* Chat pane */}
        <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <LetterBadge letter="B" />
            <MonoLabel>{t("chatWith")}</MonoLabel>
          </div>
          <Sequence className="flex flex-col gap-3">
            <Bubble who="team" label={t("you")}>{t("q1")}</Bubble>
            <Bubble who="suspect" label={suspectB}>{t("a1")}</Bubble>
            <Bubble who="team" label={t("you")}>{t("q2")}</Bubble>
            <Bubble who="suspect" label={suspectB}>{t("a2")}</Bubble>
          </Sequence>
          <div aria-hidden="true" className="mt-auto flex items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-bg py-1.5 pr-1.5 pl-4">
            <span className="flex-1 text-fg-muted">{t("inputHint")}</span>
            <span className="grid size-9 place-items-center rounded-[8px] bg-brand text-brand-fg">→</span>
          </div>
        </div>

        {/* Clue board */}
        <div className="flex min-w-0 flex-col gap-3 border-t border-hairline bg-panel p-4 sm:p-6 lg:border-t-0 lg:border-l">
          <MonoLabel className="text-panel-muted">{t("cluesTitle")}</MonoLabel>
          <div className="rounded-[12px] border border-hairline bg-surface p-4">
            <MonoLabel>{tc("clue")} 01 · {tc("open")}</MonoLabel>
            <p className="mt-1.5 font-semibold leading-snug">{t("clueOpen")}</p>
          </div>
          <div className="rounded-[12px] border border-fg bg-surface p-4">
            <div className="flex items-center gap-2">
              <LockIcon className="size-4" />
              <MonoLabel className="text-fg">{t("clueLocked")}</MonoLabel>
              <span className="ml-auto rounded-full bg-inverse px-2.5 py-0.5 font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-inverse-fg">
                {t("gateLabel")}
              </span>
            </div>
            <p className="mt-2 font-semibold leading-snug">{t("gate")}</p>
            <p className="mt-1 text-[0.9375rem] text-fg-muted">{t("gateHint")}</p>
          </div>
        </div>
      </div>
    </figure>
  );
}

function Bubble({ who, label, children }: { who: "team" | "suspect"; label: string; children: React.ReactNode }) {
  return who === "team" ? (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-[12px] rounded-br-[4px] bg-brand px-3.5 py-2.5 leading-snug text-brand-fg">
        <span className="sr-only">{label}: </span>
        {children}
      </p>
    </div>
  ) : (
    <div className="flex items-end gap-2">
      <LetterBadge letter="B" size="sm" />
      <p className="max-w-[85%] rounded-[12px] rounded-bl-[4px] border border-hairline bg-panel px-3.5 py-2.5 leading-snug">
        <span className="sr-only">{label}: </span>
        {children}
      </p>
    </div>
  );
}
