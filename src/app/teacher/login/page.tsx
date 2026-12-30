import { getTranslations } from "next-intl/server";
import { HomeLink } from "@/components/brand/home-link";
import { HistoryNav } from "@/components/nav/history-nav";
import { LoginForms } from "@/components/teacher/login-forms";
import { Card, Meta } from "@/components/ui/case-primitives";
import { currentTeacher, safeNext } from "@/lib/teacher/auth";
import { redirect } from "next/navigation";

export default async function TeacherLogin({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const t = await getTranslations("teacher.login");
  const sp = await searchParams;
  const next = safeNext(sp.next);
  // With no Supabase project there is nothing to sign in to, so currentTeacher() is always set.
  if (await currentTeacher()) redirect(next);

  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center justify-between gap-2">
        <HomeLink />
        <HistoryNav />
      </div>
      <Card file className="flex flex-col gap-5 p-6">
        <Meta parts={[t("eyebrow")]} />
        <h1 className="text-h2 font-extrabold">{t("title")}</h1>
        <p className="text-fg-muted">{t("lede")}</p>
        {sp.error && (
          <p role="alert" className="rounded-[12px] border border-accent px-4 py-3 text-[0.9375rem]">
            {t(sp.error === "google" ? "errorGoogle" : "errorLink")}
          </p>
        )}
        <LoginForms next={next} />
      </Card>
      <p className="text-sm text-fg-muted">{t("privacy")}</p>
    </main>
  );
}
