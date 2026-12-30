# Misconceptive

**Solve the case. Learn the science.**

Misconceptive is an AI science mystery game for grades 6 to 8 in Pakistan. Teams of three question AI suspects about a small, everyday mystery. The guilty suspect's lie is a common science misconception, so the only reliable way to catch them is to know the correct science.

**Live site:** https://misconceptive.vercel.app

The live site currently runs in local mode, with scripted AI replies and an open teacher desk that needs no sign in. Do not enter real student data there.

## How it works

1. **The teacher runs a session.** They pick a class, a case and settings, then share the join code.
2. **Teams join on a phone.** Students need no account.
3. **Teams investigate.** They question three suspects and collect clues. Some clues stay locked until the team explains the right science idea in their own words.
4. **Teams accuse.** An accusation needs a suspect, a clue and the science behind it. By default, teams have 12 questions and two accusations.
5. **The reasoning is graded.** Clue, concept and conclusion score 0 to 2 each. The right suspect with no reasoning scores 2 out of 6 at most, so guessing does not win.
6. **The teacher gets a report.** It shows which misconceptions each team caught or missed, who may need help and what to reteach.

## What is included

**For students**

- Three ready cases: The Dying Garden (photosynthesis), The Shawl and the Ice (heat transfer) and The Rooftop Drop (gravity)
- Screens designed for a 360×640 phone
- Light and dark themes, with support for reduced motion

**For teachers**

- A live view of every team, with pause, hints and a projector screen
- Reports with a misconception heatmap, grade override, CSV download and print to PDF
- Insights across classes, with a suggested next lesson
- A case builder: the AI writes and audits a draft, then the teacher edits and publishes it

English is the only active language. Roman Urdu and Urdu script are prepared in the code but switched off.

## Tech stack

| Area | Tools |
| --- | --- |
| App | Next.js 15 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, Motion, anime.js, next-intl |
| Game state | XState |
| Data and sign in | Supabase, or an in-memory store for local work |
| AI | Anthropic API, or a scripted mock for local work |
| Validation | Zod |
| Tests | Vitest, Playwright |
| Hosting | Vercel |

## Getting started

You need Node.js 20 or newer and npm.

```bash
git clone https://github.com/Faaiz-Muzzammil/misconceptive.git
cd misconceptive
npm install
npm run dev
```

Open http://localhost:3000. No keys or database are needed: without them the app starts in local mode.

To try a full game on your own machine:

1. Open `/teacher` and add a class.
2. Run a case from `/teacher/run`.
3. Open `/play` in a private window and enter the join code.

Local mode keeps data in memory, so it resets when the server restarts.

## Configuration

Put settings in a file named `.env.local` in the project root. Git ignores this file. Never commit real keys.

| Variable | Purpose |
| --- | --- |
| `LOCAL_MODE` | `true` forces the scripted AI and local data. When unset, local mode turns on if the AI or Supabase keys are missing. |
| `ANTHROPIC_API_KEY` | Turns on real AI when `LOCAL_MODE` is not `true`. Server only. |
| `AI_PROVIDER` | Optional override for which AI runs. See [docs/ai.md](docs/ai.md). |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public key, used only for teacher sign in. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service key. Server only. |
| `SESSION_SECRET` | Signs the team cookie. At least 32 characters. Required outside local mode. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Optional Upstash Redis. Shares local mode data between server instances. |

### Running with real data and AI

1. Create a Supabase project and run the files in `supabase/migrations` in order.
2. Run `supabase/seed.sql` to load the topics, misconceptions and cases.
3. Set up teacher sign in by following [docs/teacher.md](docs/teacher.md).
4. Set the Anthropic key, the three Supabase variables and `SESSION_SECRET`. Leave `LOCAL_MODE` unset.
5. Run `npm run ai:smoke` to check the AI. This makes paid API calls.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run build` | Builds for production |
| `npm start` | Serves the production build |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Runs the browser tests against the development server |
| `npm run test:e2e:prod` | Builds the app, then runs the browser tests against it |
| `npm run seed:sql` | Regenerates `supabase/seed.sql` from `src/data` |
| `npm run ai:smoke` | Checks the real AI (needs a key and costs money) |

Before the first browser test, run `npx playwright install chromium`.

## Project structure

```
src/app          Pages and API routes
src/components   Interface components
src/data         Cases, misconception bank and website data
src/lib/ai       AI provider, prompts and safety checks
src/lib/case     Case schema, validation, audit and redaction
src/lib/db       Data access: in memory, shared Redis or Supabase
src/lib/game     Game engine, scoring and reports
src/lib/machines State machines for each screen
src/lib/teacher  Teacher service, sign in and insights
messages         Interface text
supabase         Database migrations and seed data
e2e              Browser tests
```

## Safety and fairness

- During a game, the app never sends the culprit, the lie or the solution to a student's device before the case ends.
- Student messages are checked before they reach the AI, and replies are checked before students see them.
- Messages that suggest a student is in distress point them to a trusted adult and flag the team for the teacher.
- AI calls run only on the server, with rate limits and timeouts.
- Teachers can override any AI grade.

**Spoiler warning:** this repository contains the full cases, including their answers.

## More documentation

- [AI: jobs, safety and cost](docs/ai.md)
- [Teacher side: sign in, pages and insights](docs/teacher.md)
- [Discovery: personas and design reasoning](docs/discovery.md)
