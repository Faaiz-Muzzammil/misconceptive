import { competitorColumns, competitors, problemStats, supportLabel } from "@/data/marketing";
import { Card, ConceptPill, LetterBadge, Meta, MonoLabel, Tag } from "@/components/ui/case-primitives";
import { toPublicCase } from "@/lib/case/redact";
import { validateCase } from "@/lib/case/validate";
import { getRepository } from "@/lib/db";
import { caseNumber } from "@/lib/utils";

export const metadata = { title: "Seeded data · Misconceptive" };
export const dynamic = "force-dynamic";

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-t border-hairline pt-4">
      <MonoLabel>{label}</MonoLabel>
      <div className="mt-2">{children}</div>
    </div>
  );
}

export default async function SeedPage() {
  const repo = getRepository();
  const [topics, bank, cases] = await Promise.all([repo.listTopics(), repo.listMisconceptions(), repo.listLibraryCases()]);
  const checks = await Promise.all(cases.map((c) => repo.getChecks(c.id)));

  return (
    <div className="space-y-14">
      <header>
        <Meta parts={["Checkpoint 1", "Seeded data", `Source · ${repo.kind}`]} />
        <h1 className="mt-3 text-h1">Seeded data</h1>
        <p className="mt-3 max-w-2xl text-lead text-fg-muted">
          {topics.length} topics, {bank.length} bank misconceptions, {cases.length} library cases. Every case below is checked live against the schema and content rules.
        </p>
      </header>

      {/* Cases */}
      <section className="space-y-10">
        {cases.map((row, i) => {
          const c = row.content;
          const v = validateCase(c, bank);
          const pub = toPublicCase(c);
          const culprit = c.suspects.find((s) => s.is_culprit)!;
          return (
            <Card key={row.id} file className="p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Meta parts={[`Case ${caseNumber(row.number)}`, "Science", row.status, row.language]} />
                <Tag tone={v.ok ? "neutral" : "accent"}>{v.ok ? "Valid" : `${v.errors.length} errors`}</Tag>
              </div>
              <h2 className="mt-3 text-h2">{c.title}</h2>
              <p className="mt-2 text-lead text-fg-muted">{c.hook}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <ConceptPill>{c.concept.name}</ConceptPill>
                <span className="text-fg-muted">{c.concept.one_line_truth}</span>
              </div>

              {(!v.ok || v.warnings.length > 0) && (
                <ul className="mt-4 space-y-1 text-sm">
                  {v.errors.map((e) => (
                    <li key={e} className="text-accent">Error · {e}</li>
                  ))}
                  {v.warnings.map((w) => (
                    <li key={w} className="text-fg-muted">Warning · {w}</li>
                  ))}
                </ul>
              )}

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <Block label="Suspects">
                  <ul className="space-y-4">
                    {c.suspects.map((s) => (
                      <li key={s.id} className="flex gap-3">
                        <LetterBadge letter={s.id} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">
                            {s.name} · {s.role} {s.is_culprit && <Tag tone="accent" className="ml-1">Culprit</Tag>}
                          </p>
                          <p className="text-sm text-fg-muted">{s.what_they_did} {s.personality}</p>
                          {s.lie && <p className="mt-1 text-sm">Lie · “{s.lie}”</p>}
                          <ul className="mt-1 list-inside list-disc text-sm text-fg-muted">
                            {s.truths.map((t) => (
                              <li key={t}>{t}</li>
                            ))}
                          </ul>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Block>

                <Block label="Clues">
                  <ul className="space-y-3">
                    {c.clues.map((cl) => (
                      <li key={cl.id} className="rounded-[var(--radius-control)] border border-hairline p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <MonoLabel>{cl.id}</MonoLabel>
                          <Tag>{cl.unlock.type === "free" ? "Free" : "Concept gate"}</Tag>
                          {cl.id === c.key_clue_id && <Tag tone="accent">Key clue</Tag>}
                          {cl.linked_suspect_id && <MonoLabel>→ suspect {cl.linked_suspect_id}</MonoLabel>}
                        </div>
                        <p className="mt-1 font-medium">{cl.text}</p>
                        {cl.unlock.type === "concept_gate" && (
                          <p className="mt-1 text-sm text-fg-muted">
                            Gate · {cl.unlock.question} → {cl.unlock.accepted_idea}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </Block>

                <Block label="Solution">
                  <p>
                    Culprit {culprit.id} · {culprit.name}
                  </p>
                  <ol className="mt-2 space-y-1 text-sm">
                    <li><span className="font-mono text-label uppercase text-fg-muted">Clue →</span> {c.solution.reasoning_chain.clue}</li>
                    <li><span className="font-mono text-label uppercase text-fg-muted">Concept →</span> {c.solution.reasoning_chain.concept}</li>
                    <li><span className="font-mono text-label uppercase text-fg-muted">Conclusion →</span> {c.solution.reasoning_chain.conclusion}</li>
                  </ol>
                  <Card className="mt-4 border-accent p-3 shadow-none">
                    <MonoLabel className="text-accent">Misconception caught</MonoLabel>
                    <p className="mt-1 font-semibold">{c.misconception.wrong_idea}</p>
                  </Card>
                </Block>

                <Block label="Debrief and rubric">
                  <p>{c.debrief.explanation}</p>
                  <p className="mt-2 text-sm text-fg-muted">Real life · {c.debrief.real_world_link}</p>
                  <table className="mt-4 w-full text-left text-sm">
                    <tbody>
                      {(["clue", "concept", "conclusion"] as const).map((k) => (
                        <tr key={k} className="border-t border-hairline align-top">
                          <th className="py-2 pr-3 font-mono text-label uppercase text-fg-muted">{k}</th>
                          <td className="py-2 text-fg-muted">
                            {c.rubric[k].map((d, n) => (
                              <p key={n}>
                                <span className="font-mono">{n}</span> · {d}
                              </p>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Block>

                <Block label={`Two tier check · ${checks[i].map((k) => k.phase).join(" and ")}`}>
                  <ol className="space-y-2 text-sm">
                    {checks[i][0]?.questions.map((q) => (
                      <li key={q.id}>
                        <p className="font-medium">{q.prompt}</p>
                        <p className="text-fg-muted">
                          {q.answers.length} answers · {q.reasons.length} reasons · correct: “{q.answers.find((a) => a.correct)?.text}” because “{q.reasons.find((r) => r.correct)?.text}”
                        </p>
                      </li>
                    ))}
                  </ol>
                </Block>

                <Block label="What a student device receives">
                  <details>
                    <summary className="min-h-11 cursor-pointer py-2 font-medium">toPublicCase() · no culprit, lie, gate answers or solution</summary>
                    <pre className="mt-2 max-h-80 overflow-auto rounded-[var(--radius-control)] bg-panel p-3 font-mono text-xs leading-relaxed">
                      {JSON.stringify(pub, null, 2)}
                    </pre>
                  </details>
                </Block>
              </div>
            </Card>
          );
        })}
      </section>

      {/* Bank */}
      <section>
        <MonoLabel>Misconception bank</MonoLabel>
        <h2 className="mt-2 text-h2">The generator picks from here</h2>
        <div className="mt-6 space-y-8">
          {topics.map((t) => (
            <div key={t.id}>
              <div className="flex flex-wrap items-baseline gap-3">
                <h3 className="text-h3">{t.concept}</h3>
                <Meta parts={[`Grade ${t.grade}`, t.unit]} />
              </div>
              <p className="mt-1 text-sm text-fg-muted">{t.curriculum_ref}</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[44rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline font-mono text-label uppercase text-fg-muted">
                      <th className="py-2 pr-3 font-normal">Wrong idea</th>
                      <th className="py-2 pr-3 font-normal">Correct idea</th>
                      <th className="py-2 pr-3 font-normal">Probe</th>
                      <th className="py-2 font-normal">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bank
                      .filter((m) => m.topic_id === t.id)
                      .map((m) => (
                        <tr key={m.id} className="border-b border-hairline align-top">
                          <td className="py-2 pr-3 font-medium">{m.wrong_idea}</td>
                          <td className="py-2 pr-3 text-fg-muted">{m.correct_idea}</td>
                          <td className="py-2 pr-3 text-fg-muted">{m.probe_question}</td>
                          <td className="py-2 text-fg-muted">{m.source}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Marketing data */}
      <section className="grid gap-8 lg:grid-cols-2">
        <div className="min-w-0">
          <MonoLabel>Problem stats · src/data/marketing.ts</MonoLabel>
          <ul className="mt-4 space-y-3">
            {[problemStats.headline, ...problemStats.rows].map((s) => (
              <li key={s.id} className="flex gap-4 border-t border-hairline pt-3">
                <span className="w-20 shrink-0 text-h3 font-extrabold">{s.value}</span>
                <span>
                  {s.label}
                  <span className="block font-mono text-label text-fg-muted">{s.source}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <MonoLabel>Competitors · to verify before launch</MonoLabel>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead>
                <tr className="border-b border-hairline font-mono text-label uppercase text-fg-muted">
                  <th className="py-2 pr-2 font-normal">Tool</th>
                  {competitorColumns.map((col) => (
                    <th key={col.key} className="py-2 pr-2 font-normal">{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {competitors.map((row) => (
                  <tr key={row.tool} className={row.highlight ? "bg-inverse text-inverse-fg" : "border-b border-hairline"}>
                    <td className="py-2 pr-2 pl-2 font-semibold">{row.tool}</td>
                    {competitorColumns.map((col) => (
                      <td key={col.key} className="py-2 pr-2">{supportLabel[row[col.key]]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
