"use client";

import { useTranslations } from "next-intl";
import { Card, LetterBadge, MonoLabel, Stamp } from "@/components/ui/case-primitives";
import type { AuditReport } from "@/lib/domain";

/** The audit result, said plainly: did each test student read the case the way it should? */
export function AuditPanel({ audit, fresh }: { audit: AuditReport | null; fresh: boolean }) {
  const t = useTranslations("teacher.audit");
  if (!audit) {
    return (
      <Card className="flex flex-col gap-1 p-5">
        <MonoLabel>{t("title")}</MonoLabel>
        <p className="text-fg-muted">{t("none")}</p>
      </Card>
    );
  }
  const rows = [
    { key: "believer", r: audit.believer, good: !audit.believer.identified_unique_culprit },
    { key: "knower", r: audit.knower, good: audit.knower.identified_unique_culprit },
  ] as const;
  return (
    <Card className="flex flex-col gap-4 p-5" aria-labelledby="audit-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <MonoLabel id="audit-title">{t("title")}</MonoLabel>
          <p className="mt-1 text-lg font-extrabold">{audit.passed ? t("passed") : t("failed")}</p>
        </div>
        <Stamp tone={audit.passed ? "accent" : "ink"} className="text-sm">
          {audit.passed ? t("stampPass") : t("stampFail")}
        </Stamp>
      </div>
      {!fresh && (
        <p role="status" className="rounded-[10px] border border-fg px-3 py-2 text-sm font-semibold">
          {t("stale")}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {rows.map(({ key, r, good }) => (
          <li key={key} className="flex flex-col gap-1 border-t border-hairline pt-3">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{t(`${key}.name`)}</span>
              <MonoLabel className={good ? "text-fg" : "font-bold text-accent"}>{good ? t("asExpected") : t("problem")}</MonoLabel>
            </p>
            <p className="text-sm text-fg-muted">{t(`${key}.should`)}</p>
            <p className="flex items-center gap-2 text-sm">
              {t("picked")} {r.picked ? <LetterBadge letter={r.picked} size="sm" /> : <span>{t("nobody")}</span>}
            </p>
            {r.reasoning && <p className="text-sm">“{r.reasoning}”</p>}
          </li>
        ))}
      </ul>
      {audit.code_errors.length > 0 && (
        <div className="border-t border-hairline pt-3">
          <p className="font-semibold">{t("codeErrors")}</p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-sm">
            {audit.code_errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {audit.code_warnings.length > 0 && (
        <div className="border-t border-hairline pt-3">
          <p className="font-semibold">{t("codeWarnings")}</p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-sm text-fg-muted">
            {audit.code_warnings.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <MonoLabel>{t("attempts", { n: audit.attempts })}</MonoLabel>
    </Card>
  );
}
