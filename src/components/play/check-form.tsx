"use client";

import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ActionBar, ErrorNote, Screen, ScreenTitle, Spinner } from "./shared";
import type { ScreenProps } from "./types";

/**
 * Two tier check (gap 6): for each question, an answer and a reason. The
 * same questions run before and after the case so the shift shows up.
 */
export function CheckForm({ state, send }: ScreenProps) {
  const t = useTranslations("play.check");
  const { view: v, checkAnswers, error } = state.context;
  const check = v.check;
  const submitting = state.matches({ preCheck: "submitting" }) || state.matches({ postCheck: "submitting" });
  if (!check) return null;
  const complete = check.questions.every((q) => checkAnswers[q.id]?.answer_id && checkAnswers[q.id]?.reason_id);
  const pre = check.phase === "pre";

  return (
    <Screen className="flex-1">
      <div>
        <ScreenTitle className="text-h1">{pre ? t("preTitle") : t("postTitle")}</ScreenTitle>
        <p className="mt-2 text-lead text-fg-muted">{pre ? t("preLede") : t("postLede")}</p>
      </div>

      <ol className="flex flex-col gap-6">
        {check.questions.map((q, qi) => (
          <li key={q.id} className="flex flex-col gap-4 rounded-[20px] border border-hairline bg-surface p-4 sm:p-6">
            <div>
              <p className="text-sm text-fg-muted">{t("question", { n: qi + 1, total: check.questions.length })}</p>
              <p className="mt-1 text-lead font-semibold leading-snug">{q.prompt}</p>
            </div>
            {(["answer", "reason"] as const).map((kind) => (
              <fieldset key={kind} className="flex flex-col gap-2">
                <legend className="mb-1 font-sans text-[0.9375rem] font-semibold text-accent">{kind === "answer" ? t("answerLabel") : t("reasonLabel")}</legend>
                {(kind === "answer" ? q.answers : q.reasons).map((o) => {
                  const on = checkAnswers[q.id]?.[`${kind}_id`] === o.id;
                  return (
                    <label
                      key={o.id}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] border px-3.5 py-2.5 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        on ? "border-accent bg-accent-soft" : "border-hairline hover:border-hairline-strong",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${q.id}-${kind}`}
                        checked={on}
                        onChange={() => send({ type: "CHECK_ANSWER", questionId: q.id, kind, optionId: o.id })}
                        className="sr-only"
                      />
                      <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors duration-150", on ? "border-accent" : "border-hairline-strong")}>
                        {on && <span className="size-2.5 rounded-full bg-accent" />}
                      </span>
                      <span className="leading-snug">{o.text}</span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </li>
        ))}
      </ol>

      <ErrorNote code={error} />

      <ActionBar className="flex flex-col gap-2">
        {!complete && <p className="text-[0.875rem] text-fg-muted">{t("needs")}</p>}
        <button type="button" disabled={!complete || submitting} onClick={() => send({ type: "SUBMIT" })} className={cn(buttonVariants({ variant: "brand", size: "lg" }), "w-full")}>
          {submitting ? (
            <>
              <Spinner /> {t("submitting")}
            </>
          ) : (
            t("submit")
          )}
        </button>
      </ActionBar>
    </Screen>
  );
}
