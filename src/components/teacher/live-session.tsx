"use client";

import { useMachine } from "@xstate/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { fromPromise } from "xstate";
import { controlSessionAction, pushHintAction, writeReportAction } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Timer } from "@/components/play/timer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, Meta, MonoLabel, Stamp } from "@/components/ui/case-primitives";
import { Textarea } from "@/components/ui/input";
import { type ControlAction, teacherSessionMachine } from "@/lib/machines/teacher-session";
import type { LiveSnapshot, LiveTeam } from "@/lib/teacher/types";
import { caseNumber, cn } from "@/lib/utils";
import { Empty, StatusStamp, TeacherNote } from "./ui";

/** How often the live page asks for fresh team status. */
const POLL_MS = 3000;

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

const machine = teacherSessionMachine.provide({
  actors: {
    control: fromPromise(({ input }: { input: { sessionId: string; action: ControlAction } }) => controlSessionAction(input.sessionId, input.action)),
    writeReport: fromPromise(({ input }: { input: { sessionId: string } }) => writeReportAction(input.sessionId)),
    pushHint: fromPromise(({ input }: { input: { sessionId: string; text: string } }) => pushHintAction(input.sessionId, input.text)),
  },
});

/** The teacher's live view: join code, controls, team cards, hints. Every part follows the session machine. */
export function LiveSession({ initial, suggested, playUrl, projector }: { initial: LiveSnapshot; suggested: string[]; playUrl: string; projector: boolean }) {
  const t = useTranslations("teacher.live");
  const [state, send] = useMachine(machine, { input: { snapshot: initial } });
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const { snapshot: s, error, stale, hintDraft, hintError, hintSentTo } = state.context;
  type ControlState = "lobby" | "live" | "paused" | "confirmingEnd" | "sending" | "ended" | "writingReport" | "reportReady";
  const c = (v: ControlState) => state.matches({ control: v });
  const done = c("reportReady");

  // Poll while the tab is visible. A failed poll keeps the last snapshot and says so.
  useEffect(() => {
    if (done) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== "visible") return;
      if (!navigator.onLine) return send({ type: "POLL_FAILED" });
      busy = true;
      try {
        const res = await fetch(`/api/teacher/sessions/${s.session.id}/live`, { cache: "no-store" });
        const json = (await res.json()) as { ok: true; snapshot: LiveSnapshot } | { ok: false };
        send(json.ok ? { type: "SNAPSHOT", snapshot: json.snapshot } : { type: "POLL_FAILED" });
      } catch {
        send({ type: "POLL_FAILED" });
      } finally {
        busy = false;
      }
    };
    const id = setInterval(tick, POLL_MS);
    return () => clearInterval(id);
  }, [done, s.session.id, send]);

  const helpCount = s.teams.filter((tm) => tm.stuck || tm.flags.wellbeing > 0).length;
  const sortedTeams = useMemo(
    () => [...s.teams].sort((a, b) => b.flags.wellbeing - a.flags.wellbeing || Number(Boolean(b.stuck)) - Number(Boolean(a.stuck)) || a.name.localeCompare(b.name)),
    [s.teams],
  );
  const busy = c("sending") || c("writingReport");

  if (projector) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-ink px-6 text-center text-paper">
        <Meta parts={[`No. ${caseNumber(s.caseInfo.number)}`, s.caseInfo.title, s.klass.name]} className="text-paper/70" />
        <p className="text-h3">{t("joinAt", { url: playUrl })}</p>
        <p className="font-mono text-[clamp(4rem,14vw,12rem)] font-extrabold leading-none tracking-[0.18em]" aria-label={s.klass.joinCode.split("").join(" ")}>
          {s.klass.joinCode}
        </p>
        <p className="text-lead" aria-live="polite">
          {t("teamsCount", { n: s.teams.length })}
        </p>
        <Link href={`/teacher/sessions/${s.session.id}`} className={buttonVariants({ variant: "secondary", size: "lg" })}>
          {t("closeProjector")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {(!online || stale) && (
        <p role="status" className="rounded-[12px] border border-hairline bg-inverse px-4 py-2 text-inverse-fg">
          {t("offline")}
        </p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-6">
        <div className="min-w-0">
          <Meta parts={[t("eyebrow"), `No. ${caseNumber(s.caseInfo.number)}`, s.klass.name, s.caseInfo.concept]} />
          <h1 className="mt-2 text-h2 font-extrabold">{s.caseInfo.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2" aria-live="polite">
            <StatusStamp status={s.session.status} />
            <MonoLabel className="text-fg">
              {s.session.timerEndsAt && (s.session.status === "live" || s.session.status === "paused") && (
                <>
                  <span className="tabular-nums">
                    <Timer endsAt={s.session.timerEndsAt} pausedAt={s.session.pausedAt} />
                  </span>
                  <span aria-hidden="true"> · </span>
                </>
              )}
              {t("teamsCount", { n: s.teams.length })}
              {helpCount > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-bold text-accent">{t("needYou", { n: helpCount })}</span>
                </>
              )}
            </MonoLabel>
          </div>
        </div>

        <Card className="flex w-full flex-wrap items-center gap-4 p-4 sm:w-auto">
          <div>
            <MonoLabel>{t("joinAt", { url: playUrl })}</MonoLabel>
            <p className="font-mono text-4xl font-extrabold tracking-[0.18em]">{s.klass.joinCode}</p>
          </div>
          {!done && !c("ended") && (
            <Link href={`/teacher/sessions/${s.session.id}?view=projector`} className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "whitespace-nowrap")}>
              {t("projector")}
            </Link>
          )}
        </Card>
      </div>

      <section aria-labelledby="controls-title" className="flex flex-col gap-3">
        <h2 id="controls-title" className="sr-only">
          {t("controlsTitle")}
        </h2>
        {c("confirmingEnd") ? (
          <div role="alertdialog" aria-labelledby="end-title" aria-describedby="end-body" className="flex flex-col gap-3 rounded-[var(--radius-card)] border-2 border-fg p-5">
            <h3 id="end-title" className="text-lg font-extrabold">
              {t("confirmTitle")}
            </h3>
            <p id="end-body" className="text-fg-muted">
              {t("confirmBody")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => send({ type: "CONFIRM" })} autoFocus>
                {t("confirmEnd")}
              </Button>
              <Button variant="secondary" onClick={() => send({ type: "CANCEL" })}>
                {t("keepPlaying")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {c("lobby") && (
              <Button size="lg" onClick={() => send({ type: "START" })}>
                {t("start")}
              </Button>
            )}
            {c("live") && (
              <Button size="lg" onClick={() => send({ type: "PAUSE" })}>
                {t("pause")}
              </Button>
            )}
            {c("paused") && (
              <Button size="lg" onClick={() => send({ type: "RESUME" })}>
                {t("resume")}
              </Button>
            )}
            {(c("lobby") || c("live") || c("paused")) && (
              <Button variant="secondary" size="lg" onClick={() => send({ type: "END" })}>
                {t("end")}
              </Button>
            )}
            {c("ended") && (
              <Button size="lg" onClick={() => send({ type: "WRITE_REPORT" })}>
                {t("writeReport")}
              </Button>
            )}
            {(c("ended") || done) && (
              <Link href={`/teacher/sessions/${s.session.id}/report`} className={buttonVariants({ variant: done ? "primary" : "secondary", size: "lg" })}>
                {t("openReport")}
              </Link>
            )}
            {busy && (
              <span role="status" className="inline-flex items-center gap-2 text-fg-muted">
                <Spinner /> {c("writingReport") ? t("writing") : t("saving")}
              </span>
            )}
          </div>
        )}
        <p className="text-fg-muted">
          {c("lobby") ? t("lobbyNote") : c("paused") ? t("pausedNote") : c("ended") ? t("endedNote") : done ? t("doneNote") : t("liveNote")}
        </p>
        <TeacherNote code={error} />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="teams-title" className="flex flex-col gap-4">
          <h2 id="teams-title" className="text-h3 font-extrabold">
            {t("teamsTitle")}
          </h2>
          {s.teams.length === 0 ? (
            <Empty>{t("emptyTeams", { code: s.klass.joinCode })}</Empty>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {sortedTeams.map((tm) => (
                <TeamCard key={tm.id} team={tm} maxQuestions={s.session.settings.max_questions} gated={s.caseInfo.gatedClues} />
              ))}
            </ul>
          )}
        </section>

        <aside aria-labelledby="hint-title" className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
          <h2 id="hint-title" className="text-h3 font-extrabold">
            {t("hintTitle")}
          </h2>
          {done || c("ended") ? (
            <p className="text-fg-muted">{t("hintClosed")}</p>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                send({ type: "PUSH_HINT" });
              }}
            >
              <label htmlFor="hint-text" className="font-semibold">
                {t("hintLabel")}
              </label>
              <Textarea
                id="hint-text"
                value={hintDraft}
                maxLength={200}
                onChange={(e) => send({ type: "HINT_TEXT", text: e.target.value })}
                placeholder={t("hintPlaceholder")}
                aria-describedby="hint-count"
              />
              <MonoLabel id="hint-count">{t("hintCount", { n: hintDraft.length })}</MonoLabel>
              <Button type="submit" disabled={!hintDraft.trim() || state.matches({ hint: "sending" })}>
                {state.matches({ hint: "sending" }) && <Spinner />}
                {state.matches({ hint: "sending" }) ? t("hintSending") : t("hintSend")}
              </Button>
              <div aria-live="polite">{state.matches({ hint: "sent" }) && <p className="font-semibold">{t("hintSent", { n: hintSentTo ?? 0 })}</p>}</div>
              <TeacherNote code={hintError} />
              {suggested.length > 0 && (
                <div className="flex flex-col gap-2">
                  <MonoLabel>{t("suggested")}</MonoLabel>
                  {suggested.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => send({ type: "HINT_TEXT", text: h })}
                      className="min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface px-3 py-2 text-left text-[0.9375rem] leading-snug hover:bg-panel"
                    >
                      {h}
                    </button>
                  ))}
                </div>
              )}
            </form>
          )}
          {s.teacherHints.length > 0 && (
            <div className="flex flex-col gap-2">
              <MonoLabel>{t("sentHints")}</MonoLabel>
              <ol className="flex flex-col gap-1.5 text-[0.9375rem]">
                {s.teacherHints.map((h, i) => (
                  <li key={i} className="border-l-2 border-fg pl-3">
                    {h}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function TeamCard({ team: tm, maxQuestions, gated }: { team: LiveTeam; maxQuestions: number; gated: number }) {
  const t = useTranslations("teacher.live");
  const alert = tm.flags.wellbeing > 0;
  return (
    <li>
      <Card className={cn("flex h-full flex-col gap-3 p-4", (alert || tm.stuck) && "border-2 border-accent")}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-extrabold">{tm.name}</h3>
            <p className="truncate text-sm text-fg-muted">{tm.members.join(" · ")}</p>
          </div>
          {tm.caught ? (
            <Stamp tone="accent" className="text-xs">
              {t("caught")}
            </Stamp>
          ) : (
            <MonoLabel className="shrink-0 text-fg">{t(`phase.${tm.phase}`)}</MonoLabel>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          <dt className="text-fg-muted">{t("questions")}</dt>
          <dd className="text-right tabular-nums">
            {tm.questionsUsed} / {maxQuestions}
          </dd>
          <dt className="text-fg-muted">{t("clues")}</dt>
          <dd className="text-right tabular-nums">
            {tm.cluesOpened} / {gated}
          </dd>
          <dt className="text-fg-muted">{t("hints")}</dt>
          <dd className="text-right tabular-nums">{tm.hintsUsed}</dd>
          <dt className="text-fg-muted">{t("accusations")}</dt>
          <dd className="text-right tabular-nums">{tm.accusations}</dd>
        </dl>
        {alert && <p className="text-sm font-bold text-accent">{t("wellbeing", { n: tm.flags.wellbeing })}</p>}
        {tm.stuck && (
          <p className="text-sm">
            <span className="font-bold text-accent">{t("needsHelpLabel")} · </span>
            {t(`needsHelp.${tm.stuck}`)}
          </p>
        )}
        {tm.flags.blocked > 0 && <MonoLabel>{t("blocked", { n: tm.flags.blocked })}</MonoLabel>}
      </Card>
    </li>
  );
}
