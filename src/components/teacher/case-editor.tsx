"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { LetterBadge, MonoLabel } from "@/components/ui/case-primitives";
import type { Case, SuspectId } from "@/lib/case/schema";
import { MAX_CLUE_WORDS } from "@/lib/case/validate";
import type { Path } from "@/lib/machines/authoring";
import { wordCount } from "@/lib/text";
import { cn } from "@/lib/utils";
import { Field, Select } from "./ui";

type OnChange = (path: Path, value: unknown) => void;

/**
 * Every field of the case, editable (brief section 7.1). Changes stay in the
 * working copy until Save; the server validates before storing. The
 * misconception id and wrong idea come from the bank and cannot change.
 */
export function CaseEditor({ value: c, onChange, disabled }: { value: Case; onChange: OnChange; disabled?: boolean }) {
  const t = useTranslations("teacher.editor");

  const text = (label: ReactNode, path: Path, v: string, opts: { long?: boolean; hint?: ReactNode; max?: number } = {}) => (
    <Field label={label} hint={opts.hint}>
      {({ id, describedBy }) =>
        opts.long ? (
          <Textarea id={id} value={v} aria-describedby={describedBy} maxLength={opts.max ?? 600} onChange={(e) => onChange(path, e.target.value)} className="min-h-20" />
        ) : (
          <Input id={id} value={v} aria-describedby={describedBy} maxLength={opts.max ?? 200} onChange={(e) => onChange(path, e.target.value)} />
        )
      }
    </Field>
  );

  /** Moving the culprit moves the lie with it and updates the solution, so the case stays consistent. */
  const setCulprit = (id: SuspectId) => {
    const lie = c.suspects.find((s) => s.is_culprit)?.lie ?? "";
    onChange([], {
      ...c,
      suspects: c.suspects.map((s) => {
        const { lie: _drop, ...rest } = s;
        void _drop;
        return s.id === id ? { ...rest, is_culprit: true, lie } : { ...rest, is_culprit: false };
      }),
      solution: { ...c.solution, culprit_id: id },
    });
  };

  const setGate = (i: number, gated: boolean) => {
    const cl = c.clues[i];
    onChange(["clues", i, "unlock"], gated ? { type: "concept_gate", question: cl.unlock.type === "concept_gate" ? cl.unlock.question : "", accepted_idea: cl.unlock.type === "concept_gate" ? cl.unlock.accepted_idea : "" } : { type: "free" });
  };

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-8">
      <legend className="sr-only">{t("legend")}</legend>

      <Section title={t("story")}>
        {text(t("title"), ["title"], c.title, { max: 80 })}
        {text(t("hook"), ["hook"], c.hook, { long: true, max: 300 })}
        {text(t("setting"), ["setting"], c.setting, { long: true, max: 300 })}
      </Section>

      <Section title={t("science")}>
        {text(t("conceptName"), ["concept", "name"], c.concept.name, { max: 60 })}
        {text(t("oneLine"), ["concept", "one_line_truth"], c.concept.one_line_truth, { long: true })}
        <div>
          <MonoLabel>{t("wrongIdea")}</MonoLabel>
          <p className="mt-1">“{c.misconception.wrong_idea}”</p>
          <p className="text-sm text-fg-muted">{t("wrongIdeaFixed")}</p>
        </div>
        {text(t("correctIdea"), ["misconception", "correct_idea"], c.misconception.correct_idea, { long: true })}
      </Section>

      <Section title={t("suspects")}>
        <fieldset className="flex flex-col gap-2">
          <legend className="font-semibold">{t("culprit")}</legend>
          <div className="flex flex-wrap gap-2">
            {c.suspects.map((s) => (
              <label key={s.id} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4", s.is_culprit ? "border-fg font-semibold" : "border-hairline")}>
                <input type="radio" name="culprit" checked={s.is_culprit} onChange={() => setCulprit(s.id)} className="size-4 accent-[var(--fg)]" />
                {s.id} · {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        {c.suspects.map((s, i) => (
          <div key={s.id} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-hairline p-4">
            <p className="flex items-center gap-2 font-semibold">
              <LetterBadge letter={s.id} size="sm" /> {s.is_culprit ? t("theCulprit") : t("innocent")}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {text(t("name"), ["suspects", i, "name"], s.name, { max: 40 })}
              {text(t("role"), ["suspects", i, "role"], s.role, { max: 60 })}
            </div>
            {text(t("whatTheyDid"), ["suspects", i, "what_they_did"], s.what_they_did, { long: true, max: 300 })}
            {text(t("personality"), ["suspects", i, "personality"], s.personality, { long: true, max: 300 })}
            {s.is_culprit && text(t("lie"), ["suspects", i, "lie"], s.lie ?? "", { long: true, hint: t("lieHint"), max: 300 })}
            <Field label={t("truths")} hint={t("truthsHint")}>
              {({ id, describedBy }) => (
                <Textarea
                  id={id}
                  aria-describedby={describedBy}
                  value={s.truths.join("\n")}
                  onChange={(e) => onChange(["suspects", i, "truths"], e.target.value.split("\n"))}
                  className="min-h-28"
                  maxLength={1200}
                />
              )}
            </Field>
          </div>
        ))}
      </Section>

      <Section title={t("clues")}>
        <fieldset className="flex flex-col gap-2">
          <legend className="font-semibold">{t("keyClue")}</legend>
          <p className="text-sm text-fg-muted">{t("keyClueHint")}</p>
          <div className="flex flex-wrap gap-2">
            {c.clues.map((cl) => (
              <label key={cl.id} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 font-mono", c.key_clue_id === cl.id ? "border-fg font-bold" : "border-hairline")}>
                <input type="radio" name="key" checked={c.key_clue_id === cl.id} onChange={() => onChange(["key_clue_id"], cl.id)} className="size-4 accent-[var(--fg)]" />
                {cl.id}
              </label>
            ))}
          </div>
        </fieldset>
        {c.clues.map((cl, i) => {
          const words = wordCount(cl.text);
          return (
            <div key={cl.id} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-hairline p-4">
              <MonoLabel>{t("clueN", { id: cl.id })}</MonoLabel>
              {text(t("clueText"), ["clues", i, "text"], cl.text, {
                max: 160,
                hint: <span className={words > MAX_CLUE_WORDS ? "font-semibold text-accent" : undefined}>{t("words", { n: words, max: MAX_CLUE_WORDS })}</span>,
              })}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("linked")}>
                  {({ id }) => (
                    <Select id={id} value={cl.linked_suspect_id ?? ""} onChange={(e) => onChange(["clues", i, "linked_suspect_id"], e.target.value || undefined)}>
                      <option value="">{t("nobody")}</option>
                      {c.suspects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id} · {s.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label={t("unlock")}>
                  {({ id }) => (
                    <Select id={id} value={cl.unlock.type} onChange={(e) => setGate(i, e.target.value === "concept_gate")}>
                      <option value="free">{t("free")}</option>
                      <option value="concept_gate">{t("gated")}</option>
                    </Select>
                  )}
                </Field>
              </div>
              {cl.unlock.type === "concept_gate" && (
                <>
                  {text(t("gateQuestion"), ["clues", i, "unlock", "question"], cl.unlock.question, { long: true, max: 200 })}
                  {text(t("accepted"), ["clues", i, "unlock", "accepted_idea"], cl.unlock.accepted_idea, { long: true, hint: t("acceptedHint"), max: 300 })}
                </>
              )}
            </div>
          );
        })}
      </Section>

      <Section title={t("solution")}>
        {text(t("chainClue"), ["solution", "reasoning_chain", "clue"], c.solution.reasoning_chain.clue, { long: true })}
        {text(t("chainConcept"), ["solution", "reasoning_chain", "concept"], c.solution.reasoning_chain.concept, { long: true })}
        {text(t("chainConclusion"), ["solution", "reasoning_chain", "conclusion"], c.solution.reasoning_chain.conclusion, { long: true })}
        {text(t("debrief"), ["debrief", "explanation"], c.debrief.explanation, { long: true, max: 800 })}
        {text(t("realWorld"), ["debrief", "real_world_link"], c.debrief.real_world_link, { long: true })}
      </Section>

      <Section title={t("rubric")}>
        {(["clue", "concept", "conclusion"] as const).map((k) => (
          <fieldset key={k} className="flex flex-col gap-2">
            <legend className="font-semibold">{t(`rubricRow.${k}`)}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div key={n}>{text(t("scoreN", { n }), ["rubric", k, n], c.rubric[k][n], { long: true, max: 300 })}</div>
              ))}
            </div>
          </fieldset>
        ))}
      </Section>
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="border-b border-hairline pb-2 text-h3 font-extrabold">{title}</h2>
      {children}
    </section>
  );
}
