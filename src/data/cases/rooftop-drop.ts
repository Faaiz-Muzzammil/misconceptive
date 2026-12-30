import "server-only";
import type { SeedCase } from "./types";

/** Case 003 · Gravity and falling. Misconception: mass decides fall speed. */
export const rooftopDrop: SeedCase = {
  row: {
    id: "00000000-0000-4000-8000-000000000003",
    number: 3,
    slug: "the-rooftop-drop",
    topic_id: "gravity_falling",
    misconception_id: "grav_heavier_falls_faster",
    title: "The Rooftop Drop",
    hook: "The science fair results board is wrong.",
    language: "en",
    status: "published",
    is_library: true,
    created_by: null,
    audit_report: null,
    content: {
      title: "The Rooftop Drop",
      hook: "The science fair results board is wrong. The wrong team won the prize. Who wrote a false result?",
      setting: "A school in Faisalabad on science fair day. Two balls were dropped from the roof.",
      language: "en",
      concept: {
        name: "Gravity and falling",
        one_line_truth: "Without much air in the way, heavy and light things fall at the same rate.",
      },
      misconception: {
        id: "grav_heavier_falls_faster",
        wrong_idea: "Heavier things always fall faster.",
        correct_idea: "When air barely slows them, all objects fall at the same rate, whatever their mass.",
      },
      suspects: [
        {
          id: "A",
          name: "Zara",
          role: "The timekeeper",
          what_they_did: "Timed both drops with a stopwatch.",
          personality: "Exact and calm. Likes numbers.",
          is_culprit: false,
          truths: [
            "I timed both balls with my stopwatch.",
            "Both balls took about one second to land.",
            "I wrote both times on a page and gave it to the captain.",
          ],
        },
        {
          id: "B",
          name: "Usman",
          role: "The club captain",
          what_they_did: "Wrote the results on the board.",
          personality: "Confident and busy. Hates being questioned.",
          is_culprit: true,
          lie: "Heavier things always fall faster, so the cricket ball landed first.",
          truths: [
            "I wrote the results on the board.",
            "During the drop, I was talking to the judges.",
            "Zara gave me a page of times.",
            "The cricket ball is much heavier than the tennis ball.",
          ],
        },
        {
          id: "C",
          name: "Hira",
          role: "The camera girl",
          what_they_did: "Filmed the drop on her phone.",
          personality: "Cheerful and chatty. Notices small things.",
          is_culprit: false,
          truths: [
            "I filmed the drop from the ground.",
            "My phone can record in slow motion.",
            "Nobody asked to see my video before the results went up.",
          ],
        },
      ],
      clues: [
        { id: "c1", text: "The board says the cricket ball landed first.", unlock: { type: "free" } },
        { id: "c2", text: "The stopwatch page shows the same time for both balls.", linked_suspect_id: "A", unlock: { type: "free" } },
        { id: "c3", text: "The judges' table faces away from the roof.", linked_suspect_id: "B", unlock: { type: "free" } },
        {
          id: "c4",
          text: "Slow motion video: both balls hit the ground together.",
          linked_suspect_id: "C",
          unlock: {
            type: "concept_gate",
            question: "If air barely slows them, does a heavy ball fall faster than a light one?",
            accepted_idea: "No. Gravity makes all objects speed up at the same rate, so a heavy and a light ball dropped together land together.",
          },
        },
        {
          id: "c5",
          text: "A flat paper sheet fell slowly. A crumpled paper ball did not.",
          unlock: {
            type: "concept_gate",
            question: "Why does a flat sheet of paper fall slowly?",
            accepted_idea: "Air pushes against its wide, flat surface (air resistance). It is not slow just because it is light.",
          },
        },
      ],
      key_clue_id: "c4",
      solution: {
        culprit_id: "B",
        reasoning_chain: {
          clue: "Slow motion video shows both balls landed together.",
          concept: "Mass does not decide fall speed. Gravity speeds up all objects at the same rate.",
          conclusion: "The captain wrote what he believed, not what happened, so the board is wrong.",
        },
      },
      debrief: {
        explanation: "Gravity pulls harder on heavy things, but heavy things are also harder to speed up. The two cancel out, so all objects fall at the same rate. Only air makes wide, light things like paper fall slower.",
        real_world_link: "Drop a 5 rupee coin and a 10 rupee coin together. They hit the floor at the same moment.",
      },
      rubric: {
        clue: [
          "No clue cited, or a clue that does not help.",
          "A useful clue, like the stopwatch times, but not the key one.",
          "Cites the key clue: the slow motion video shows both landed together.",
        ],
        concept: [
          "No science idea, or the wrong idea that heavier means faster.",
          "Says they fall the same, but not why.",
          "Explains that mass does not decide fall speed when air barely matters.",
        ],
        conclusion: [
          "Wrong suspect, or no reason given.",
          "Right suspect, but a weak link to the clue.",
          "Right suspect, clearly linked: he wrote a belief, the video shows the truth.",
        ],
      },
    },
  },

  script: {
    concept_keywords: [
      ["same", "together", "equal", "barabar", "doesnt matter", "does not matter", "not depend"],
      ["fall", "drop", "speed", "rate", "gravity", "mass", "heavy", "weight"],
    ],
    key_clue_keywords: [
      ["video", "slow motion", "film", "camera"],
      ["together", "same time", "same moment", "both"],
    ],
    misconception_keywords: [["heavier fall", "heavy fall", "heavier things fall faster", "heavy things fall faster", "heavier is faster", "heavier ball fall"]],
    crack_line: "The video shows them landing together? And weight does not change the fall... I did not even watch. I wrote what I believed. I will fix the board.",
    culprit_defence: "Heavier things always fall faster. A cricket ball is heavier. Obviously it landed first.",
    deflections: {
      A: "That is not a useful question. Ask me about the times.",
      B: "I am very busy. Ask about the results, or let me go.",
      C: "Haha, funny! But ask me about my video instead.",
    },
    nothing_more: {
      A: "I have told you every number I have.",
      B: "I have nothing more to say. The board is correct.",
      C: "That is all, I think! I filmed, and that is it.",
    },
    starters: {
      A: ["What times did you record?", "Who did you give the times to?"],
      B: ["How did you decide what to write?", "Where were you during the drop?"],
      C: ["What did your video show?", "Did anyone watch your video?"],
    },
    gates: {
      c4: {
        groups: [
          ["no", "same", "together", "equal", "barabar", "not faster", "doesnt", "does not"],
          ["fall", "rate", "speed", "gravity", "land", "mass", "heavy", "weight"],
        ],
        nudge: "Close. Does the mass of a ball change how fast gravity speeds it up?",
      },
      c5: {
        groups: [
          ["air", "hawa"],
          ["push", "resist", "wide", "flat", "surface", "slow"],
        ],
        nudge: "Good thinking. What is pushing against the flat sheet as it falls?",
      },
    },
  },

  check: [
    {
      id: "q1",
      prompt: "A cricket ball and a tennis ball are dropped together from a roof. Which lands first?",
      answers: [
        { id: "a", text: "The cricket ball", correct: false, misconception_id: "grav_heavier_falls_faster" },
        { id: "b", text: "The tennis ball", correct: false },
        { id: "c", text: "They land at the same time", correct: true },
      ],
      reasons: [
        { id: "r1", text: "Heavier things fall faster.", correct: false, misconception_id: "grav_heavier_falls_faster" },
        { id: "r2", text: "Gravity speeds up all objects at the same rate.", correct: true },
        { id: "r3", text: "Lighter things are easier to move, so they fall faster.", correct: false },
      ],
    },
    {
      id: "q2",
      prompt: "A flat sheet of paper falls slower than a stone. Why?",
      answers: [
        { id: "a", text: "The paper is lighter", correct: false, misconception_id: "grav_light_things_float" },
        { id: "b", text: "Air pushes against the wide paper", correct: true },
      ],
      reasons: [
        { id: "r1", text: "Light things always fall slowly.", correct: false, misconception_id: "grav_light_things_float" },
        { id: "r2", text: "Air resistance slows wide, flat things.", correct: true },
      ],
    },
    {
      id: "q3",
      prompt: "The Moon has no air. A hammer and a feather are dropped there together. What happens?",
      answers: [
        { id: "a", text: "The hammer lands first", correct: false, misconception_id: "grav_heavier_falls_faster" },
        { id: "b", text: "They land together", correct: true },
        { id: "c", text: "The feather floats away", correct: false, misconception_id: "grav_needs_air" },
      ],
      reasons: [
        { id: "r1", text: "There is no gravity without air.", correct: false, misconception_id: "grav_needs_air" },
        { id: "r2", text: "With no air to slow the feather, both fall at the same rate.", correct: true },
        { id: "r3", text: "Heavy things fall faster everywhere.", correct: false, misconception_id: "grav_heavier_falls_faster" },
      ],
    },
  ],
};
