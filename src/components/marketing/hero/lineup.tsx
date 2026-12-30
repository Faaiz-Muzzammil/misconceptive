"use client";

import { useMessages, useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState } from "react";
import { useStampLanding } from "@/components/case/use-stamp";
import { Portrait, type PortraitLook, type PortraitProp } from "@/components/suspects/portrait";
import { WatchfulEyes } from "@/components/suspects/watchful-eyes";
import { LetterBadge, Stamp } from "@/components/ui/case-primitives";
import { cn } from "@/lib/utils";

const FIGURES: { id: PortraitLook; prop: PortraitProp; height: string }[] = [
  { id: "A", prop: "can", height: "w-[88%]" },
  { id: "B", prop: "sheet", height: "w-[96%]" },
  { id: "C", prop: "pot", height: "w-[80%]" },
];

/**
 * The hero scene: Case 001's three suspects in a lineup, watching the
 * pointer. Pick one to hear their side. It never says who is lying, because
 * this is a case students play. After all three have spoken, the prompt
 * turns into the way in.
 */
export function Lineup() {
  const t = useTranslations("hero.lineup");
  const card = useTranslations("hero.card");
  const says = (useMessages() as { hero: { lineup: { says: Record<PortraitLook, string> } } }).hero.lineup.says;
  const [active, setActive] = useState<PortraitLook | null>(null);
  const [heard, setHeard] = useState<PortraitLook[]>([]);
  const stampRef = useRef<HTMLSpanElement>(null);
  useStampLanding(stampRef, true, 700);

  const at = FIGURES.findIndex((f) => f.id === active);
  const done = heard.length === FIGURES.length;

  return (
    <article aria-label={`${card("title")}. ${card("hook")}`} className="relative overflow-hidden rounded-[24px] bg-brand text-brand-fg sm:rounded-[28px]">
      {/* Height chart. Solid lines, purely scenery. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-[34%] bottom-16 flex flex-col justify-between">
        {[160, 150, 140, 130].map((h) => (
          <span key={h} className="flex items-center gap-3 px-4 font-mono text-xs text-brand-fg/80 sm:px-6">
            <span className="hidden sm:inline">{h}</span>
            <span className="h-px flex-1 bg-brand-fg/20" />
          </span>
        ))}
      </div>

      <header className="relative flex items-start justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
        <div>
          <h2 className="text-h3">{card("title")}</h2>
          <p className="mt-0.5 text-[0.9375rem]">{card("hook")}</p>
        </div>
        <Stamp ref={stampRef} className="shrink-0 border-brand-fg text-sm text-brand-fg shadow-[inset_0_0_0_2px_var(--brand),inset_0_0_0_3.5px_currentColor] sm:text-base" style={{ opacity: 0 }}>
          {card("stamp")}
        </Stamp>
      </header>

      <WatchfulEyes className="relative mx-auto max-w-3xl px-2 sm:px-6">
        {/* The speech bubble. Its tail slides to whoever is talking. */}
        <div className="relative z-10 mx-2 mt-4 sm:mx-auto sm:max-w-lg xl:-mt-10">
          <p aria-live="polite" className="grid min-h-[4.25rem] place-items-center rounded-[16px] bg-white px-5 py-3 text-center text-lead leading-snug font-semibold text-[var(--ink)] sm:min-h-14">
            <span key={active ?? "none"} className="enter">
              {active ? <>“{says[active]}”</> : t("prompt")}
            </span>
          </p>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-full transition-[translate,opacity] duration-300 ease-[var(--ease-spring)]"
            style={{ translate: `${((at < 0 ? 1 : at) - 1) * 36}% 0`, opacity: at < 0 ? 0 : 1 }}
          >
            <svg viewBox="0 0 28 14" className="mx-auto -mt-px h-3.5 w-7">
              <path d="M0 0h28L14 14Z" fill="#fff" />
            </svg>
          </span>
        </div>

        <ul className="mt-3 grid grid-cols-3 items-end">
          {FIGURES.map((f, i) => (
            <li key={f.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={active === f.id}
                onClick={() => {
                  setActive(f.id);
                  setHeard((h) => (h.includes(f.id) ? h : [...h, f.id]));
                }}
                className="group flex w-full cursor-pointer flex-col items-center focus-visible:outline-offset-[-4px] focus-visible:outline-brand-fg"
              >
                <span className="block w-full overflow-hidden px-1 pt-2">
                  <span className={cn("mx-auto block", f.height)}>
                    <span className="step-up block" style={{ animationDelay: `${180 + i * 100}ms` }}>
                      <Portrait
                        look={f.id}
                        prop={f.prop}
                        className={cn(
                          "origin-bottom transition-[translate] duration-300 ease-[var(--ease-spring)] group-hover:-translate-y-1 motion-reduce:transition-none",
                          active === f.id ? "translate-y-0" : "translate-y-1.5",
                        )}
                      />
                    </span>
                  </span>
                </span>
                <span
                  className={cn(
                    "relative flex min-h-16 w-full items-center justify-center gap-2 px-1 text-[0.9375rem] leading-tight font-semibold transition-colors duration-150 sm:text-base",
                    active === f.id ? "bg-white text-[var(--ink)]" : "bg-badge text-badge-fg group-hover:bg-ink",
                    i === 0 && "rounded-tl-[12px]",
                    i === 2 && "rounded-tr-[12px]",
                  )}
                >
                  <LetterBadge letter={f.id} size="sm" className="hidden bg-brand text-brand-fg sm:inline-grid" />
                  {card(`suspects.${f.id}.role`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </WatchfulEyes>

      <footer className="relative flex min-h-16 flex-wrap items-center justify-center gap-x-6 gap-y-1 border-t border-white/15 bg-badge px-5 py-3 text-center text-badge-fg">
        <p>{done ? t("done") : t("hint", { n: FIGURES.length - heard.length })}</p>
        {done && (
          <Link href="/play" className="enter inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">
            {t("accuse")}
          </Link>
        )}
      </footer>
    </article>
  );
}
