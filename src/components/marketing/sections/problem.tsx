import { useTranslations } from "next-intl";
import { problemStats } from "@/data/marketing";
import { CountUp } from "../count-up";
import { Container, Section, SectionHead } from "../landing/section";
import { OneInFour } from "../one-in-four";
import { StatBar } from "../stat-bar";

/** The problem. Stats come only from src/data/marketing.ts, each with its source. */
export function ProblemSection() {
  const t = useTranslations("site.problem");
  const { headline, rows } = problemStats;

  return (
    <Section id="problem" className="bg-accent-soft">
      <Container>
        <SectionHead id="problem" title={t("title")} lede={t("lede")} className="max-w-3xl" />

        <div className="mt-12 grid items-end gap-x-16 gap-y-8 lg:mt-16 lg:grid-cols-[1.15fr_1fr]">
          <OneInFour />
          <div>
            <p className="font-display text-display font-extrabold">{headline.value}</p>
            <p className="mt-3 max-w-md text-h3 leading-snug font-semibold">{headline.label}</p>
            <p className="mt-3 text-sm text-fg-muted">
              {t("sourceLabel")} · {headline.source}
            </p>
          </div>
        </div>

        <ul className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8 lg:mt-20 lg:gap-12">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-col">
              <CountUp to={s.count ?? 0} suffix={s.value.replace(String(s.count ?? ""), "")} className="font-display text-h1 font-extrabold" />
              <div className="mt-3">
                <StatBar value={s.count ?? 0} />
              </div>
              <p className="mt-4 text-lead leading-snug">{s.label}</p>
              <p className="mt-2 text-sm text-fg-muted">
                {t("sourceLabel")} · {s.source}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}
