"use client";

import { useMachine } from "@xstate/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { fromPromise } from "xstate";
import { auditDraftAction, publishCaseAction, regeneratePartAction, saveDraftAction } from "@/app/teacher/actions";
import { Spinner } from "@/components/play/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, LetterBadge, MonoLabel, Tag } from "@/components/ui/case-primitives";
import { Input } from "@/components/ui/input";
import type { CasePart } from "@/lib/ai/provider";
import type { Case } from "@/lib/case/schema";
import { authoringMachine } from "@/lib/machines/authoring";
import { useStepNav } from "@/lib/nav/history";
import type { DraftCase } from "@/lib/teacher/types";
import { caseNumber } from "@/lib/utils";
import { AuditPanel } from "./audit-panel";
import { CaseEditor } from "./case-editor";
import { StudentPreview } from "./student-preview";
import { PageHeader, StatusStamp, TeacherNote } from "./ui";

const machine = authoringMachine.provide({
  actors: {
    save: fromPromise(({ input }: { input: { caseId: string; content: Case } }) => saveDraftAction(input.caseId, input.content)),
    audit: fromPromise(({ input }: { input: { caseId: string } }) => auditDraftAction(input.caseId)),
    regenerate: fromPromise(({ input }: { input: { caseId: string; part: CasePart; note: string } }) => regeneratePartAction(input.caseId, input.part, input.note)),
    publish: fromPromise(({ input }: { input: { caseId: string } }) => publishCaseAction(input.caseId)),
  },
});

/** Authoring machine, second half: preview, needs fix, editing, auditing, regenerating, publishing, published. */
export function DraftWorkspace({ draft: initial, mine }: { draft: DraftCase; mine: boolean }) {
  const t = useTranslations("teacher.builder");
  const [state, send] = useMachine(machine, { input: { draft: initial } });
  const { draft, working, editErrors, error, regenerating, note } = state.context;
  const d = draft!;
  const editable = mine && d.status === "draft";
  const busy = state.matches("saving") || state.matches("auditing") || state.matches("regenerating") || state.matches("publishing");
  const editing = state.matches("editing") || state.matches("saving");
  const content = editing && working ? working : d.content;

  // While editing, Back closes the editor, the same as Cancel.
  useStepNav({ back: busy ? null : editing ? () => send({ type: "CANCEL" }) : undefined, forward: busy || editing ? null : undefined });

  const busyLabel = state.matches("saving") ? t("saving") : state.matches("auditing") ? t("auditing") : state.matches("regenerating") ? t("rewriting") : t("publishing");

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={[t("eyebrow"), `No. ${caseNumber(d.number)}`, mine ? t("yours") : t("library")]}
        title={d.content.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusStamp status={d.status} />
            {state.matches("preview") && editable && (
              <>
                <Button variant="secondary" onClick={() => send({ type: "EDIT" })}>
                  {t("edit")}
                </Button>
                <Button onClick={() => send({ type: "PUBLISH" })}>{t("publish")}</Button>
              </>
            )}
            {state.matches("needs_fix") && editable && (
              <>
                <Button variant="secondary" onClick={() => send({ type: "EDIT" })}>
                  {t("edit")}
                </Button>
                <Button onClick={() => send({ type: "AUDIT" })} disabled={!d.validation.ok}>
                  {t("audit")}
                </Button>
              </>
            )}
            {d.status === "published" && (
              <Link href={`/teacher/run?case=${d.id}`} className={buttonVariants()}>
                {t("run")}
              </Link>
            )}
          </div>
        }
      />

      <div aria-live="polite">
        {busy && (
          <p role="status" className="inline-flex items-center gap-2 text-fg-muted">
            <Spinner /> {busyLabel}
          </p>
        )}
        {state.matches("published") && mine && <p className="font-semibold">{t("publishedNote")}</p>}
        {state.matches("needs_fix") && editable && <p className="text-fg-muted">{!d.validation.ok ? t("fixErrors") : !d.auditFresh ? t("auditAgain") : t("auditFailedNote")}</p>}
        {state.matches("preview") && editable && <p className="text-fg-muted">{t("readyNote")}</p>}
      </div>
      <TeacherNote code={error} />

      {!d.validation.ok && !editing && (
        <Card className="border-2 border-accent p-5">
          <p className="font-semibold">{t("rulesBroken")}</p>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm">
            {d.validation.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {editing ? (
            <>
              <CaseEditor value={content} onChange={(path, value) => send({ type: "CHANGE", path, value })} disabled={state.matches("saving")} />
              {editErrors.length > 0 && (
                <div role="alert" className="rounded-[12px] border-2 border-accent p-4">
                  <p className="font-semibold">{t("notSaved")}</p>
                  <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm">
                    {editErrors.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 border-t border-hairline bg-bg py-3">
                <Button onClick={() => send({ type: "SAVE" })} disabled={state.matches("saving")}>
                  {state.matches("saving") && <Spinner />}
                  {t("save")}
                </Button>
                <Button variant="ghost" onClick={() => send({ type: "CANCEL" })} disabled={state.matches("saving")}>
                  {t("cancel")}
                </Button>
              </div>
            </>
          ) : (
            <TeacherView
              content={d.content}
              canRewrite={editable && (state.matches("preview") || state.matches("needs_fix"))}
              rewriting={regenerating}
              note={note}
              onNote={(n) => send({ type: "NOTE", note: n })}
              onRewrite={(part) => send({ type: "REGENERATE", part })}
            />
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <AuditPanel audit={d.audit} fresh={d.auditFresh} />
          <StudentPreview content={content} number={d.number} />
        </aside>
      </div>
    </div>
  );
}

/** The whole case as the teacher sees it, secrets included, with a rewrite button on each suspect and clue. */
function TeacherView({
  content: c,
  canRewrite,
  rewriting,
  note,
  onNote,
  onRewrite,
}: {
  content: Case;
  canRewrite: boolean;
  rewriting: CasePart | null;
  note: string;
  onNote: (n: string) => void;
  onRewrite: (p: CasePart) => void;
}) {
  const t = useTranslations("teacher.builder");
  const is = (p: CasePart) => rewriting?.kind === p.kind && rewriting.id === p.id;
  const rewriteButton = (part: CasePart, label: string) =>
    canRewrite || is(part) ? (
      <Button size="sm" variant="ghost" onClick={() => onRewrite(part)} disabled={!canRewrite} aria-label={label}>
        {is(part) && <Spinner />}
        {t("rewrite")}
      </Button>
    ) : null;

  return (
    <div className="flex flex-col gap-6">
      {canRewrite && (
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{t("noteLabel")}</span>
          <Input value={note} maxLength={300} onChange={(e) => onNote(e.target.value)} placeholder={t("notePlaceholder")} />
          <span className="text-sm text-fg-muted">{t("noteHint")}</span>
        </label>
      )}

      <section aria-labelledby="tv-mis" className="flex flex-col gap-2">
        <h2 id="tv-mis" className="text-h3 font-extrabold">
          {t("misconception")}
        </h2>
        <p>
          <span className="text-fg-muted">{t("wrongIdea")} </span>“{c.misconception.wrong_idea}”
        </p>
        <p>
          <span className="text-fg-muted">{t("correctIdea")} </span>
          {c.misconception.correct_idea}
        </p>
      </section>

      <section aria-labelledby="tv-suspects" className="flex flex-col gap-3">
        <h2 id="tv-suspects" className="text-h3 font-extrabold">
          {t("suspects")}
        </h2>
        {c.suspects.map((s) => (
          <Card key={s.id} className="flex flex-col gap-2 p-4">
            <div className="flex items-start gap-3">
              <LetterBadge letter={s.id} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {s.name} · {s.role}
                </p>
                <p className="text-sm text-fg-muted">{s.personality}</p>
              </div>
              {s.is_culprit && <Tag tone="accent">{t("culprit")}</Tag>}
              {rewriteButton({ kind: "suspect", id: s.id }, t("rewriteSuspect", { name: s.name }))}
            </div>
            <p className="text-[0.9375rem]">{s.what_they_did}</p>
            {s.lie && (
              <p className="text-[0.9375rem]">
                <span className="font-semibold">{t("lie")} </span>“{s.lie}”
              </p>
            )}
            <ul className="flex list-disc flex-col gap-0.5 pl-5 text-[0.9375rem] text-fg-muted">
              {s.truths.map((tr, i) => (
                <li key={i}>{tr}</li>
              ))}
            </ul>
          </Card>
        ))}
      </section>

      <section aria-labelledby="tv-clues" className="flex flex-col gap-3">
        <h2 id="tv-clues" className="text-h3 font-extrabold">
          {t("clues")}
        </h2>
        {c.clues.map((cl) => (
          <Card key={cl.id} className="flex flex-col gap-1.5 p-4">
            <div className="flex items-start gap-3">
              <MonoLabel className="pt-0.5">{cl.id}</MonoLabel>
              <p className="min-w-0 flex-1 font-semibold">{cl.text}</p>
              {cl.id === c.key_clue_id && <Tag tone="accent">{t("keyClue")}</Tag>}
              {rewriteButton({ kind: "clue", id: cl.id }, t("rewriteClue", { id: cl.id }))}
            </div>
            {cl.unlock.type === "concept_gate" ? (
              <p className="text-sm">
                <span className="text-fg-muted">{t("gate")} </span>
                {cl.unlock.question} <span className="text-fg-muted">→ {t("accepted")} </span>
                {cl.unlock.accepted_idea}
              </p>
            ) : (
              <MonoLabel>{t("free")}</MonoLabel>
            )}
          </Card>
        ))}
      </section>

      <section aria-labelledby="tv-solution" className="flex flex-col gap-2">
        <h2 id="tv-solution" className="text-h3 font-extrabold">
          {t("solution")}
        </h2>
        <ol className="flex flex-col gap-1.5">
          <li>
            <span className="text-fg-muted">{t("chain.clue")} </span>
            {c.solution.reasoning_chain.clue}
          </li>
          <li>
            <span className="text-fg-muted">{t("chain.concept")} </span>
            {c.solution.reasoning_chain.concept}
          </li>
          <li>
            <span className="text-fg-muted">{t("chain.conclusion")} </span>
            {c.solution.reasoning_chain.conclusion}
          </li>
        </ol>
        <p className="mt-2">{c.debrief.explanation}</p>
        <p className="text-fg-muted">{c.debrief.real_world_link}</p>
      </section>
    </div>
  );
}
