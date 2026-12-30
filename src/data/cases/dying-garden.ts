import "server-only";
import type { SeedCase } from "./types";

/** Case 001 · The reference case from the proposal. Seed exactly. */
export const dyingGarden: SeedCase = {
  row: {
    id: "00000000-0000-4000-8000-000000000001",
    number: 1,
    slug: "the-dying-garden",
    topic_id: "photosynthesis",
    misconception_id: "photo_food_from_soil",
    title: "The Dying Garden",
    hook: "Mr. Rashid's plants are dying.",
    language: "en",
    status: "published",
    is_library: true,
    created_by: null,
    audit_report: null,
    content: {
      title: "The Dying Garden",
      hook: "Mr. Rashid's plants are dying. Some leaves have turned yellow. Who is to blame?",
      setting: "A small home garden in Lahore, in early spring.",
      language: "en",
      concept: {
        name: "Photosynthesis",
        one_line_truth: "Plants make their own food using sunlight.",
      },
      misconception: {
        id: "photo_food_from_soil",
        wrong_idea: "Plants get their food from the soil.",
        correct_idea: "Plants make their own food in their leaves, using sunlight, water and carbon dioxide from the air. Soil gives water and minerals, not food.",
      },
      suspects: [
        {
          id: "A",
          name: "Bilal",
          role: "The gardener",
          what_they_did: "Watered the plants every morning.",
          personality: "Proud of his work. Careful. A little defensive.",
          is_culprit: false,
          truths: [
            "I water every pot every morning, before eight o'clock.",
            "Every plant gets the same amount of water.",
            "The plants by the wall were green last week.",
            "On Tuesday I saw a black sheet over some pots by the wall.",
          ],
        },
        {
          id: "B",
          name: "Kamran",
          role: "The neighbour",
          what_they_did: "Put a black sheet on them.",
          personality: "Confident and friendly. Explains things quickly.",
          is_culprit: true,
          lie: "Plants get food from soil. The sheet did nothing.",
          truths: [
            "I put a black sheet over the pots by my wall on Tuesday.",
            "I wanted to keep dust off my car, so I hung the sheet there.",
            "The sheet stayed there for six days.",
            "I never touched the soil or the water.",
          ],
        },
        {
          id: "C",
          name: "Ali",
          role: "The son",
          what_they_did: "Added extra soil to the pots.",
          personality: "Shy. Worried that he caused the problem.",
          is_culprit: false,
          truths: [
            "I added fresh soil to all the pots, not just some.",
            "I did it on Sunday, before any leaf turned yellow.",
            "The pots in the sunny corner got new soil too, and they are still green.",
          ],
        },
      ],
      clues: [
        { id: "c1", text: "Every pot got the same water each morning.", linked_suspect_id: "A", unlock: { type: "free" } },
        { id: "c2", text: "Fresh soil was added to every pot on Sunday.", linked_suspect_id: "C", unlock: { type: "free" } },
        { id: "c3", text: "A black sheet lay folded behind the garden wall.", linked_suspect_id: "B", unlock: { type: "free" } },
        {
          id: "c4",
          text: "Only the covered plants turned yellow.",
          unlock: {
            type: "concept_gate",
            question: "What do plants need to make their own food?",
            accepted_idea: "Plants need sunlight (light) to make their own food in their leaves, together with water and carbon dioxide from the air.",
          },
        },
        {
          id: "c5",
          text: "Yellow leaves had lost most of their green colour.",
          unlock: {
            type: "concept_gate",
            question: "Which part of a plant makes its food?",
            accepted_idea: "The leaves make the food. Their green substance (chlorophyll) traps sunlight.",
          },
        },
      ],
      key_clue_id: "c4",
      solution: {
        culprit_id: "B",
        reasoning_chain: {
          clue: "Only the covered plants turned yellow.",
          concept: "Plants make food from sunlight. No sunlight, no food.",
          conclusion: "Wrong. No sunlight, no food. The neighbour's sheet blocked the light, so those plants starved.",
        },
      },
      debrief: {
        explanation: "Plants make their own food in their leaves. They use sunlight, water and air to do it. Soil gives water and minerals, but it is not food.",
        real_world_link: "A pot plant kept in a dark room turns pale and weak, even with good soil and water.",
      },
      rubric: {
        clue: [
          "No clue cited, or a clue that does not help.",
          "A useful clue, but not the key one.",
          "Cites the key clue: only the covered plants turned yellow.",
        ],
        concept: [
          "No science idea, or the wrong idea that food comes from soil.",
          "Mentions sunlight, but does not link it to making food.",
          "Explains that plants make their own food using sunlight.",
        ],
        conclusion: [
          "Wrong suspect, or no reason given.",
          "Right suspect, but a weak link to the clue.",
          "Right suspect, clearly linked: the sheet blocked light, so no food.",
        ],
      },
    },
  },

  script: {
    concept_keywords: [
      ["sun", "light", "dhoop", "roshni"],
      ["food", "make", "photosynth", "sugar", "khana", "glucose"],
    ],
    key_clue_keywords: [
      ["cover", "sheet", "dark", "shade"],
      ["yellow", "only", "dying", "died"],
    ],
    misconception_keywords: [["soil", "mitti", "ground", "fertili"]],
    crack_line: "The covered ones only? And no light means no food... Fine. My sheet blocked their sunlight. I am sorry, Mr. Rashid.",
    culprit_defence: "Plants get food from soil. Everyone knows that. My sheet did nothing to them.",
    deflections: {
      A: "I only know about watering and plants. Ask me about the garden.",
      B: "Ha! I do not play games. Ask me about the garden, if you must.",
      C: "Um, I do not know about that. Can you ask about the plants?",
    },
    nothing_more: {
      A: "I have told you all I know. I water. That is my job.",
      B: "I have said everything. The sheet did nothing.",
      C: "That is all I know. Please believe me.",
    },
    starters: {
      A: ["How often do you water the plants?", "Did every plant get the same water?"],
      B: ["What did you put over the plants?", "Why did you cover the pots?"],
      C: ["Which pots got new soil?", "When did you add the soil?"],
    },
    gates: {
      c4: {
        groups: [
          ["sun", "light", "dhoop", "roshni"],
          ["food", "make", "photosynth", "sugar", "khana", "glucose"],
        ],
        nudge: "You are close. What do plants use to make their food? Think about the sky.",
      },
      c5: {
        groups: [
          ["leaf", "leaves", "patta", "patte"],
          ["green", "chlorophyll", "sun", "light"],
        ],
        nudge: "Good start. Which green part of the plant catches the light?",
      },
    },
  },

  check: [
    {
      id: "q1",
      prompt: "A big tree grew from a tiny seed. Where did most of its food come from?",
      answers: [
        { id: "a", text: "From the soil", correct: false, misconception_id: "photo_food_from_soil" },
        { id: "b", text: "The tree made it in its leaves", correct: true },
        { id: "c", text: "From the water alone", correct: false },
      ],
      reasons: [
        { id: "r1", text: "Roots take food out of the soil.", correct: false, misconception_id: "photo_food_from_soil" },
        { id: "r2", text: "Leaves use sunlight, water and air to make food.", correct: true },
        { id: "r3", text: "Water is what plants eat.", correct: false },
      ],
    },
    {
      id: "q2",
      prompt: "Two plants get the same soil and water. One is kept in a dark cupboard. What happens to it?",
      answers: [
        { id: "a", text: "It stays as healthy as the other", correct: false, misconception_id: "photo_food_from_soil" },
        { id: "b", text: "It grows weak and pale", correct: true },
      ],
      reasons: [
        { id: "r1", text: "Soil and water are all a plant needs.", correct: false, misconception_id: "photo_food_from_soil" },
        { id: "r2", text: "Without light, the plant cannot make food.", correct: true },
        { id: "r3", text: "The dark makes the soil go bad.", correct: false },
      ],
    },
    {
      id: "q3",
      prompt: "A farmer adds fertiliser to a field. Is fertiliser the plants' food?",
      answers: [
        { id: "a", text: "Yes", correct: false, misconception_id: "photo_fertiliser_is_food" },
        { id: "b", text: "No", correct: true },
      ],
      reasons: [
        { id: "r1", text: "Fertiliser is what plants eat to grow.", correct: false, misconception_id: "photo_fertiliser_is_food" },
        { id: "r2", text: "Fertiliser gives minerals, but plants make their own food.", correct: true },
      ],
    },
  ],
};
