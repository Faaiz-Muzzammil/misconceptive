import { useMessages, useTranslations } from "next-intl";
import { HowStory, type HowStep } from "../how-story";
import { Container, Section, SectionHead } from "../landing/section";

/** How a case works: Ask, Catch, Solve, with the case room playing along. */
export function HowSection() {
  const t = useTranslations("site.how");
  const steps = (useMessages() as unknown as { site: { how: { steps: HowStep[] } } }).site.how.steps;

  return (
    <Section id="how" className="lg:pb-12">
      <Container>
        <SectionHead id="how" title={t("title")} lede={t("lede")} />
        <HowStory steps={steps} label={t("stepsLabel")} previewLabel={t("window.label")} />
      </Container>
    </Section>
  );
}
