# Discovery · Personas and gap synthesis

**Method:** Assumption based proto personas, built from the project brief and proposal. No interviews have been run yet, so there are no participant quotes. Every persona trait below is a hypothesis to test with at least 3 teachers and 2 student groups before launch.
**Date:** 6 December 2026

## Executive summary

Misconceptive has to work for a teacher with one projector, 40 students and patchy data, and for teams of three sharing one cheap phone. The game only teaches if guessing loses to reasoning, so the design choices that matter most are: limited accusations that must cite a clue and a concept, gates that need the right idea, and a teacher report that names the exact misconception each team caught or missed. Speed to first play (a class code, no accounts) and a game that runs with no internet decide whether a teacher tries it at all.

## Proto personas

### 1 · Ms. Nadia · science teacher, government girls' school, Multan

| | |
|---|---|
| Context | Teaches grades 6 to 8. 40+ students per class. One projector, school Wi-Fi unreliable, students share a few phones. |
| Goal | Cover the curriculum unit and know who actually understood it before the test. |
| Pains | No time to write activities. Can't tell from right answers who just memorised. Tech that needs logins or setup fails in class. |
| Needs from us | A ready case per curriculum unit. Runs in one period. Big join code on the projector. A report that says which wrong idea is still held and what to reteach. |
| Assumption to test | She will run a case with one phone per team and trust an AI grade if she can override it. |

### 2 · Team "Sherlocks" · three grade 7 students sharing one phone

| | |
|---|---|
| Context | One mid range Android phone, mobile data, mixed English reading levels. One confident talker, one quiet member, one who drifts. |
| Goal | Win the case and beat the other teams. |
| Pains | Long text, English heavy UIs, getting stuck with no way forward, one person doing all the work. |
| Needs from us | Short sentences, starter questions, a visible question counter and timer, hints when stuck, roles so everyone has a job, a clear "SOLVED" moment. |
| Assumption to test | Rotating roles and a one line individual answer keep all three involved. |

### 3 · Admin · the Misconceptive team

| | |
|---|---|
| Context | Curates the misconception bank and the public case library. Small team, no budget. |
| Goal | Every published case is scientifically correct, safe and grade appropriate; AI costs stay near zero. |
| Pains | AI cases that are broken or invent misconceptions. Paying for repeated generation. |
| Needs from us | Bank editor with sources, audit results on every case, shared library and caching, cost caps. |

## Key themes (from the brief's gap list)

### Theme 1 · Trust in AI made content
**Covers gaps:** 1, 2, 3
**Summary:** Teachers will only use a case they believe is correct and safe. AI can make broken cases, invent misconceptions and be jailbroken.
**Implication:** Bank first generation, code validation, an AI audit, teacher preview and edit, and a server side culprit flag that never reaches students.

### Theme 2 · Reasoning, not guessing
**Covers gaps:** 4, 5, 6, 14, 15
**Summary:** Three suspects means a 33% lucky guess; ChatGPT can supply answers; one student can carry the team.
**Implication:** Two accusations, each citing a clue and naming a concept in own words; case specific details only found in app; roles plus individual answers; a hint ladder; a debrief even after a wrong accusation.

### Theme 3 · Fits a real Pakistani classroom
**Covers gaps:** 8, 9, 10, 13
**Summary:** Weak devices and data, child privacy, cost and language.
**Implication:** Mobile first PWA, small JS, one device per team, no student accounts, cached cases, English first with Roman Urdu next.

### Theme 4 · The teacher stays in control
**Covers gaps:** 7, 11, 12
**Summary:** Teachers need to see the room live, prove impact and present without a network.
**Implication:** Live dashboard with pause and hint push, optional pre and post two tier checks, and LOCAL_MODE for running without a network.

## Insights → opportunities

| Insight | Opportunity | Impact | Effort |
|---|---|---|---|
| Teachers can predict the popular wrong answer less than half the time | Report names the exact misconception per team | High | Med |
| A correct guess teaches nothing | Score clue → concept → conclusion; cap guesses at 2/6 | High | Low |
| Setup kills classroom tech | Class code join, no accounts, big projector code | High | Low |
| Lessons fail without internet | LOCAL_MODE with scripted AI | Med | Low (done) |
| Quiet members disengage | Roles plus one line individual answers | Med | Med |

## Recommendations

1. **High** · Keep the first play under 2 minutes from code to briefing. Test it with a real class.
2. **High** · Put the misconception, not the score, at the centre of the teacher report.
3. **Medium** · Pilot the hint costs and question cap (12) with two classes before fixing them.
4. **Lower** · Add Roman Urdu once the English flow is proven.

## Questions for further research

- How many working phones does a typical class actually have?
- Will teachers accept AI grading, and how often will they override it?
- Is 12 questions enough to solve a case, or too many to finish in one period?
- Which curriculum units do teachers most want cases for first?
