import { getTranslations } from "next-intl/server";
import { HomeLink } from "@/components/brand/home-link";
import { HistoryNav } from "@/components/nav/history-nav";

/** An address that does not exist. The logo and Back both lead out. */
export default async function NotFound() {
  const t = await getTranslations("common.notFound");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-10 px-4 pt-3 pb-10 text-fg">
      <div className="flex items-center justify-between gap-2">
        <HomeLink />
        <HistoryNav />
      </div>
      <div>
        <h1 className="text-h1">{t("title")}</h1>
        <p className="mt-3 text-lead text-fg-muted">{t("body")}</p>
      </div>
    </main>
  );
}
