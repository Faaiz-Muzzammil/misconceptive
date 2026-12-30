"use client";

import { m } from "motion/react";
import { useMessages, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { buttonVariants } from "@/components/ui/button";
import { Tag } from "@/components/ui/case-primitives";
import { confrontLine, crackedSuspect, evidenceOf } from "@/lib/game/progress";
import { cn } from "@/lib/utils";
import { ErrorNote, Screen, ScreenTitle } from "./shared";
import { useTimeLeft } from "./timer";
import { clueNumber, type ScreenProps } from "./types";

const pop = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { type: "spring", stiffness: 420, damping: 34 } } as const;

/**
 * Questioning one suspect, laid out like a messaging thread. The team can
 * hop to another suspect from the row of letters at the top. Suggestions
 * fill the question box rather than sending, so the team still chooses how
 * to spend each question. Once a locked clue is open, an evidence prompt
 * fills the box with that clue and the team's own science answer: that is
 * how a team confronts a suspect, and the liar's story breaks under it.
 * Replies are announced through a polite live region, and nothing moves
 * while the team is typing.
 */
export function Chat({ state, send }: ScreenProps) {
  const t = useTranslations("play");
  const copy = (useMessages() as { play: { chat: { starters: string[]; followUps: string[] } } }).play.chat;
  const { view: v, suspectId, error, pendingQuestion } = state.context;
  const suspect = v.case.suspects.find((s) => s.id === suspectId)!;
  const lines = v.chats[suspect.id];
  const sending = state.matches({ investigating: { chat: "sending" } });
  const failed = state.matches({ investigating: { chat: "failed" } });
  const left = useTimeLeft(v.session.timerEndsAt, v.session.pausedAt);
  const timeUp = left !== null && left <= 0;
  const blocked = v.questionsLeft === 0 || timeUp;

  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastReply = [...lines].reverse().find((l) => l.from === "suspect");
  const evidence = evidenceOf(v);
  const cracked = crackedSuspect(v);
  const brokeHere = cracked === suspect.id;

  // Keep the newest line in view as the conversation grows.
  const count = lines.length;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [count, sending]);

  function submit(text: string) {
    if (!text.trim() || sending) return;
    send({ type: "SEND", text });
    setDraft("");
  }

  function suggest(text: string) {
    setDraft(text);
    inputRef.current?.focus();
  }

  // Open clues that point at this suspect become questions to put to them.
  const clueAsks = v.case.clues
    .filter((c) => c.state === "open" && c.linked_suspect_id === suspect.id)
    .map((c) => (c.state === "open" ? t("chat.aboutClue", { clue: c.text }) : ""));
  const asked = new Set(lines.filter((l) => l.from === "team").map((l) => l.text));
  const suggestions = [...clueAsks, ...(lines.length === 0 ? copy.starters : copy.followUps)].filter((s) => !asked.has(s)).slice(0, 4);

  return (
    <Screen className="flex-1 gap-0" label={t("chat.log", { name: suspect.name })}>
      {/* Who you are talking to, and the others one tap away */}
      <div className="-mx-4 flex items-center justify-between gap-2 border-b border-hairline px-2 pb-3">
        <button type="button" onClick={() => send({ type: "BACK" })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <span aria-hidden="true">←</span> {t("chat.back")}
        </button>
        <nav aria-label={t("chat.switchLabel")} className="flex items-center gap-1.5 pr-2">
          {v.case.suspects.map((s) => {
            const here = s.id === suspect.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-current={here ? "true" : undefined}
                aria-label={t("chat.talkTo", { name: s.name })}
                disabled={sending}
                onClick={() => !here && send({ type: "OPEN_CHAT", suspectId: s.id })}
                className={cn(
                  "grid size-12 place-items-center rounded-[14px] transition-colors duration-150",
                  here ? "bg-accent-soft ring-2 ring-accent" : "cursor-pointer hover:bg-panel",
                )}
              >
                <SuspectAvatar id={s.id} size="sm" mood={cracked === s.id ? "caught" : "calm"} />
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-4 pt-5">
        <SuspectAvatar id={suspect.id} size="lg" mood={brokeHere ? "caught" : "calm"} />
        <div className="min-w-0">
          <ScreenTitle className="text-h2 leading-tight">{suspect.name}</ScreenTitle>
          <p className="truncate text-[0.9375rem] text-fg-muted">{suspect.role}</p>
        </div>
      </div>

      {/* Scene setting, kept outside the conversation list */}
      <p className="mt-5 rounded-[14px] bg-panel px-4 py-3 text-[0.9375rem] leading-snug text-panel-muted">
        {t("chat.intro", { name: suspect.name, role: suspect.role.toLowerCase() })} {suspect.what_they_did}
      </p>

      <ol aria-label={t("chat.log", { name: suspect.name })} className="flex flex-col gap-2 pt-5 pb-4">

        {lines.map((l, i) => {
          const next = lines[i + 1];
          const lastOfGroup = !next || next.from !== l.from;
          return l.from === "team" ? (
            <m.li key={i} {...pop} className={cn("flex justify-end", lastOfGroup && "mb-2")}>
              <p className={cn("max-w-[82%] rounded-[18px] bg-brand px-4 py-2.5 leading-snug text-brand-fg", lastOfGroup && "rounded-br-[6px]")}>
                <span className="sr-only">{t("chat.you")}: </span>
                {l.text}
              </p>
            </m.li>
          ) : (
            <m.li key={i} {...pop} className={cn("flex items-end gap-2", lastOfGroup && "mb-2")}>
              <span className={cn("shrink-0", !lastOfGroup && "invisible")}>
                <SuspectAvatar id={suspect.id} size="sm" letter={false} mood={l.cracked ? "caught" : "calm"} />
              </span>
              <p
                className={cn(
                  "max-w-[82%] rounded-[18px] border bg-panel px-4 py-2.5 leading-snug",
                  l.cracked ? "border-accent" : "border-hairline",
                  lastOfGroup && "rounded-bl-[6px]",
                )}
              >
                <span className="sr-only">{suspect.name}: </span>
                {l.text}
                {l.cracked && (
                  <span className="mt-2 flex">
                    <Tag tone="accent">{t("chat.cracked")}</Tag>
                  </span>
                )}
              </p>
            </m.li>
          );
        })}

        {(sending || failed) && (
          <li className="flex justify-end">
            <p className={cn("max-w-[82%] rounded-[18px] rounded-br-[6px] bg-brand px-4 py-2.5 leading-snug text-brand-fg", failed ? "opacity-60" : "opacity-80")}>{pendingQuestion}</p>
          </li>
        )}
        {sending && (
          <li className="mt-2 flex items-end gap-2" aria-hidden="true">
            <SuspectAvatar id={suspect.id} size="sm" letter={false} />
            <span className="inline-flex items-center gap-1 rounded-[18px] rounded-bl-[6px] border border-hairline bg-panel px-4 py-3.5">
              {[0, 1, 2].map((d) => (
                <span key={d} className="size-1.5 animate-bounce rounded-full bg-fg-muted motion-reduce:animate-none" style={{ animationDelay: `${d * 140}ms` }} />
              ))}
            </span>
            <span className="text-sm text-fg-muted">{t("chat.typing", { name: suspect.name })}</span>
          </li>
        )}
      </ol>
      {/* The margin keeps the newest line clear of the question box below. */}
      <div ref={endRef} className={brokeHere ? "scroll-mb-80" : "scroll-mb-56"} />

      {/* Replies are read out once, as they arrive. */}
      <p aria-live="polite" className="sr-only">
        {lastReply && !sending ? `${suspect.name}: ${lastReply.text}` : ""}
      </p>

      <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex flex-col gap-3 border-t border-hairline bg-bg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ErrorNote
          code={error}
          action={
            failed ? (
              <span className="flex gap-2">
                <button type="button" onClick={() => send({ type: "RETRY" })} className={buttonVariants({ size: "sm" })}>
                  {t("chat.retry")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(pendingQuestion);
                    send({ type: "EDIT" });
                    inputRef.current?.focus();
                  }}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  {t("chat.edit")}
                </button>
              </span>
            ) : undefined
          }
        />

        {brokeHere && (
          <div className="flex flex-col gap-3 rounded-[16px] bg-brand p-4 text-brand-fg sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 flex-1 font-semibold leading-snug">{t("chat.crackedNote", { name: suspect.name })}</p>
            <button type="button" onClick={() => send({ type: "ACCUSE" })} className={buttonVariants({ variant: "onBrand", size: "sm" })}>
              {t("chat.accuseNow")} <span aria-hidden="true" data-arrow>→</span>
            </button>
          </div>
        )}

        {blocked ? (
          <p className="rounded-[12px] bg-panel px-4 py-3 font-semibold">{timeUp ? t("chat.timeUp") : t("chat.capReached")}</p>
        ) : (
          <>
            {evidence.length > 0 && !sending && !brokeHere && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-accent">{t("chat.evidenceTitle")}</p>
                <div className="flex flex-wrap gap-2">
                  {evidence.map((e) => (
                    <button
                      key={e.clueId}
                      type="button"
                      onClick={() => suggest(confrontLine(e.clueText, e.idea, t("chat.confrontAsk")))}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-accent bg-accent-soft px-4 text-[0.9375rem] font-semibold text-accent transition-colors duration-150 hover:bg-brand hover:text-brand-fg"
                    >
                      {t("chat.evidenceButton", { n: clueNumber(e.clueId) })}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {suggestions.length > 0 && !sending && !brokeHere && (
              <div>
                <ul aria-label={t("chat.suggestions")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {suggestions.map((s) => (
                    <li key={s} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => suggest(s)}
                        className="inline-flex min-h-11 max-w-[17rem] items-center rounded-full border border-hairline-strong bg-surface px-4 text-left text-[0.9375rem] leading-tight transition-colors duration-150 hover:border-accent hover:text-accent"
                      >
                        <span className="line-clamp-2">{s}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <form
              className="flex items-center gap-2 rounded-full border border-hairline-strong bg-surface py-1 pr-1 pl-4 transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-4 focus-within:ring-brand/20"
              onSubmit={(e) => {
                e.preventDefault();
                submit(draft);
              }}
            >
              <label htmlFor="question" className="sr-only">
                {t("chat.label")}
              </label>
              <input
                ref={inputRef}
                id="question"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t("chat.placeholder", { name: suspect.name })}
                autoComplete="off"
                maxLength={200}
                disabled={failed}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted"
              />
              <button type="submit" disabled={!draft.trim() || sending || failed} className={cn(buttonVariants({ variant: "brand", shape: "pill" }), "shrink-0 px-5")}>
                {t("chat.send")}
              </button>
            </form>
          </>
        )}
        <p className="flex items-center justify-between gap-3 text-sm text-fg-muted">
          <span>{t("header.questionsLeft", { n: v.questionsLeft })}</span>
          <span>{t("roleTips.chat")}</span>
        </p>
      </div>
    </Screen>
  );
}
