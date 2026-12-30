"use client";

import { useTranslations } from "next-intl";
import { HomeLink } from "@/components/brand/home-link";
import { HistoryNav } from "@/components/nav/history-nav";
import { buttonVariants } from "@/components/ui/button";

/** Any unexpected error on a student page: a calm message and a retry. */
export default function PlayError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("play");
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pt-3 pb-10">
      <header className="flex items-center justify-between gap-2">
        <HomeLink />
        <HistoryNav />
      </header>
      <div role="alert" className="flex flex-1 flex-col justify-center gap-5">
        <h1 className="text-h2">{t("errors.server")}</h1>
        <button type="button" onClick={reset} className={buttonVariants({ size: "lg" })}>
          {t("chat.retry")}
        </button>
      </div>
    </div>
  );
}
