# Teacher side

## Sign in

- **LOCAL_MODE** (or no Supabase project): no sign in. Every visitor is the same local teacher, and the desk starts with no classes. Data lives in memory and resets when the server restarts.
- **With Supabase**: email magic link or Google, through Supabase Auth. A `teachers` row is created on first sign in.

Supabase dashboard setup:

1. Authentication → URL configuration: add `https://<your-domain>/auth/callback` (and `http://localhost:3000/auth/callback` for local work) to the redirect URLs.
2. Authentication → Providers: turn on Email. For Google, add the OAuth client id and secret from Google Cloud, with Supabase's callback URL as the authorised redirect.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.

The anon key is only used for auth. All data goes through the service role on the server, with ownership checked in `src/lib/teacher/service.ts`. `src/middleware.ts` refreshes the auth cookie on teacher routes.

## Pages

| Route | What it does |
| --- | --- |
| `/teacher` | Classes with their join codes, add a class, recent sessions. |
| `/teacher/insights` | Every class together: one lesson plan in teaching order (ask, explain, practise, check again) that prints on its own, then the students to help first by name, every wrong idea with its teaching notes and hard questions, classes compared, session by session, and the raw numbers folded at the end. Filter by topic and period (30, 90 or 365 days; 90 is the default). |
| `/teacher/classes/[id]` | The same dashboard for one class, with its code and its running session. |
| `/teacher/run` | Pick a class, a published case and settings, then open the lobby. |
| `/teacher/sessions/[id]` | Live view: join code (and `?view=projector` for the board), start, pause, resume, end (asks first), team cards with who may need help, hints to every team. Polls every 3 seconds. |
| `/teacher/sessions/[id]/report` | Wellbeing flags first, the misconception, caught counts, teams × misconceptions heatmap, score spread, warm up vs last check, summary and reteach plan, standout explanations, per team grades with override. CSV download and print to PDF. |
| `/teacher/cases` | Library and own cases, filtered by grade, topic, wrong idea and language. |
| `/teacher/cases/new` | Topic → wrong idea → setting → the AI writes and audits a draft. |
| `/teacher/cases/[id]` | Full case with secrets, student preview, audit. Drafts: edit any field, rewrite one suspect or clue with AI, audit again, publish. |

## Moving around

- The logo (`src/components/brand/home-link.tsx`) opens the landing page from every screen.
- Back and Forward (`src/components/nav/history-nav.tsx`) sit on every app screen, not on the landing page. With no earlier page, Back opens the page one level up (`src/lib/nav/parent.ts`).
- Screens that hold several steps on one address (the case room, rejoining, the case builder) pass their own steps with `useStepNav` (`src/lib/nav/history.ts`), so Back closes a conversation before it leaves the case.

## State machines

- `src/lib/machines/teacher-session.ts`: lobby → live ⇄ paused → ended → report_ready, with hint sending as a parallel region.
- `src/lib/machines/authoring.ts`: choose_topic → choose_misconception → generating → (generated | generate_failed); a draft routes to preview, needs_fix or published, with editing, auditing, regenerating and publishing in between.

## How insights are counted

`src/lib/teacher/insights.ts` is pure and unit tested. It folds each session with `buildReport`, so teacher overrides count, and `getInsights` in the service loads the data after the ownership check.

- Only finished sessions count. The unit is a team in one session, except in the student list below.
- A team still shows an idea when its newest evidence shows it: the last check, then the accusation (for the idea the case is built on), then the warm up.
- Ideas and questions with evidence from fewer than 3 teams rank below the rest.
- "Your next lesson" uses fixed rules, not AI: the top idea when at least 25% of teams still show it; reasoning when at least 25% of teams that found the culprit missed the science; the hardest question when under half of at least 3 teams opened it on the first try. When there is an idea to teach, the question comes from the same topic, so the plan stays one lesson.
- Locked clue questions show under the wrong idea their case is built on.
- A case is offered for the top idea only if none of the classes on the page has played it. Otherwise the button opens the case builder with that idea chosen (`/teacher/cases/new?idea=<misconception id>`).
- "Students to help first" (`src/lib/teacher/students.ts`) lists names. The only individual evidence is the pick each student makes before the team's first accusation (`individual_answer` events; a student playing alone is judged by the accusation). A student is listed when their newest pick was wrong or more than half of their picks were. Checks and locked clues are answered as a team, so those ideas are always labelled as the team's. The list is left out of the printed plan.
- Students have no accounts, so they are matched by first name inside one class, ignoring case. Two students with one name in the same session are kept apart by team. A student who types a different name counts as someone new.
- A new desk has no sessions, so the page starts empty. The made up sessions in `src/data/fixtures` load only in tests (`TEST_FIXTURES=true`).

## When is a team flagged as needing help?

On the live view, while the case runs: no new activity for 4 minutes, three or more tries on one locked clue that is still locked, or out of questions with no accusation yet. A wellbeing flag always shows first.
