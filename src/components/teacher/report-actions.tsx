"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { overrideGradeAction, writeReportAction } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RubricScores } from "@/lib/game/scoring";
import type { TeacherErrorCode } from "@/lib/teacher/types";
import { Check, Field, Select, TeacherNote } from "./ui";

/** CSV download and print to PDF. Printing opens every team's details first so nothing is hidden on paper. */
export function ReportToolbar({ csvHref }: { csvHref: string }) {
  const t = useTranslations("teacher.report");
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <a href={csvHref} download className={buttonVariants({ variant: "secondary", size: "sm" })}>
        {t("csv")}
      </a>
      <Button
        size="sm"
        onClick={() => {
          document.querySelectorAll("main details").forEach((d) => d.setAttribute("open", ""));
          window.print();
        }}
      >
        {t("pdf")}
      </Button>
    </div>
  );
}

type State = { status: "idle" } | { status: "error"; code: TeacherErrorCode };

export function WriteReportButton({ sessionId }: { sessionId: string }) {
  const t = useTranslations("teacher.report");
  const router = useRouter();
  const [state, run, pending] = useActionState<State>(async () => {
    if (!navigator.onLine) return { status: "error", code: "offline" };
    const res = await writeReportAction(sessionId);
    if (!res.ok) return { status: "error", code: res.code };
    router.refresh();
    return { status: "idle" };
  }, { status: "idle" });
  return (
    <form action={run} className="flex flex-col gap-3">
      <Button type="submit" disabled={pending} className="self-start print:hidden">
        {pending && <Spinner />}
        {pending ? t("writing") : t("write")}
      </Button>
      <TeacherNote code={state.status === "error" ? state.code : null} />
    </form>
  );
}

/** The teacher's grade replaces the AI's everywhere in the report and the CSV. The AI grade stays visible. */
export function OverrideForm({
  sessionId,
  accusationId,
  scores,
  caught,
  note,
  overridden,
}: {
  sessionId: string;
  accusationId: string;
  scores: RubricScores;
  caught: boolean;
  note: string;
  overridden: boolean;
}) {
  const t = useTranslations("teacher.report");
  const router = useRouter();
  const [state, run, pending] = useActionState<State | { status: "saved" }, FormData>(async (_prev, form) => {
    if (!navigator.onLine) return { status: "error", code: "offline" };
    const reset = form.get("intent") === "reset";
    const band = (k: string) => Number(form.get(k)) as 0 | 1 | 2;
    const res = await overrideGradeAction(
      sessionId,
      accusationId,
      reset ? null : { scores: { clue: band("clue"), concept: band("concept"), conclusion: band("conclusion") }, misconception_caught: form.get("caught") === "on", note: String(form.get("note") ?? "") },
    );
    if (!res.ok) return { status: "error", code: res.code };
    router.refresh();
    return { status: "saved" };
  }, { status: "idle" });

  return (
    <form action={run} className="flex flex-col gap-3 rounded-[12px] border border-hairline p-4 print:hidden">
      <p className="font-semibold">{t("overrideTitle")}</p>
      <div className="grid grid-cols-3 gap-3">
        {(["clue", "concept", "conclusion"] as const).map((k) => (
          <Field key={k} label={t(`band.${k}`)}>
            {({ id }) => (
              <Select id={id} name={k} defaultValue={String(scores[k])}>
                {[0, 1, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ))}
      </div>
      <Check name="caught" label={t("caughtCheck")} defaultChecked={caught} />
      <Field label={t("note")}>{({ id }) => <Input id={id} name="note" maxLength={200} defaultValue={note} placeholder={t("notePlaceholder")} />}</Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" name="intent" value="save" disabled={pending}>
          {pending && <Spinner />}
          {t("saveGrade")}
        </Button>
        {overridden && (
          <Button type="submit" size="sm" variant="ghost" name="intent" value="reset" disabled={pending}>
            {t("useAiGrade")}
          </Button>
        )}
        <span aria-live="polite" className="text-sm">
          {state.status === "saved" && t("gradeSaved")}
        </span>
      </div>
      <TeacherNote code={state.status === "error" ? state.code : null} />
    </form>
  );
}
