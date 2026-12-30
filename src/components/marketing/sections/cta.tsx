import Link from "next/link";
import { useTranslations } from "next-intl";
import { Portrait } from "@/components/suspects/portrait";
import { WatchfulEyes } from "@/components/suspects/watchful-eyes";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "../landing/section";

/** Closing call to action: the stage panel, with the suspects still watching. */
export function CtaSection() {
  const t = useTranslations("site.cta");
  const h = useTranslations("hero");
  return (
    <section id="start" aria-labelledby="start-title" className="pb-16 sm:pb-20 lg:pb-28">
      <Container>
        <div className="stage overflow-hidden rounded-[28px] px-6 pt-14 text-center sm:px-12 sm:pt-20">
          <h2 id="start-title" className="mx-auto max-w-3xl text-display">
            {t("title")}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lead text-stage-muted">{t("lede")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/play" className={buttonVariants({ variant: "stage", size: "lg", shape: "pill" })}>
              {h("play")}
            </Link>
            <Link href="/teacher" className={buttonVariants({ variant: "stageOutline", size: "lg", shape: "pill" })}>
              {h("teacher")}
            </Link>
          </div>
          <WatchfulEyes className="mx-auto mt-10 grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-6">
            {(["A", "B", "C"] as const).map((look) => (
              <span key={look} className="block overflow-hidden rounded-t-full bg-figure pt-[14%]">
                <Portrait look={look} className="-mb-[16%]" />
              </span>
            ))}
          </WatchfulEyes>
        </div>
      </Container>
    </section>
  );
}
