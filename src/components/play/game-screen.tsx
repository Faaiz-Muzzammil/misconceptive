"use client";

import { useMachine } from "@xstate/react";
import { AnimatePresence, m } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { HomeLink } from "@/components/brand/home-link";
import { HistoryNav } from "@/components/nav/history-nav";
import { buttonVariants } from "@/components/ui/button";
import { MonoLabel } from "@/components/ui/case-primitives";
import type { TeamView } from "@/lib/game/view-types";
import { canStepForward, gameMachine } from "@/lib/machines/game";
import { sessionWatchMachine } from "@/lib/machines/session-watch";
import { useStepNav } from "@/lib/nav/history";
import { playApi } from "@/lib/play/client-api";
import { Accuse } from "./accuse";
import { Briefing } from "./briefing";
import { Chat } from "./chat";
import { CheckForm } from "./check-form";
import { Debrief } from "./debrief";
import { Gate } from "./gate";
import { Hub } from "./hub";
import { Result } from "./result";
import { Screen, ScreenTitle } from "./shared";
import { Timer } from "./timer";
import { cn } from "@/lib/utils";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** How often a device asks for teacher changes (pause, end, pushed hints). */
const POLL_MS = 4000;

/** The case room. Renders exactly one screen per machine state. */
export function GameScreen({ initialView }: { initialView: TeamView }) {
  const t = useTranslations("play");
  const [state, send, actor] = useMachine(gameMachine, { input: { view: initialView } });
  const [watch, sendWatch] = useMachine(sessionWatchMachine, { input: { view: initialView } });
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const v = state.context.view;
  const lost = state.matches("lost");
  const settled = state.matches("debrief") && watch.matches("ended");

  // Every view the game holds (from replies or polls) also feeds the watch.
  useEffect(() => {
    sendWatch({ type: "VIEW", view: v });
  }, [v, sendWatch]);

  // Poll for teacher changes while the tab is visible and online.
  useEffect(() => {
    if (lost || settled) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== "visible" || !navigator.onLine) return;
      busy = true;
      try {
        const { view } = await playApi.state();
        actor.send({ type: "SYNC", view });
      } catch {
        // A missed poll is harmless; the next one catches up.
      } finally {
        busy = false;
      }
    };
    const id = setInterval(tick, POLL_MS);
    return () => clearInterval(id);
  }, [actor, lost, settled]);

  const pausedRef = useRef<HTMLHeadingElement>(null);
  const paused = watch.matches("paused");
  useEffect(() => {
    if (paused) pausedRef.current?.focus();
  }, [paused]);

  // Back online: pending sends retry by themselves.
  useEffect(() => {
    const onOnline = () => actor.send({ type: "ONLINE" });
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [actor]);

  // A lost team forgets its cookie so the join screen starts clean.
  useEffect(() => {
    if (state.matches("lost")) playApi.leave().catch(() => undefined);
  }, [state]);

  // Back closes a conversation, a clue or the accusation before it leaves the case.
  // Forward reopens the conversation or clue the team just left.
  const inside = state.matches({ investigating: "chat" }) || state.matches({ investigating: "gate" });
  const sending = state.matches({ accusing: "submitting" }) || state.matches({ investigating: "hinting" });
  useStepNav({
    back: sending
      ? null
      : inside
        ? () => send({ type: "BACK" })
        : state.matches({ accusing: "confirm" })
          ? () => send({ type: "EDIT" })
          : state.matches("accusing")
            ? () => send({ type: "CANCEL" })
            : undefined,
    forward: sending || inside || state.matches("accusing") ? null : state.matches({ investigating: "hub" }) && canStepForward(state.context) ? () => send({ type: "FORWARD" }) : undefined,
  });

  if (state.matches("lost")) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pt-3 pb-10">
        <header className="flex items-center justify-between gap-2">
          <HomeLink />
          <HistoryNav />
        </header>
        <Screen className="flex-1 justify-center">
          <ScreenTitle className="text-h1">{t("lost.title")}</ScreenTitle>
          <p className="text-lead text-fg-muted">{t("lost.body")}</p>
          <Link href="/play" className={buttonVariants({ variant: "brand", size: "lg" })}>
            {t("lost.action")}
          </Link>
        </Screen>
      </div>
    );
  }

  let screen: React.ReactNode;
  if (state.matches("preCheck") || state.matches("postCheck")) {
    screen = <CheckForm key={state.matches("preCheck") ? "pre" : "post"} state={state} send={send} />;
  } else if (state.matches("briefing")) {
    screen = <Briefing view={v} waiting={watch.matches("lobby")} onStart={() => send({ type: "START" })} />;
  } else if (state.matches({ investigating: "chat" })) {
    screen = <Chat key={`chat-${state.context.suspectId}`} state={state} send={send} />;
  } else if (state.matches({ investigating: "gate" })) {
    screen = <Gate key={`gate-${state.context.clueId}`} state={state} send={send} />;
  } else if (state.matches("investigating")) {
    screen = <Hub state={state} send={send} />;
  } else if (state.matches("accusing")) {
    screen = <Accuse state={state} send={send} />;
  } else if (state.matches("result")) {
    screen = <Result view={v} onContinue={() => send({ type: "CONTINUE" })} />;
  } else {
    screen = <Debrief view={v} />;
  }

  const investigating = v.stage === "investigating";
  // The case room uses the whole desk on a laptop; reading screens keep a short line.
  const wide = state.matches("investigating") && !state.matches({ investigating: "chat" }) && !state.matches({ investigating: "gate" });
  const width = cn("mx-auto w-full max-w-xl", wide ? "lg:max-w-5xl" : "lg:max-w-2xl");

  return (
    <div className="flex min-h-dvh flex-col">
      {/* On phones the logo row scrolls away and the case row stays. On a laptop they share one row. */}
      <header className="sticky -top-12 z-30 border-b border-hairline bg-bg short:static lg:top-0">
        <div className={cn(width, "flex flex-wrap items-center justify-between gap-x-4 px-4 pb-2.5 lg:flex-nowrap lg:py-2.5")}>
          <div className="flex h-12 w-full items-center justify-between gap-2 lg:h-auto lg:w-auto">
            <HomeLink />
            <HistoryNav className="-mr-3 lg:mr-0" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg leading-tight font-extrabold">{v.case.title}</p>
            <p className="truncate text-sm text-fg-muted">
              {t("header.caseNo", { n: String(v.session.caseNumber).padStart(3, "0") })} · {v.team.name}
            </p>
          </div>
          {investigating && (
            <div className="flex shrink-0 flex-col items-end text-sm">
              <span className="font-semibold tabular-nums">
                <Timer endsAt={v.session.timerEndsAt} pausedAt={v.session.pausedAt} />
              </span>
              <span className="text-fg-muted">{t("header.questionsLeft", { n: v.questionsLeft })}</span>
            </div>
          )}
        </div>
        {/* The question budget, one segment each. The words above carry the number. */}
        {investigating && (
          <div aria-hidden="true" className={cn(width, "flex gap-1 px-4 pb-2")}>
            {Array.from({ length: v.session.maxQuestions }, (_, i) => (
              <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i < v.questionsLeft ? "bg-accent" : "bg-hairline-strong")} />
            ))}
          </div>
        )}
      </header>

      {!online && (
        <p role="status" className="border-b border-hairline bg-inverse px-4 py-2 text-center text-[0.9375rem] text-inverse-fg">
          {t("offlineBanner")}
        </p>
      )}

      <div role="status" aria-live="polite">
        {watch.context.newHint && (
          <m.div
            className="flex items-start gap-3 border-b border-brand/30 bg-accent-soft px-4 py-3"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="min-w-0 flex-1">
              <MonoLabel className="text-accent">{t("teacherHint.label")}</MonoLabel>
              <p className="mt-0.5 leading-snug">{watch.context.newHint}</p>
            </div>
            <button type="button" onClick={() => sendWatch({ type: "DISMISS_HINT" })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
              {t("dismiss")}
            </button>
          </m.div>
        )}
      </div>

      <main id="main" className={cn(width, "flex flex-1 flex-col px-4 pt-5 lg:pt-8")} inert={paused || undefined}>
        {screen}
      </main>

      <AnimatePresence>
      {paused && (
        <m.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="paused-title"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-stage px-6 text-center text-stage-fg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.25 } }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
        >
          <span aria-hidden="true" className="mb-2 flex gap-1.5">
            <span className="h-8 w-2.5 rounded-full bg-stage-fg" />
            <span className="h-8 w-2.5 rounded-full bg-stage-fg" />
          </span>
          <h1 id="paused-title" ref={pausedRef} tabIndex={-1} className="text-h1 font-extrabold outline-none">
            {t("paused.title")}
          </h1>
          <p className="max-w-sm text-lead text-stage-muted">{t("paused.body")}</p>
        </m.div>
      )}
      </AnimatePresence>
    </div>
  );
}
