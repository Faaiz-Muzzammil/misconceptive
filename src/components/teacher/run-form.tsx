"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { startSessionAction } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Grade, SessionSettings } from "@/lib/domain";
import type { TeacherErrorCode } from "@/lib/teacher/types";
import { caseNumber } from "@/lib/utils";
import { Check, Empty, Field, Select, TeacherNote } from "./ui";

interface ClassOption {
  id: string;
  name: string;
  grade: Grade;
  activeSessionId: string | null;
}
interface CaseOption {
  id: string;
  number: number;
  title: string;
  grade: Grade;
  concept: string;
  mine: boolean;
}

type State = { status: "idle" } | { status: "error"; code: TeacherErrorCode };

export function RunForm({
  classes,
  cases,
  defaults,
  initialClassId,
  initialCaseId,
}: {
  classes: ClassOption[];
  cases: CaseOption[];
  defaults: SessionSettings;
  initialClassId?: string;
  initialCaseId?: string;
}) {
  const t = useTranslations("teacher.run");
  const router = useRouter();
  const [classId, setClassId] = useState(classes.find((k) => k.id === initialClassId)?.id ?? classes.find((k) => !k.activeSessionId)?.id ?? classes[0]?.id ?? "");
  const klass = classes.find((k) => k.id === classId);

  const [state, submit, pending] = useActionState<State, FormData>(async (_prev, form) => {
    if (!navigator.onLine) return { status: "error", code: "offline" };
    const res = await startSessionAction({
      classId: String(form.get("classId")),
      caseId: String(form.get("caseId")),
      settings: {
        timer_minutes: Number(form.get("timer_minutes")),
        max_questions: Number(form.get("max_questions")),
        max_accusations: Number(form.get("max_accusations")),
        hints_on: form.get("hints_on") === "on",
        pre_post_check_on: form.get("pre_post_check_on") === "on",
      },
    });
    if (!res.ok) return { status: "error", code: res.code };
    router.push(`/teacher/sessions/${res.data.sessionId}`);
    return { status: "idle" };
  }, { status: "idle" });

  if (classes.length === 0) {
    return (
      <Empty action={<Link href="/teacher" className={buttonVariants({ variant: "secondary", size: "sm" })}>{t("toClasses")}</Link>}>
        {t("noClasses")}
      </Empty>
    );
  }
  if (cases.length === 0) {
    return (
      <Empty action={<Link href="/teacher/cases" className={buttonVariants({ variant: "secondary", size: "sm" })}>{t("toCases")}</Link>}>
        {t("noCases")}
      </Empty>
    );
  }

  const sortedCases = [...cases].sort((a, b) => Number(b.grade === klass?.grade) - Number(a.grade === klass?.grade) || a.number - b.number);

  return (
    <form action={submit} className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("klass")}>
          {({ id }) => (
            <Select id={id} name="classId" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("caseLabel")} hint={klass ? t("caseHint", { grade: klass.grade }) : undefined}>
          {({ id, describedBy }) => (
            <Select id={id} name="caseId" defaultValue={cases.find((c) => c.id === initialCaseId)?.id} aria-describedby={describedBy}>
              {sortedCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {`No. ${caseNumber(c.number)} · ${c.title} · ${c.concept}`}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {klass?.activeSessionId && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-[12px] border border-hairline bg-panel px-4 py-3">
          <span className="flex-1">{t("busy", { name: klass.name })}</span>
          <Link href={`/teacher/sessions/${klass.activeSessionId}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            {t("openBusy")}
          </Link>
        </div>
      )}

      <fieldset className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-hairline bg-surface p-6">
        {/* Floated so the legend sits inside the card instead of on its border. */}
        <legend className="float-left mb-1 w-full text-h3 font-extrabold">{t("settings")}</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("timer")} hint={t("timerHint")}>
            {({ id, describedBy }) => <Input id={id} name="timer_minutes" type="number" min={0} max={90} defaultValue={defaults.timer_minutes} aria-describedby={describedBy} />}
          </Field>
          <Field label={t("questions")}>
            {({ id }) => <Input id={id} name="max_questions" type="number" min={3} max={30} defaultValue={defaults.max_questions} />}
          </Field>
          <Field label={t("accusations")}>
            {({ id }) => <Input id={id} name="max_accusations" type="number" min={1} max={3} defaultValue={defaults.max_accusations} />}
          </Field>
        </div>
        <Check name="hints_on" label={t("hints")} defaultChecked={defaults.hints_on} />
        <Check name="pre_post_check_on" label={t("checks")} hint={t("checksHint")} defaultChecked={defaults.pre_post_check_on} />
      </fieldset>

      <TeacherNote code={state.status === "error" ? state.code : null} />
      <Button type="submit" size="lg" disabled={pending || Boolean(klass?.activeSessionId)} className="self-start">
        {pending && <Spinner />}
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
