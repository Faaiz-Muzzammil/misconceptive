import { useMessages, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Container, Section, SectionHead } from "../landing/section";

type Theory = { name: string; body: string; inCase: string };

/** Where each folder's tab sits, stepping across like files in a drawer. */
const TABS = ["left-0", "left-[20%]", "left-[40%]", "left-[60%]"];

/** Four learning ideas and where each one shows up in a case, as lilac folders on a plum ground. */
export function ResearchSection() {
  const t = useTranslations("site.research");
  const theories = (useMessages() as unknown as { site: { research: { theories: Theory[] } } }).site.research.theories;

  return (
    <Section id="research" className="bg-badge text-badge-fg">
      <Container>
        <SectionHead id="research" title={t("title")} />
        <ul className="mt-12 grid gap-x-5 gap-y-8 sm:grid-cols-2">
          {theories.map((th, i) => (
            <li key={th.name} className="relative flex flex-col pt-5 text-brand-fg">
              <span aria-hidden="true" className={cn("absolute top-0 h-10 w-2/5 rounded-t-[14px] bg-brand", TABS[i % TABS.length])} />
              <div className={cn("relative flex flex-1 flex-col rounded-[16px] bg-brand p-6 sm:p-8", i % TABS.length === 0 && "rounded-tl-none")}>
                <h3 className="text-h3">{th.name}</h3>
                <p className="mt-2 mb-8 max-w-md">{th.body}</p>
                <p className="mt-auto border-t border-brand-fg/25 pt-4">
                  <span className="text-sm">{t("inCaseLabel")} · </span>
                  <span className="font-semibold">{th.inCase}</span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}
