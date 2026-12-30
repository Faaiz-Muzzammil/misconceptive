import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Empty, PageHeader, Select, StatusStamp } from "@/components/teacher/ui";
import { buttonVariants } from "@/components/ui/button";
import { Card, ConceptPill, Meta, Tag } from "@/components/ui/case-primitives";
import { getRepository } from "@/lib/db";
import { requireTeacher } from "@/lib/teacher/auth";
import { listCases } from "@/lib/teacher/service";
import { caseNumber } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Filters = { grade?: string; topic?: string; misconception?: string; language?: string; mine?: string };

/** The shared library plus the teacher's own cases. Filters live in the URL, so a filtered view can be bookmarked. */
export default async function CasesPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const teacher = await requireTeacher();
  const f = await searchParams;
  const repo = getRepository();
  const [cases, topics, bank] = await Promise.all([listCases(teacher.id), repo.listTopics(), repo.listMisconceptions()]);
  const t = await getTranslations("teacher.library");

  const shown = cases.filter(
    (c) =>
      (!f.grade || String(c.grade) === f.grade) &&
      (!f.topic || c.topicId === f.topic) &&
      (!f.misconception || c.misconceptionId === f.misconception) &&
      (!f.language || c.language === f.language) &&
      (f.mine !== "1" || c.mine),
  );
  const filtered = Boolean(f.grade || f.topic || f.misconception || f.language || f.mine);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("title")}
        lede={t("lede")}
        actions={
          <Link href="/teacher/cases/new" className={buttonVariants({ variant: "brand", size: "lg" })}>
            {t("build")}
          </Link>
        }
      />

      <form method="get" className="flex flex-wrap items-end gap-3" aria-label={t("filters")}>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("grade")}
          <Select name="grade" defaultValue={f.grade ?? ""} className="w-32">
            <option value="">{t("any")}</option>
            {[6, 7, 8].map((g) => (
              <option key={g} value={g}>
                {t("gradeN", { grade: g })}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("topic")}
          <Select name="topic" defaultValue={f.topic ?? ""} className="w-48">
            <option value="">{t("any")}</option>
            {topics.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.concept}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("misconception")}
          <Select name="misconception" defaultValue={f.misconception ?? ""} className="w-64">
            <option value="">{t("any")}</option>
            {bank.map((m) => (
              <option key={m.id} value={m.id}>
                {m.wrong_idea}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("language")}
          <Select name="language" defaultValue={f.language ?? ""} className="w-36">
            <option value="">{t("any")}</option>
            <option value="en">{t("english")}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("whose")}
          <Select name="mine" defaultValue={f.mine ?? ""} className="w-40">
            <option value="">{t("allCases")}</option>
            <option value="1">{t("onlyMine")}</option>
          </Select>
        </label>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("apply")}
        </button>
        {filtered && (
          <Link href="/teacher/cases" className={buttonVariants({ variant: "ghost" })}>
            {t("clear")}
          </Link>
        )}
      </form>

      <p role="status" className="font-semibold">
        {t("count", { n: shown.length })}
      </p>

      {shown.length === 0 ? (
        <Empty
          action={
            <Link href={filtered ? "/teacher/cases" : "/teacher/cases/new"} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              {filtered ? t("clear") : t("build")}
            </Link>
          }
        >
          {filtered ? t("emptyFiltered") : t("empty")}
        </Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((c) => (
            <li key={c.id}>
              <Card className="flex h-full flex-col gap-3 rounded-[20px] p-5">
                <div className="flex items-start justify-between gap-3">
                  <Meta parts={[`No. ${caseNumber(c.number)}`, t("gradeN", { grade: c.grade })]} />
                  <StatusStamp status={c.status} />
                </div>
                <h2 className="text-h3">{c.title}</h2>
                <p className="text-fg-muted">{c.hook}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <ConceptPill>{c.topicConcept}</ConceptPill>
                  <Tag>{c.isLibrary ? t("library") : t("yours")}</Tag>
                  {c.status === "draft" && c.auditPassed !== null && <Tag tone={c.auditPassed ? "neutral" : "accent"}>{c.auditPassed ? t("auditPassed") : t("auditFailed")}</Tag>}
                </div>
                <p className="rounded-[12px] bg-panel px-4 py-3 leading-snug">
                  <span className="block text-sm text-panel-muted">{t("lie")}</span>“{c.wrongIdea}”
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Link href={`/teacher/cases/${c.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                    {c.status === "draft" ? t("continue") : t("open")}
                  </Link>
                  {c.status === "published" && (
                    <Link href={`/teacher/run?case=${c.id}`} className={buttonVariants({ size: "sm" })}>
                      {t("run")}
                    </Link>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
