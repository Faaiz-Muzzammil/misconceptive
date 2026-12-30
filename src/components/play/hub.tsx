"use client";

import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Portrait, SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { LetterBadge, Tag } from "@/components/ui/case-primitives";
import { LockIcon } from "@/components/ui/icons";
import { Textarea } from "@/components/ui/input";
import { crackedSuspect, heardCount, nextStep } from "@/lib/game/progress";
import type { Tab } from "@/lib/machines/game";
import { cn } from "@/lib/utils";
import { ActionBar, ErrorNote, Spinner } from "./shared";
import { useTimeLeft } from "./timer";
import { clueNumber, type ScreenProps } from "./types";

const TABS: Tab[] = ["suspects", "clues", "notebook"];

/** The case room: suspects, the clue board and the notebook, plus accuse. */
export function Hub({ state, send }: ScreenProps) {
  const t = useTranslations("play");
  const { view: v, tab, error, lastHint } = state.context;
  const hinting = state.matches({ investigating: "hinting" });
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ suspects: null, clues: null, notebook: null });

  // Arrow keys move between tabs (WAI tabs pattern).
  function onTabKey(e: KeyboardEvent<HTMLButtonElement>) {
    const i = TABS.indexOf(tab);
    const next = e.key === "ArrowRight" ? TABS[(i + 1) % 3] : e.key === "ArrowLeft" ? TABS[(i + 2) % 3] : null;
    if (!next) return;
    e.preventDefault();
    send({ type: "TAB", tab: next });
    tabRefs.current[next]?.focus();
  }

  const wrongSoFar = v.accusations.filter((a) => !a.correct).length;

  return (
    <div className="flex flex-1 flex-col gap-5 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-[1fr_auto] lg:gap-x-8">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <NextStep state={state} send={send} />
      </div>

      <div className="flex min-w-0 flex-col gap-5 lg:pb-8">
      <div role="tablist" aria-label={t("tabs.label")} className="relative grid grid-cols-3 rounded-[14px] bg-panel p-1">
        {/* One lilac thumb slides under the chosen tab (250ms, ease out). The
            panel itself swaps instantly: tabs change too often to animate. */}
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-[10px] bg-brand transition-[translate] duration-[250ms] ease-[var(--ease-out)]"
          style={{ translate: `${TABS.indexOf(tab) * 100}% 0` }}
        />
        {TABS.map((k) => (
          <button
            key={k}
            ref={(el) => {
              tabRefs.current[k] = el;
            }}
            id={`tab-${k}`}
            role="tab"
            type="button"
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            tabIndex={tab === k ? 0 : -1}
            onKeyDown={onTabKey}
            onClick={() => send({ type: "TAB", tab: k })}
            className={cn(
              "relative min-h-11 rounded-[10px] text-[0.9375rem] font-semibold transition-colors duration-150",
              tab === k ? "text-brand-fg" : "text-panel-muted hover:text-fg",
            )}
          >
            {t(`tabs.${k}`)}
          </button>
        ))}
      </div>

      <ErrorNote
        code={error}
        action={
          <button type="button" onClick={() => send({ type: "DISMISS" })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {t("dismiss")}
          </button>
        }
      />

      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-4">
        {tab === "suspects" && <Suspects state={state} send={send} />}
        {tab === "clues" && <Clues state={state} send={send} hinting={hinting} lastHint={lastHint} />}
        {tab === "notebook" && <Notebook state={state} send={send} />}
      </div>
      </div>

      <ActionBar className="flex flex-col gap-2 lg:col-span-2 lg:flex-row-reverse lg:items-center lg:justify-start lg:gap-5">
        {wrongSoFar > 0 && v.accusationsLeft === 1 && <p className="text-[0.9375rem] text-accent">{t("hub.lastTry")}</p>}
        <button type="button" onClick={() => send({ type: "ACCUSE" })} disabled={v.accusationsLeft === 0} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full lg:w-auto lg:px-10")}>
          {t("hub.accuse")}
        </button>
        <p className="text-center text-sm text-fg-muted">{t("hub.accusationsLeft", { n: v.accusationsLeft })}</p>
      </ActionBar>
    </div>
  );
}

/**
 * The case in one glance: how many suspects the team has heard, how many
 * clues are open, and the one thing to do next (see `nextStep`): hear
 * everyone, open the locked evidence, show it to each suspect with the
 * science, then accuse. A broken story, the clock or the question cap jump
 * straight to the accusation.
 */
function NextStep({ state, send }: ScreenProps) {
  const t = useTranslations("play.hub");
  const v = state.context.view;
  const left = useTimeLeft(v.session.timerEndsAt, v.session.pausedAt);
  const step = nextStep(v, left !== null && left <= 0);
  const heard = heardCount(v);
  const total = v.case.suspects.length;
  const open = v.case.clues.filter((c) => c.state === "open").length;
  const nameOf = (id: string) => v.case.suspects.find((s) => s.id === id)?.name ?? id;

  const { text, action }: { text: string; action?: { label: string; run: () => void } } = (() => {
    switch (step.kind) {
      case "cracked":
        return { text: t("next.cracked", { name: nameOf(step.suspectId) }) };
      case "timeUp":
        return { text: t("next.timeUp") };
      case "outOfQuestions":
        return { text: t("next.outOfQuestions") };
      case "ask":
        return { text: t("next.ask") };
      case "more":
        return { text: t("next.more", { n: step.heard, total: step.total }) };
      case "confront":
        return { text: t("next.confront"), action: { label: t("next.confrontAction"), run: () => send({ type: "TAB", tab: "suspects" }) } };
      case "gate":
        return { text: t("next.gate"), action: { label: t("next.gateAction"), run: () => send({ type: "TAB", tab: "clues" }) } };
      case "accuse":
        return { text: t("next.accuse") };
    }
  })();
  const urgent = step.kind === "cracked" || step.kind === "timeUp" || step.kind === "outOfQuestions";

  return (
    <section
      aria-labelledby="next-title"
      className={cn("rounded-[20px] p-5", urgent ? "bg-brand text-brand-fg" : "bg-accent-soft")}
    >
      <h2 id="next-title" className={cn("font-sans text-[0.9375rem] font-semibold", urgent ? "text-brand-fg" : "text-accent")}>
        {t("next.title")}
      </h2>
      {/* Announced when it changes, so a team using a screen reader hears the new step. */}
      <p aria-live="polite" className="mt-1 text-lead font-semibold leading-snug">
        {text}
      </p>
      {!urgent && (
        <ul className="mt-4 grid grid-cols-2 gap-3 text-sm lg:grid-cols-1">
          <li>
            <Meter value={heard} total={total} />
            <span className="mt-1.5 block text-fg-muted">{t("next.heard", { n: heard, total })}</span>
          </li>
          <li>
            <Meter value={open} total={v.case.clues.length} />
            <span className="mt-1.5 block text-fg-muted">{t("next.open", { n: open, total: v.case.clues.length })}</span>
          </li>
        </ul>
      )}
      {action && (
        <button type="button" onClick={action.run} className={cn(buttonVariants({ variant: urgent ? "onBrand" : "secondary", size: "sm" }), "mt-3")}>
          {action.label} <span aria-hidden="true" data-arrow>→</span>
        </button>
      )}
    </section>
  );
}

/** Segmented progress, one segment per item. The text beside it carries the numbers. */
function Meter({ value, total }: { value: number; total: number }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline-strong">
          <span
            className="block h-full origin-left rounded-full bg-accent transition-[scale] duration-[400ms] ease-[var(--ease-out)]"
            style={{ scale: i < value ? "1 1" : "0 1" }}
          />
        </span>
      ))}
    </span>
  );
}

function Suspects({ state, send }: ScreenProps) {
  const t = useTranslations("play");
  const v = state.context.view;
  const cracked = crackedSuspect(v);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="text-h3 font-extrabold">{t("hub.suspectsTitle")}</h1>
        <p className="text-sm text-fg-muted">{t("roleTips.chat")}</p>
      </div>
      <ul className="grid gap-3 lg:grid-cols-3 lg:gap-4">
        {v.case.suspects.map((s) => {
          const asked = v.chats[s.id].filter((c) => c.from === "team").length;
          return (
            <li key={s.id} className="flex">
              <button
                type="button"
                onClick={() => send({ type: "OPEN_CHAT", suspectId: s.id })}
                className="group flex w-full cursor-pointer items-center gap-4 rounded-[20px] border border-hairline bg-surface p-3 pr-4 text-left transition-[border-color,scale] duration-150 ease-[var(--ease-out)] hover:border-accent active:scale-[0.98] lg:flex-col lg:items-stretch lg:p-4"
              >
                <SuspectAvatar id={s.id} size="xl" mood={cracked === s.id ? "caught" : "calm"} className="lg:hidden" />
                <span className="relative hidden overflow-hidden rounded-[12px] bg-figure px-6 pt-4 lg:block">
                  <Portrait look={s.id} mood={cracked === s.id ? "caught" : "calm"} className="-mb-[18%] transition-[translate] duration-200 ease-[var(--ease-out)] group-hover:-translate-y-1 motion-reduce:transition-none" />
                  <LetterBadge letter={s.id} className="absolute top-3 left-3" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-extrabold leading-snug">
                      {s.name} · {s.role}
                    </span>
                    {cracked === s.id && <Tag tone="accent">{t("hub.cracked")}</Tag>}
                  </span>
                  <span className="mt-0.5 block text-[0.9375rem] leading-snug text-fg-muted">{s.what_they_did}</span>
                  <span className={cn("mt-1.5 block text-sm font-semibold", asked > 0 ? "text-accent" : "text-fg-muted")}>{t("hub.asked", { n: asked })}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Clues({ state, send, hinting, lastHint }: ScreenProps & { hinting: boolean; lastHint: string | null }) {
  const t = useTranslations("play");
  const v = state.context.view;
  const hintRef = useRef<HTMLDivElement>(null);
  const nameOf = (id?: string) => v.case.suspects.find((s) => s.id === id)?.name;

  useEffect(() => {
    if (lastHint) hintRef.current?.focus();
  }, [lastHint]);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="text-h3 font-extrabold">{t("hub.cluesTitle")}</h1>
        <p className="text-sm text-fg-muted">{t("roleTips.gate")}</p>
      </div>
      <ul className="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
        {v.case.clues.map((c) =>
          c.state === "open" ? (
            <li key={c.id} className="rounded-[20px] border border-hairline bg-surface p-5">
              <p className="text-sm text-fg-muted">{t("hub.clueOpen", { n: clueNumber(c.id) })}</p>
              <p className="mt-1.5 text-lead font-semibold leading-snug">{c.text}</p>
              {c.linked_suspect_id && (
                <p className="mt-3 flex items-center gap-3 text-[0.875rem] text-fg-muted">
                  <SuspectAvatar id={c.linked_suspect_id} size="sm" />
                  {t("hub.about", { name: nameOf(c.linked_suspect_id) ?? c.linked_suspect_id })}
                </p>
              )}
            </li>
          ) : (
            <li key={c.id} className="rounded-[20px] bg-badge p-5 text-badge-fg">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <LockIcon className="size-4" />
                {t("hub.clueLocked", { n: clueNumber(c.id) })}
              </p>
              <p className="sr-only">{t("hub.gateLabel")}</p>
              <p className="mt-2 text-lead font-semibold leading-snug">{c.gate_question}</p>
              <button type="button" onClick={() => send({ type: "OPEN_GATE", clueId: c.id })} className={cn(buttonVariants({ variant: "stage" }), "mt-4 w-full")}>
                {t("hub.openClue")}
              </button>
            </li>
          ),
        )}
      </ul>

      {v.teacherHints.length > 0 && (
        <section aria-labelledby="teacher-hints-title" className="flex flex-col gap-2 border-t border-hairline pt-4">
          <h2 id="teacher-hints-title" className="font-extrabold">
            {t("teacherHint.title")}
          </h2>
          {v.teacherHints.map((h, i) => (
            <p key={`${i}-${h}`} className="rounded-[12px] bg-panel px-4 py-3">
              {h}
            </p>
          ))}
        </section>
      )}

      {v.session.hintsOn && (
        <section aria-label={t("hub.hint")} className="flex flex-col gap-3 border-t border-hairline pt-4">
          {v.hints.map((h, i) => (
            <div
              key={h}
              ref={i === v.hints.length - 1 ? hintRef : undefined}
              tabIndex={-1}
              className={cn("rounded-[12px] bg-panel px-4 py-3 outline-none", i === v.hints.length - 1 && lastHint && "ring-2 ring-accent")}
            >
              <p className="text-sm font-semibold text-panel-muted">{t("hub.hintTitle", { n: i + 1 })}</p>
              <p className="mt-1">{h}</p>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-fg-muted">{t("hub.hintsLeft", { n: v.hintsLeft })}</p>
            <button type="button" onClick={() => send({ type: "HINT" })} disabled={v.hintsLeft === 0 || hinting} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              {hinting ? (
                <>
                  <Spinner /> {t("hub.hintLoading")}
                </>
              ) : (
                t("hub.hint")
              )}
            </button>
          </div>
        </section>
      )}
    </>
  );
}

function Notebook({ state }: ScreenProps) {
  const t = useTranslations("play");
  const v = state.context.view;
  const key = `mc-notes-${v.team.resumeCode}`;
  const [notes, setNotes] = useState("");

  // Notes stay on this device only.
  useEffect(() => {
    setNotes(localStorage.getItem(key) ?? "");
  }, [key]);

  const said = v.case.suspects
    .map((s) => ({ s, lines: v.chats[s.id].filter((c) => c.from === "suspect" && !c.deflected) }))
    .filter((x) => x.lines.length > 0);
  const opened = v.case.clues.filter((c) => c.state === "open" && v.gateAttempts[c.id]);

  return (
    <>
      <h1 className="text-h3 font-extrabold">{t("hub.notebookTitle")}</h1>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="font-semibold">
          {t("hub.notesLabel")}
        </label>
        <p id="notes-hint" className="text-[0.875rem] text-fg-muted">
          {t("hub.notesHint")}
        </p>
        <Textarea
          id="notes"
          aria-describedby="notes-hint"
          value={notes}
          placeholder={t("hub.notesPlaceholder")}
          onChange={(e) => {
            setNotes(e.target.value);
            localStorage.setItem(key, e.target.value);
          }}
          maxLength={2000}
        />
      </div>

      <section aria-labelledby="said-title" className="flex flex-col gap-3">
        <h2 id="said-title" className="font-extrabold">
          {t("hub.saidTitle")}
        </h2>
        {said.length === 0 ? (
          <p className="rounded-[12px] border border-hairline bg-surface px-4 py-3 text-fg-muted">{t("hub.notebookEmpty")}</p>
        ) : (
          said.map(({ s, lines }) => (
            <div key={s.id} className="rounded-[12px] border border-hairline bg-surface p-4">
              <div className="flex items-center gap-2">
                <SuspectAvatar id={s.id} size="sm" />
                <span className="ml-1 font-semibold">{s.name}</span>
              </div>
              <ul className="mt-2 flex flex-col gap-1.5">
                {lines.map((l, i) => (
                  <li key={i} className="text-[0.9375rem] leading-snug">
                    “{l.text}”
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <section aria-labelledby="opened-title" className="flex flex-col gap-2">
        <h2 id="opened-title" className="font-extrabold">
          {t("hub.unlockedTitle")}
        </h2>
        {opened.length === 0 ? (
          <p className="text-fg-muted">{t("hub.noneOpened")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {opened.map((c) => (
              <li key={c.id} className="rounded-[12px] border border-hairline bg-surface px-4 py-3">
                <p className="text-sm text-fg-muted">{t("hub.clueOpen", { n: clueNumber(c.id) })}</p>
                <p className="font-semibold">{c.state === "open" ? c.text : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
