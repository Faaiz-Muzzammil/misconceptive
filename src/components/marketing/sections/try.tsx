import { useMessages, useTranslations } from "next-intl";
import { MiniInterrogation, type MiniInterrogationCopy } from "../mini-interrogation";
import { Container, Section, SectionHead } from "../landing/section";

/** Try it: a full width black stage where the visitor breaks the neighbour's story. */
export function TrySection() {
  const t = useTranslations("site.twist");
  const copy = (useMessages() as unknown as { site: { twist: MiniInterrogationCopy } }).site.twist;

  return (
    <Section id="try" className="stage overflow-hidden border-t border-hairline pb-0 sm:pb-0 lg:pb-0">
      <Container>
        <SectionHead id="try" title={t("title")} lede={t("lede")} className="max-w-3xl" ledeClassName="text-stage-muted" />
        <MiniInterrogation copy={copy} />
      </Container>
    </Section>
  );
}
