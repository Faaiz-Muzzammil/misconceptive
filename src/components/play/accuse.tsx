"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { LetterBadge } from "@/components/ui/case-primitives";
import { Input, Textarea } from "@/components/ui/input";
import type { SuspectId } from "@/lib/case/schema";
import { draftReady, MAX_CITED_CLUES } from "@/lib/machines/game";
import { MIN_EXPLANATION_WORDS } from "@/lib/game/scoring";
import { cn } from "@/lib/utils";
import { ActionBar, ErrorNote, Screen, ScreenTitle, Spinner } from "./shared";
import { clueNumber, type ScreenProps } from "./types";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Make your accusation: secret votes, then the team's reasoned accusation. */
export function Accuse({ state, send }: ScreenProps) {
  const t = useTranslations("play");
  const cancel = (
    <button type="button" onClick={() => send({ type: "CANCEL" })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
      <span aria-hidden="true">←</span> {t("accuse.cancel")}
    </button>
  );

  if (state.matches({ accusing: "votes" })) return <Votes key={state.context.draft.votes.length} state={state} send={send} cancel={cancel} />;
  if (state.matches({ accusing: "form" })) return <Form state={state} send={send} cancel={cancel} />;
  return <Confirm state={state} send={send} />;
}

function SuspectPicker({
  view,
  value,
  onPick,
  name,
  legend,
}: {
  view: ScreenProps["state"]["context"]["view"];
  value: SuspectId | null;
  onPick: (id: SuspectId) => void;
  name: string;
  legend: string;
}) {
  return (
    <fieldset className="grid grid-cols-3 gap-2 sm:gap-3">
      <legend className="mb-2 font-semibold">{legend}</legend>
      {view.case.suspects.map((s) => (
        <label
          key={s.id}
          className={cn(
            "relative flex cursor-pointer flex-col items-center gap-3 rounded-[18px] border-2 px-2 pt-4 pb-3 text-center transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-bg",
            value === s.id ? "border-accent bg-accent-soft" : "border-hairline bg-surface hover:border-hairline-strong",
          )}
        >
          <input type="radio" name={name} value={s.id} checked={value === s.id} onChange={() => onPick(s.id)} className="sr-only" />
          <SuspectAvatar id={s.id} size="lg" />
          <span className="w-full min-w-0">
            <span className="block font-semibold leading-snug break-words">{s.name}</span>
            <span className="block text-[0.875rem] leading-snug text-fg-muted">{s.role}</span>
          </span>
          <span aria-hidden="true" className={cn("mt-auto grid size-6 place-items-center rounded-full border-2 transition-colors duration-150", value === s.id ? "border-accent bg-accent" : "border-hairline-strong")}>
            {value === s.id && <span className="size-2 rounded-full bg-accent-fg" />}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Votes({ state, send, cancel }: ScreenProps & { cancel: React.ReactNode }) {
  const t = useTranslations("play");
  const { view: v, draft } = state.context;
  const i = draft.votes.length;
  const member = v.team.members[i];
  const [pick, setPick] = useState<SuspectId | null>(null);
  const [reason, setReason] = useState("");

  return (
    <Screen className="flex-1">
      <div className="flex items-center justify-between">{cancel}</div>
      <div>
        <p className="text-sm text-fg-muted">{t("accuse.voteStep", { n: i + 1, total: v.team.members.length })}</p>
        <p className="mt-1 font-extrabold">{t("accuse.votesTitle")}</p>
        <p className="text-fg-muted">{t("accuse.votesLede")}</p>
        {i > 0 && (
          <p role="status" className="mt-3 rounded-[12px] bg-panel px-4 py-2 font-semibold">
            {t("accuse.voteHandoff", { name: member.nickname })}
          </p>
        )}
      </div>
      <ScreenTitle className="text-h2">{t("accuse.voteFor", { name: member.nickname })}</ScreenTitle>
      <SuspectPicker view={v} value={pick} onPick={setPick} name={`vote-${i}`} legend={t("accuse.suspectLabel")} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="vote-reason" className="font-semibold">
          {t("accuse.reasonLabel")}
        </label>
        <Input id="vote-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("accuse.reasonPlaceholder")} maxLength={160} autoComplete="off" />
      </div>
      <ActionBar>
        <button
          type="button"
          disabled={!pick}
          onClick={() => pick && send({ type: "VOTE", suspectId: pick, reason })}
          className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}
        >
          {t("accuse.voteNext")}
        </button>
      </ActionBar>
    </Screen>
  );
}

function Form({ state, send, cancel }: ScreenProps & { cancel: React.ReactNode }) {
  const t = useTranslations("play");
  const { view: v, draft } = state.context;
  const openClues = v.case.clues.filter((c) => c.state === "open");
  const short = draft.explanation.trim().length > 0 && words(draft.explanation) < MIN_EXPLANATION_WORDS;

  return (
    <Screen className="flex-1">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {cancel}
        <p className="text-sm text-fg-muted">{t("roleTips.accuse")}</p>
      </div>
      <div>
        <ScreenTitle className="text-h2">{t("accuse.formTitle")}</ScreenTitle>
        <p className="mt-1 text-fg-muted">{t("accuse.formLede")}</p>
        <p className="mt-2 text-sm font-semibold">{t("hub.accusationsLeft", { n: v.accusationsLeft })}</p>
      </div>

      <SuspectPicker view={v} value={draft.suspectId} onPick={(id) => send({ type: "SET_SUSPECT", suspectId: id })} name="accused" legend={t("accuse.suspectLabel")} />

      <fieldset className="flex flex-col gap-2">
        <legend className="font-semibold">{t("accuse.cluesLabel")}</legend>
        <p className="text-[0.875rem] text-fg-muted">{t("accuse.cluesHint")}</p>
        {openClues.map((c) => {
          const on = draft.clueIds.includes(c.id);
          const full = !on && draft.clueIds.length >= MAX_CITED_CLUES;
          return (
            <label
              key={c.id}
              className={cn(
                "flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border px-4 py-3 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                on ? "border-accent bg-accent-soft" : "border-hairline bg-surface",
                full && "cursor-not-allowed opacity-60",
              )}
            >
              <input type="checkbox" checked={on} disabled={full} onChange={() => send({ type: "TOGGLE_CLUE", clueId: c.id })} className="sr-only" />
              <span aria-hidden="true" className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-[5px] border-2 text-[0.75rem] font-bold", on ? "border-accent bg-accent text-accent-fg" : "border-hairline-strong")}>
                {on ? "✓" : ""}
              </span>
              <span className="min-w-0">
                <span className="block text-sm text-fg-muted">{t("hub.clueOpen", { n: clueNumber(c.id) })}</span>
                <span className="block leading-snug">{c.state === "open" ? c.text : ""}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="concept" className="font-semibold">
          {t("accuse.conceptLabel")}
        </label>
        <Input id="concept" value={draft.concept} onChange={(e) => send({ type: "SET_CONCEPT", value: e.target.value })} placeholder={t("accuse.conceptPlaceholder")} maxLength={80} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="explanation" className="font-semibold">
          {t("accuse.explanationLabel")}
        </label>
        <p id="explanation-hint" className="text-[0.875rem] text-fg-muted">
          {t("accuse.explanationHint")}
        </p>
        <Textarea
          id="explanation"
          aria-describedby="explanation-hint explanation-note"
          value={draft.explanation}
          onChange={(e) => send({ type: "SET_EXPLANATION", value: e.target.value })}
          onPaste={() => send({ type: "PASTED" })}
          placeholder={t("accuse.explanationPlaceholder")}
          maxLength={600}
          rows={4}
        />
        <div id="explanation-note" aria-live="polite" className="text-[0.875rem]">
          {draft.pasted ? <p className="text-accent">{t("accuse.pasteNote")}</p> : short ? <p className="text-fg-muted">{t("accuse.shortWarning")}</p> : null}
        </div>
      </div>

      <ActionBar className="flex flex-col gap-2">
        {!draftReady(draft) && <p className="text-[0.875rem] text-fg-muted">{t("accuse.needs")}</p>}
        <button type="button" disabled={!draftReady(draft)} onClick={() => send({ type: "REVIEW" })} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
          {t("accuse.review")}
        </button>
      </ActionBar>
    </Screen>
  );
}

function Confirm({ state, send }: ScreenProps) {
  const t = useTranslations("play");
  const { view: v, draft, error } = state.context;
  const submitting = state.matches({ accusing: "submitting" });
  const suspect = v.case.suspects.find((s) => s.id === draft.suspectId)!;
  const clueText = (id: string) => {
    const c = v.case.clues.find((x) => x.id === id);
    return c?.state === "open" ? c.text : id;
  };

  return (
    <Screen className="flex-1">
      <div>
        <ScreenTitle className="text-h2">{t("accuse.confirmTitle")}</ScreenTitle>
        <p className="mt-1 font-semibold text-accent">{t("accuse.confirmLede", { n: v.accusationsLeft })}</p>
      </div>

      <dl className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-hairline bg-surface p-5 shadow-file">
        <div className="flex items-center gap-5">
          <SuspectAvatar id={suspect.id} size="xl" />
          <div>
            <dt className="text-sm text-fg-muted">{t("accuse.accused")}</dt>
            <dd className="font-display text-h2 font-extrabold">{suspect.name}</dd>
          </div>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{t("accuse.cited")}</dt>
          <dd>
            <ul className="mt-1 flex flex-col gap-1">
              {draft.clueIds.map((id) => (
                <li key={id}>“{clueText(id)}”</li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{t("accuse.concept")}</dt>
          <dd className="font-semibold">{draft.concept}</dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{t("accuse.explanation")}</dt>
          <dd>{draft.explanation}</dd>
        </div>
        {draft.votes.length > 0 && (
          <div>
            <dt className="text-sm text-fg-muted">{t("accuse.votesSummary")}</dt>
            <dd className="mt-1 flex flex-wrap gap-2">
              {draft.votes.map((vote) => (
                <span key={vote.nickname} className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-2.5 py-1 text-[0.875rem]">
                  {vote.nickname} <span aria-hidden="true" data-arrow>→</span> <LetterBadge letter={vote.suspectId} size="sm" />
                  <span className="sr-only">{vote.suspectId}</span>
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      <ErrorNote code={error} />

      <ActionBar className="flex flex-col gap-2">
        <button type="button" disabled={submitting} onClick={() => send({ type: "SUBMIT" })} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
          {submitting ? (
            <>
              <Spinner /> {t("accuse.submitting")}
            </>
          ) : (
            t("accuse.submit", { name: suspect.name })
          )}
        </button>
        <button type="button" disabled={submitting} onClick={() => send({ type: "EDIT" })} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
          {t("accuse.edit")}
        </button>
      </ActionBar>
    </Screen>
  );
}
