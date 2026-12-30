"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { createClassAction } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TeacherErrorCode } from "@/lib/teacher/types";
import { Field, Select, TeacherNote } from "./ui";

type State = { status: "idle" } | { status: "created"; code: string } | { status: "error"; code: TeacherErrorCode };

/** Add a class: name and grade. The class code is made on the server. */
export function NewClassForm() {
  const t = useTranslations("teacher.dashboard");
  const router = useRouter();
  const [state, submit, pending] = useActionState<State, FormData>(async (_prev, form) => {
    if (!navigator.onLine) return { status: "error", code: "offline" };
    const res = await createClassAction({ name: String(form.get("name") ?? ""), grade: Number(form.get("grade")) });
    if (!res.ok) return { status: "error", code: res.code };
    router.refresh();
    return { status: "created", code: res.data.join_code };
  }, { status: "idle" });

  return (
    <form action={submit} className="flex flex-col gap-3 rounded-[20px] bg-panel p-5" aria-labelledby="new-class-title">
      <h3 id="new-class-title" className="font-extrabold">
        {t("newClass")}
      </h3>
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <Field label={t("className")}>
          {({ id }) => <Input id={id} name="name" required maxLength={80} placeholder={t("classNamePlaceholder")} key={state.status === "created" ? state.code : "new"} />}
        </Field>
        <Field label={t("gradeLabel")}>
          {({ id }) => (
            <Select id={id} name="grade" defaultValue="7">
              {[6, 7, 8].map((g) => (
                <option key={g} value={g}>
                  {t("grade", { grade: g })}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />}
          {pending ? t("creating") : t("create")}
        </Button>
      </div>
      <div aria-live="polite">
        {state.status === "created" && <p className="font-semibold">{t("created", { code: state.code })}</p>}
      </div>
      <TeacherNote code={state.status === "error" ? state.code : null} />
    </form>
  );
}
