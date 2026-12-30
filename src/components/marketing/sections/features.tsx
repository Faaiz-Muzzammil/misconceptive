import { useMessages, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { SuspectAvatar } from "@/components/suspects/portrait";
import { LockIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { ScorePips } from "../case-scenes";
import { Container, Section, SectionHead } from "../landing/section";

/** Why it works, on a solid lilac ground. Each promise is shown, not only claimed. */
export function FeaturesSection() {
  const t = useTranslations("site.why");
  const places = (useMessages() as unknown as { site: { why: { local: { places: string[] } } } }).site.why.local.places;

  return (
    <Section id="features" className="bg-brand text-brand-fg">
      <Container>
        <SectionHead id="features" title={t("title")} lede={t("lede")} className="max-w-none lg:grid lg:grid-cols-2 lg:items-end lg:gap-16" ledeClassName="text-brand-fg" />

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          <Tile title={t("grade.title")} body={t("grade.body")} className="lg:col-span-2">
            <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
              <Attempt name={t("grade.guess")} line={t("grade.guessLine")} total={t("grade.total", { n: 2 })} value={2} />
              <Attempt name={t("grade.reason")} line={t("grade.reasonLine")} total={t("grade.total", { n: 6 })} value={6} />
            </div>
          </Tile>

          <Tile title={t("gate.title")} body={t("gate.body")} className="bg-badge text-badge-fg" muted="text-badge-fg">
            <div aria-hidden="true" className="relative mx-auto h-32 w-full max-w-60">
              <span className="absolute inset-x-6 top-0 h-24 rounded-[12px] bg-[var(--lilac-300)]/20" />
              <span className="absolute inset-x-3 top-4 h-24 rounded-[12px] bg-[var(--lilac-300)]/45" />
              <span className="absolute inset-x-0 top-8 grid h-24 place-items-center rounded-[12px] bg-[var(--lilac-300)] text-ink">
                <LockIcon className="size-10" />
              </span>
            </div>
          </Tile>

          <Tile title={t("report.title")} body={t("report.body")}>
            <ul className="flex flex-col gap-2">
              {[true, false, true].map((caught, i) => (
                <li key={i} className="flex items-center gap-3 rounded-[12px] bg-panel px-3 py-2.5">
                  <span aria-hidden="true" className={cn("h-2.5 rounded-full bg-hairline-strong", ["w-24", "w-16", "w-20"][i])} />
                  <span className={cn("ml-auto text-sm font-semibold", caught ? "text-accent" : "text-panel-muted")}>
                    <span aria-hidden="true">{caught ? "✓ " : "✕ "}</span>
                    {caught ? t("report.caught") : t("report.missed")}
                  </span>
                </li>
              ))}
            </ul>
          </Tile>

          <Tile title={t("local.title")} body={t("local.body")} className="lg:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <ul className="flex max-w-sm flex-wrap gap-2">
                {places.map((p) => (
                  <li key={p} className="rounded-full border border-hairline-strong px-4 py-2 font-semibold">
                    {p}
                  </li>
                ))}
              </ul>
              <div className="flex gap-3">
                {["A", "B", "C"].map((id) => (
                  <SuspectAvatar key={id} id={id} size="lg" />
                ))}
              </div>
            </div>
          </Tile>
        </div>
      </Container>
    </Section>
  );
}

function Tile({ title, body, children, className, muted = "text-fg-muted" }: { title: string; body: string; children: ReactNode; className?: string; muted?: string }) {
  return (
    <section className={cn("flex flex-col gap-8 rounded-[24px] bg-surface p-6 text-fg sm:p-8", className)}>
      <div>
        <h3 className="text-h3">{title}</h3>
        <p className={cn("mt-2 max-w-md", muted)}>{body}</p>
      </div>
      <div className="mt-auto">{children}</div>
    </section>
  );
}

function Attempt({ name, line, total, value }: { name: string; line: string; total: string; value: number }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="min-h-20 rounded-[16px] rounded-bl-[6px] bg-panel px-4 py-3 leading-snug">{line}</p>
      <div className="mt-auto">
        <p className="mb-2 flex items-baseline justify-between gap-3 font-semibold">
          {name} <span className="tabular-nums">{total}</span>
        </p>
        <ScorePips value={value} />
      </div>
    </div>
  );
}
