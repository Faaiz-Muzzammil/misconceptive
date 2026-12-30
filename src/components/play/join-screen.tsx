"use client";

import { useMachine } from "@xstate/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { HomeLink } from "@/components/brand/home-link";
import { HistoryNav } from "@/components/nav/history-nav";
import { Portrait } from "@/components/suspects/portrait";
import { WatchfulEyes } from "@/components/suspects/watchful-eyes";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canJoin, joinMachine } from "@/lib/machines/join";
import { useStepNav } from "@/lib/nav/history";
import { cn } from "@/lib/utils";
import { ErrorNote, Screen, ScreenTitle, Spinner } from "./shared";

/**
 * Join as a team (class code, team name, up to three names with roles), or
 * rejoin with a resume code. All UI comes from the join machine's state.
 */
export function JoinScreen({ initialCode }: { initialCode?: string }) {
  const t = useTranslations("play");
  const router = useRouter();
  const [state, send] = useMachine(joinMachine, { input: { code: initialCode } });
  const c = state.context;
  const submitting = state.matches({ newTeam: "submitting" }) || state.matches({ rejoin: "submitting" });

  useEffect(() => {
    if (state.matches("joined")) router.replace("/play/case");
  }, [state, router]);

  // Rejoining is one step on from joining, on the same address.
  const rejoining = state.matches("rejoin");
  useStepNav({ back: submitting ? null : rejoining ? () => send({ type: "TO_NEW" }) : undefined, forward: submitting || rejoining ? null : undefined });

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 px-4 pt-3 pb-10 lg:max-w-5xl lg:gap-10">
      <header className="flex items-center justify-between">
        <HomeLink />
        <HistoryNav />
      </header>

      {state.matches("rejoin") || (state.matches("joined") && c.resumeCode) ? (
        <Screen key="rejoin" className="w-full max-w-xl">
          <div>
            <ScreenTitle className="text-h1">{t("join.rejoinTitle")}</ScreenTitle>
            <p className="mt-3 text-lead text-fg-muted">{t("join.rejoinLede")}</p>
          </div>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              send({ type: "SUBMIT" });
            }}
          >
            <Field id="resume" label={t("join.resumeCode")}>
              <Input
                id="resume"
                value={c.resumeCode}
                onChange={(e) => send({ type: "SET_RESUME", value: e.target.value })}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                className="font-mono text-lg tracking-[0.3em] uppercase"
                maxLength={6}
              />
            </Field>
            <ErrorNote code={c.error} />
            <button type="submit" disabled={submitting || c.resumeCode.length !== 6} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
              {submitting ? (
                <>
                  <Spinner /> {t("join.rejoining")}
                </>
              ) : (
                t("join.rejoinSubmit")
              )}
            </button>
          </form>
          <button type="button" onClick={() => send({ type: "TO_NEW" })} className={cn(buttonVariants({ variant: "ghost" }), "self-start")}>
            {t("join.newLink")}
          </button>
        </Screen>
      ) : (
        <Screen key="new" className="gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-16">
          <div className="flex flex-col gap-7">
          <div>
            <ScreenTitle className="text-h1">{t("join.title")}</ScreenTitle>
            <p className="mt-3 text-lead text-fg-muted">{t("join.lede")}</p>
          </div>
          <form
            className="flex flex-col gap-6"
            onSubmit={(e) => {
              e.preventDefault();
              send({ type: "SUBMIT" });
            }}
          >
            <Field id="code" label={t("join.code")} hint={t("join.codeHint")}>
              <Input
                id="code"
                value={c.code}
                onChange={(e) => send({ type: "SET_CODE", value: e.target.value })}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="min-h-16 rounded-[16px] font-mono text-3xl font-bold tracking-[0.3em] uppercase"
                maxLength={6}
                aria-describedby="code-hint"
              />
            </Field>

            <Field id="team" label={t("join.teamName")}>
              <Input
                id="team"
                value={c.teamName}
                onChange={(e) => send({ type: "SET_NAME", value: e.target.value })}
                placeholder={t("join.teamNamePlaceholder")}
                autoComplete="off"
                maxLength={40}
              />
            </Field>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 font-semibold">{t("join.members")}</legend>
              {([0, 1, 2] as const).map((i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
                  <div className="min-w-0">
                    <label htmlFor={`nick-${i}`} className="sr-only">
                      {t("join.nickname", { n: i + 1 })}
                    </label>
                    <Input
                      id={`nick-${i}`}
                      value={c.nicknames[i]}
                      onChange={(e) => send({ type: "SET_NICKNAME", index: i, value: e.target.value })}
                      placeholder={`${t("join.nickname", { n: i + 1 })} · ${t("join.nicknamePlaceholder")}`}
                      autoComplete="off"
                      maxLength={20}
                      aria-describedby={`role-${i}`}
                    />
                  </div>
                  <p id={`role-${i}`} className="contents text-sm">
                    <span className="inline-flex min-h-8 w-24 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">{t(`roles.${c.roles[i]}`)}</span>
                    <span className="col-span-2 text-sm text-fg-muted">{t(`roleJobs.${c.roles[i]}`)}</span>
                  </p>
                </div>
              ))}
              <button type="button" onClick={() => send({ type: "ROTATE_ROLES" })} className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "self-start")}>
                {t("join.rotate")} <span aria-hidden="true">↻</span>
              </button>
            </fieldset>

            <ErrorNote code={c.error} />
            {!canJoin(c) && <p className="text-[0.9375rem] text-fg-muted">{t("join.needs")}</p>}
            <button type="submit" disabled={submitting || !canJoin(c)} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
              {submitting ? (
                <>
                  <Spinner /> {t("join.submitting")}
                </>
              ) : (
                <>
                  {t("join.submit")} <span aria-hidden="true" data-arrow>→</span>
                </>
              )}
            </button>
          </form>

          <button type="button" onClick={() => send({ type: "TO_REJOIN" })} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
            {t("join.rejoinLink")}
          </button>
          </div>

          <section aria-labelledby="code-help-title" className="overflow-hidden rounded-[24px] bg-brand text-brand-fg">
            <WatchfulEyes className="mx-auto grid max-w-80 grid-cols-3 items-end px-4 pt-5">
              <Portrait look="A" />
              <Portrait look="B" />
              <Portrait look="C" />
            </WatchfulEyes>
            <div className="flex flex-col gap-3 bg-badge p-5 text-badge-fg">
              <h2 id="code-help-title" className="text-h3">
                {t("join.codeHelpTitle")}
              </h2>
              <p>{t("join.codeHelpBody")}</p>
            </div>
          </section>
        </Screen>
      )}
    </div>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-[0.9375rem] text-fg-muted">
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}
