import { useMessages, useTranslations } from "next-intl";
import { Container, Section, SectionHead } from "../landing/section";

/** FAQ: native details elements, so it works without JavaScript and with any screen reader. */
export function FaqSection() {
  const t = useTranslations("site.faq");
  const items = (useMessages() as unknown as { site: { faq: { items: { q: string; a: string }[] } } }).site.faq.items;

  return (
    <Section id="faq">
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
        <SectionHead id="faq" title={t("title")} />
        <ul className="flex flex-col border-t border-hairline">
          {items.map((it) => (
            <li key={it.q} className="border-b border-hairline">
              <details className="smooth group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lead font-semibold tracking-[-0.01em] [&::-webkit-details-marker]:hidden">
                  {it.q}
                  <span aria-hidden="true" className="relative grid size-8 shrink-0 place-items-center rounded-full border border-hairline-strong transition-[rotate,background-color,border-color] duration-200 ease-[var(--ease-out)] group-open:rotate-45 group-open:border-brand group-open:bg-brand group-open:[&>span]:bg-brand-fg">
                    <span className="absolute h-0.5 w-3 rounded bg-fg" />
                    <span className="absolute h-3 w-0.5 rounded bg-fg" />
                  </span>
                </summary>
                <p className="max-w-2xl pb-6 text-fg-muted">{it.a}</p>
              </details>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}
