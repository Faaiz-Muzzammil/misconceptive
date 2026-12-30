import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HomeLink } from "@/components/brand/home-link";
import { buttonVariants } from "@/components/ui/button";
import { Meta, Stamp } from "@/components/ui/case-primitives";

/** Placeholder for routes that arrive in later phases. */
export async function ComingSoon({ which }: { which: "play" | "teacher" }) {
  const t = await getTranslations("site.soon");
  const tc = await getTranslations("common");
  return (
    <main data-accent="red" className="dark flex min-h-dvh flex-col bg-bg text-fg">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-5 py-16">
        <HomeLink />
        <Meta parts={[tc("caseFile"), tc("caseNumber", { number: which === "play" ? "001" : "000" })]} />
        <div className="flex flex-wrap items-start justify-between gap-6">
          <h1 className="max-w-xl text-h1">{t(which === "play" ? "playTitle" : "teacherTitle")}</h1>
          <Stamp tone="accent" className="text-base">
            {tc("locked")}
          </Stamp>
        </div>
        <p className="max-w-xl text-lead text-fg-muted">{t(which === "play" ? "playBody" : "teacherBody")}</p>
        <Link href="/#twist" className={buttonVariants({ variant: "secondary", size: "lg" }) + " self-start"}>
          {t("back")}
        </Link>
      </div>
    </main>
  );
}
