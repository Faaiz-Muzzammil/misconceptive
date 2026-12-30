"use client";

import { useTranslations } from "next-intl";
import { LockIcon } from "@/components/ui/icons";
import { Card, ConceptPill, LetterBadge, Meta, MonoLabel } from "@/components/ui/case-primitives";
import type { Case } from "@/lib/case/schema";
import { toPublicCase } from "@/lib/case/redact";
import { caseNumber } from "@/lib/utils";

/** Exactly what a student device receives at the start: the redacted case, nothing more. */
export function StudentPreview({ content, number }: { content: Case; number: number }) {
  const t = useTranslations("teacher.builder");
  const pub = toPublicCase(content);
  return (
    <Card file className="flex flex-col gap-4 p-5" aria-label={t("previewLabel")}>
      <Meta parts={[t("previewEyebrow"), `No. ${caseNumber(number)}`]} />
      <h3 className="text-h3 font-extrabold leading-tight">{pub.title}</h3>
      <p>{pub.hook}</p>
      <p className="text-sm text-fg-muted">{pub.setting}</p>
      <div className="flex items-center gap-2">
        <MonoLabel>{t("concept")}</MonoLabel>
        <ConceptPill>{pub.concept.name}</ConceptPill>
      </div>
      <ul className="divide-y divide-hairline border-t border-hairline">
        {pub.suspects.map((s) => (
          <li key={s.id} className="flex items-start gap-3 py-2.5">
            <LetterBadge letter={s.id} size="sm" />
            <div className="min-w-0 text-[0.9375rem]">
              <p className="font-semibold leading-snug">
                {s.name} · {s.role}
              </p>
              <p className="leading-snug text-fg-muted">{s.what_they_did}</p>
            </div>
          </li>
        ))}
      </ul>
      <div>
        <MonoLabel>{t("clues")}</MonoLabel>
        <ul className="mt-2 flex flex-col gap-2">
          {pub.clues.map((c) => (
            <li key={c.id} className="flex items-start gap-2 rounded-[10px] border border-hairline px-3 py-2 text-[0.9375rem]">
              {c.state === "locked" ? (
                <>
                  <LockIcon className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <span className="sr-only">{t("lockedClue")} </span>
                    {c.gate_question}
                  </span>
                </>
              ) : (
                <span>{c.text}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
