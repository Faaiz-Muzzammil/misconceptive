"use client";

import { useMachine } from "@xstate/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { fromPromise } from "xstate";
import { generateDraftAction } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "@/components/ui/case-primitives";
import type { SettingHint } from "@/lib/case/schema";
import type { Grade } from "@/lib/domain";
import { authoringMachine, type GenerateOutput } from "@/lib/machines/authoring";
import { useStepNav } from "@/lib/nav/history";
import type { ActionResult } from "@/lib/teacher/types";
import { cn } from "@/lib/utils";
import { AuditPanel } from "./audit-panel";
import { TeacherNote } from "./ui";

interface TopicOption {
  id: string;
  concept: string;
  unit: string;
  grade: Grade;
}
interface BankOption {
  id: string;
  topicId: string;
  wrong: string;
  right: string;
  why: string;
}

const SETTINGS: SettingHint[] = ["school", "bazaar", "village", "home"];

const machine = authoringMachine.provide({
  actors: {
    generate: fromPromise<ActionResult<GenerateOutput>, { misconceptionId: string; grade: Grade; setting: SettingHint }>(({ input }) => generateDraftAction(input)),
  },
});

/** An idea from the link skips the topic step. An unknown id starts from the beginning. */
function startFrom(topics: TopicOption[], bank: BankOption[], ideaId?: string) {
  const idea = bank.find((m) => m.id === ideaId);
  const topic = topics.find((tp) => tp.id === idea?.topicId);
  return idea && topic ? { topicId: topic.id, misconceptionId: idea.id, grade: topic.grade } : {};
}

/** Authoring machine, first half: topic → misconception → generating. The draft opens on its own page. */
export function NewCaseFlow({ topics, bank, initialIdeaId }: { topics: TopicOption[]; bank: BankOption[]; initialIdeaId?: string }) {
  const t = useTranslations("teacher.builder");
  const router = useRouter();
  const [state, send] = useMachine(machine, { input: startFrom(topics, bank, initialIdeaId) });
  const ctx = state.context;

  useEffect(() => {
    if (state.matches("generated") && ctx.createdId) router.push(`/teacher/cases/${ctx.createdId}`);
  }, [state, ctx.createdId, router]);

  const writing = state.matches("generating") || state.matches("generated");
  useStepNav({
    back: writing ? null : state.matches("choose_topic") ? undefined : () => send({ type: "BACK" }),
    forward: state.matches("choose_topic") ? (ctx.topicId ? () => send({ type: "FORWARD" }) : undefined) : null,
  });

  const step = state.matches("choose_topic") ? 1 : state.matches("choose_misconception") ? 2 : 3;
  const options = bank.filter((m) => m.topicId === ctx.topicId);
  const topic = topics.find((tp) => tp.id === ctx.topicId);

  return (
    <div className="flex flex-col gap-6">
      <ol className="flex flex-wrap gap-x-6 gap-y-1" aria-label={t("steps")}>
        {[t("stepTopic"), t("stepIdea"), t("stepWrite")].map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? "step" : undefined} className={cn("font-mono text-label uppercase tracking-[0.06em]", step === i + 1 ? "font-bold text-fg underline underline-offset-4" : "text-fg-muted")}>
            {i + 1} · {label}
          </li>
        ))}
      </ol>

      {state.matches("choose_topic") && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-h3 font-extrabold">{t("pickTopic")}</legend>
          <ul className="grid gap-2 sm:grid-cols-2">
            {topics.map((tp) => (
              <li key={tp.id}>
                <button
                  type="button"
                  onClick={() => send({ type: "TOPIC", topicId: tp.id, grade: tp.grade })}
                  className="flex min-h-14 w-full flex-col items-start rounded-[var(--radius-card)] border border-hairline bg-surface px-4 py-3 text-left hover:bg-panel"
                >
                  <span className="font-semibold">{tp.concept}</span>
                  <MonoLabel>
                    {t("gradeN", { grade: tp.grade })} · {tp.unit}
                  </MonoLabel>
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {(state.matches("choose_misconception") || state.matches("generating")) && (
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            send({ type: "GENERATE" });
          }}
        >
          <fieldset className="flex flex-col gap-2" disabled={state.matches("generating")}>
            <legend className="mb-2 text-h3 font-extrabold">{t("pickIdea", { topic: topic?.concept ?? "" })}</legend>
            {options.length === 0 && <p className="text-fg-muted">{t("noIdeas")}</p>}
            {options.map((m) => (
              <label key={m.id} className={cn("flex cursor-pointer gap-3 rounded-[var(--radius-card)] border bg-surface p-4", ctx.misconceptionId === m.id ? "border-2 border-fg" : "border-hairline")}>
                <input type="radio" name="misconception" value={m.id} checked={ctx.misconceptionId === m.id} onChange={() => send({ type: "MISCONCEPTION", misconceptionId: m.id })} className="mt-1 size-5 shrink-0 accent-[var(--fg)]" />
                <span className="flex flex-col gap-1">
                  <span className="font-semibold">“{m.wrong}”</span>
                  <span className="text-sm text-fg-muted">
                    {t("whyBelieve")} {m.why}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset className="flex flex-col gap-2" disabled={state.matches("generating")}>
            <legend className="mb-1 font-semibold">{t("setting")}</legend>
            <div className="flex flex-wrap gap-2">
              {SETTINGS.map((s) => (
                <label key={s} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4", ctx.setting === s ? "border-fg font-semibold" : "border-hairline")}>
                  <input type="radio" name="setting" value={s} checked={ctx.setting === s} onChange={() => send({ type: "SETTING", setting: s })} className="size-4 accent-[var(--fg)]" />
                  {t(`settings.${s}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <TeacherNote code={ctx.error} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={!ctx.misconceptionId || state.matches("generating")}>
              {state.matches("generating") && <Spinner />}
              {state.matches("generating") ? t("generating") : t("generate")}
            </Button>
            {state.matches("choose_misconception") && (
              <Button variant="ghost" onClick={() => send({ type: "BACK" })}>
                {t("back")}
              </Button>
            )}
          </div>
          {state.matches("generating") && (
            <p role="status" className="text-fg-muted">
              {t("generatingNote")}
            </p>
          )}
        </form>
      )}

      {state.matches("generate_failed") && ctx.failedAudit && (
        <div className="flex flex-col gap-4">
          <h2 className="text-h3 font-extrabold">{t("failedTitle")}</h2>
          <p className="text-fg-muted">{t("failedBody")}</p>
          <AuditPanel audit={ctx.failedAudit} fresh />
          <div className="flex gap-2">
            <Button onClick={() => send({ type: "GENERATE" })}>{t("tryAgain")}</Button>
            <Button variant="ghost" onClick={() => send({ type: "BACK" })}>
              {t("back")}
            </Button>
          </div>
        </div>
      )}

      {state.matches("generated") && (
        <p role="status" className="inline-flex items-center gap-2">
          <Spinner /> {t("opening")}
        </p>
      )}
    </div>
  );
}
