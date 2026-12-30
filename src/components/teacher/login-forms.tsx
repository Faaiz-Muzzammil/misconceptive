"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { googleSignInAction, sendMagicLinkAction, type SignInState } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "./ui";

/** Magic link by email, or Google. Both land on /auth/callback. */
export function LoginForms({ next }: { next: string }) {
  const t = useTranslations("teacher.login");
  const [state, send, pending] = useActionState<SignInState, FormData>(sendMagicLinkAction, { status: "idle" });

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-[12px] border border-hairline bg-panel px-4 py-3">
        {t("sent")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={send} className="flex flex-col gap-3" noValidate>
        <input type="hidden" name="next" value={next} />
        <Field label={t("email")} error={state.status === "error" && state.code ? t(`errors.${state.code}`) : undefined}>
          {({ id, describedBy }) => (
            <Input id={id} name="email" type="email" autoComplete="email" inputMode="email" required placeholder={t("emailPlaceholder")} aria-describedby={describedBy} aria-invalid={state.status === "error" || undefined} />
          )}
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner />}
          {pending ? t("sending") : t("send")}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-fg-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        <span className="font-mono text-label uppercase">{t("or")}</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>
      <form action={googleSignInAction}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="secondary" size="lg" className="w-full">
          {t("google")}
        </Button>
      </form>
    </div>
  );
}
