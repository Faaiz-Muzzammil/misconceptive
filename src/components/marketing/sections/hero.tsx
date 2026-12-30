import { useTranslations } from "next-intl";
import { HeroCtas } from "../hero/ctas";
import { Lineup } from "../hero/lineup";
import { TorchTitle } from "../hero/torch-title";
import { Container } from "../landing/section";

/** Hero: the promise, the two ways in, then the lineup you can question. */
export function HeroSection() {
  const t = useTranslations("site.hero");
  const h = useTranslations("hero");

  return (
    <section id="top" aria-labelledby="top-title">
      <Container className="pt-8 pb-16 lg:pb-24">
        <TorchTitle id="top-title" title={t("title")} />
        <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <p className="enter max-w-xl text-lead text-fg-muted" style={{ animationDelay: "80ms" }}>
            {h("lede")}
          </p>
          <div className="enter shrink-0" style={{ animationDelay: "160ms" }}>
            <HeroCtas />
          </div>
        </div>
        <div className="enter mt-8" style={{ animationDelay: "120ms" }}>
          <Lineup />
        </div>
      </Container>
    </section>
  );
}
