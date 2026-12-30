import Link from "next/link";
import { useMessages, useTranslations } from "next-intl";
import { Reveal } from "@/components/motion/reveal";
import { Sequence } from "@/components/motion/sequence";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Container, Section, SectionHead } from "../landing/section";

interface TeachersCopy {
  steps: { title: string; body: string }[];
  preview: { rows: { team: string; cell: string }[] };
}

/** For teachers: the five steps from lesson to report, beside a still of the report. */
export function TeachersSection() {
  const t = useTranslations("site.teachers");
  const { steps, preview } = (useMessages() as unknown as { site: { teachers: TeachersCopy } }).site.teachers;

  return (
    <Section id="teachers" className="bg-surface">
      <Container className="grid items-start gap-14 lg:grid-cols-[1fr_1fr] lg:gap-20">
        <div className="flex flex-col gap-10">
          <SectionHead id="teachers" title={t("title")} lede={t("lede")} />
          <ol aria-label={t("stepsLabel")} className="flex flex-col">
            {steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[2.25rem_1fr] gap-x-4 py-3.5">
                <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-accent-soft font-display font-extrabold text-accent tabular-nums">{i + 1}</span>
                <div>
                  <h3 className="font-bold tracking-[-0.01em]">{s.title}</h3>
                  <p className="mt-1 text-fg-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/teacher" className={cn(buttonVariants({ size: "lg", shape: "pill" }), "self-start")}>
            {t("cta")}
          </Link>
        </div>

        <Reveal className="lg:sticky lg:top-28">
          <figure aria-label={t("preview.label")} className="rounded-[var(--radius-card)] border border-hairline bg-bg p-6 shadow-lift sm:p-8">
            <p className="font-display text-h3 font-extrabold">{t("preview.title")}</p>
            <p className="mt-1 text-sm text-fg-muted">{t("preview.meta")}</p>
            <Sequence className="mt-6 flex flex-col gap-2" gap={0.12}>
              {preview.rows.map((r) => {
                const caught = r.cell === "Caught";
                return (
                  <div key={r.team} className="flex items-center justify-between gap-3 rounded-[12px] border border-hairline bg-surface px-4 py-3">
                    <span className="font-semibold">{r.team}</span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
                        caught ? "bg-brand text-brand-fg" : "border border-hairline-strong text-fg-muted",
                      )}
                    >
                      <span aria-hidden="true">{caught ? "✓" : "✕"}</span>
                      {r.cell}
                    </span>
                  </div>
                );
              })}
            </Sequence>
            <div className="mt-6 rounded-[12px] bg-panel p-4">
              <p className="text-sm font-semibold text-panel-muted">{t("preview.reteachLabel")}</p>
              <p className="mt-1.5 leading-snug">{t("preview.reteach")}</p>
            </div>
          </figure>
        </Reveal>
      </Container>
    </Section>
  );
}
