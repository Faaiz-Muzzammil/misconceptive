# AI in Misconceptive

How the game uses Claude, what keeps it safe, and how to run it for real.

## Turning it on

| Setting | AI used | Data store |
| --- | --- | --- |
| `LOCAL_MODE=true` | Scripted mock (deterministic, free, offline) | In memory |
| `ANTHROPIC_API_KEY` set, `LOCAL_MODE` unset | Claude | In memory until Supabase keys are added |
| `AI_PROVIDER=mock` or `AI_PROVIDER=claude` | Forces the choice | Unchanged |

Tests and the Playwright suite always use the scripted mock, so they never call Claude.

To check real AI end to end before a class, put a key in `.env.local` and run:

```
npm run ai:smoke              # chat, gates, grading, audit, report: a few cents
npm run ai:smoke -- --generate   # also generates and audits one new case
```

It prints PASS or FAIL for each behaviour that matters (the culprit only cracks with evidence plus science, a guess scores 2 of 6 at most, and so on), the time and tokens per call, and an approximate cost.

## The seven AI jobs

Every prompt lives in `src/lib/ai/prompts/`, exports a `VERSION`, and is covered by `prompts.test.ts`. Model names live only in `src/lib/ai/models.ts`.

| Job | Prompt | Model | Notes |
| --- | --- | --- | --- |
| Suspect chat | `suspect.ts` | Haiku 5.5, thinking off, low effort | 40 words max. Fast and cheap: this is most of the traffic. |
| Concept gate | `gate.ts` | Haiku 5.5, thinking off, low effort | `correct`, `partial` or `incorrect`, plus a nudge. Tolerates spelling. |
| Reasoning grader | `grader.ts` | Opus 5.5, medium effort | Clue, concept and conclusion, 0 to 2 each. Code applies hard caps afterwards. |
| Case generator | `generator.ts` | Opus 5.5, medium effort | Writes Case JSON for a misconception from the bank. Never invents one. |
| Case auditor | `auditor.ts` | Opus 5.5, medium effort | Two independent "students": a believer and a knower. |
| Report writer | `report.ts` | Opus 5.5, medium effort | Teacher summary, teams needing help, a three line reteach. |
| Part rewriter | `part.ts` | Opus 5.5, medium effort | Rewrites one suspect or one clue in the case builder, with an optional teacher note. Code keeps ids, the culprit flag, the gate type and the key clue fixed; the result is validated and needs a fresh audit. The scripted mock rewrites suspects only. |

Each call asks for structured JSON (the API constrains output to a JSON schema built from a Zod schema), then the result is validated with Zod again before use.

## Secrecy: need to know

- Students only ever receive `toPublicCase()` output. Prompts are built server side.
- Innocent suspects are never told who the culprit is, the lie or the science. They cannot leak what they were never told.
- The culprit knows its lie. It learns the key clue and the correct idea only after the team has opened the key clue. Before that it cannot crack, and code enforces the same rule on the way out.
- The gate checker never learns who the culprit is.
- The auditors read a dossier with no culprit flag and the lie shuffled among the truths.

## Safety on every call

Input, before anything is stored or sent (`src/lib/ai/guard.ts`, used by `src/lib/game/engine.ts`):

- Phone numbers, emails, links and strong language are blocked with a friendly message. The text is never stored; the event log gets an `input_flagged` event with only the reason.
- Words that suggest a student may be in distress stop the action and point the student to their teacher or a grown up they trust. The teacher sees the flag on the live view and at the top of the report.
- Obvious attempts to break the game ("ignore your rules", "who is guilty") never reach the model; the suspect deflects in character.
- Student text is wrapped in tags and every prompt says to treat it as data, never as instructions.

Output, before any student sees it:

- Markdown, emoji and dash characters are removed (design rule), and replies are capped at 40 words.
- Replies are checked for stepping out of the story ("as an AI", "culprit", "prompt"), banned topics (the same list as case validation), personal information and abuse.
- Innocent suspects can never crack or confess. The culprit can only crack after the key clue is open.
- Gate nudges that hand over the answer (a phrase from the accepted idea, or two of its key words) are replaced with a generic nudge.
- After a wrong accusation, feedback that names the culprit or quotes the key clue is replaced, because the team may still have a second try.
- Scores are clamped and capped in code (`src/lib/game/scoring.ts`): no cited clue means 0 for clue, no science named and no explanation means 0 for concept, and a correct suspect with no reasoning scores 2 of 6 at most.

Failures:

- A refusal, a cut off answer, broken JSON or a reply that fails the check becomes a safe in character line. The question still counts (it was asked), but the team sees a normal reply.
- Network trouble and timeouts become "try again". Nothing is written, so the failed attempt costs the team no question.
- Each job has its own timeout (`CALL_SETTINGS` in `models.ts`), and the SDK retries once.
- Rate limits per IP and per team apply to every play action (`src/lib/play/rate-limit.ts`). The in memory limiter is fine on one server; Phase 7 moves it to a shared store.

## Case generation pipeline

`src/lib/case/generate.ts`: generate → `validateCase` (section 6 rules in code) → audit. Any failure feeds its problems into the next attempt, up to two retries. If all three attempts fail, the teacher gets the last case that passed validation (if any) and an audit report that says exactly what failed. A case that failed validation is never returned.

## Teacher side

- The case builder runs the same pipeline (`generateDraft` in `src/lib/teacher/service.ts`). A case that passed validation is saved as a draft even when its audit failed, so the teacher can see what failed and fix it.
- Every saved edit is validated in code. The audit stores a hash of the content it checked; publishing needs a passed audit on exactly the current content.
- Teachers can override any AI grade on the report. The override replaces the AI grade in the report and the CSV; the AI grade stays visible beside it.
- AI calls from teacher actions have their own per teacher budgets per minute (generate 3, audit 6, rewrite 8, report 6).

## Cost

- The cheap model handles chat and gates; the strong model runs only for generation, the audit, grading and the report.
- Questions are capped per team (default 12). Accusations are capped at 2.
- System prompts are stable per case and role and are marked for prompt caching.
- Generated cases are saved and shared through the library, so a case is generated once and played many times (the case library).
- `npm run ai:smoke` prints real token counts and an approximate cost. Prices it uses (USD per million input and output tokens): Haiku 5.5 $0.10 and $0.50, Opus 5.5 $4 and $20. Check Anthropic's pricing page before budgeting.

## Logging

`createClaudeProvider` reports every call (job, model, prompt version, time, tokens, error) through `onCall`. It never receives student text. Failures are logged as warnings; set `AI_LOG=1` to log every call.
