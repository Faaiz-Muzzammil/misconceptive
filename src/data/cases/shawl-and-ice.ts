import "server-only";
import type { SeedCase } from "./types";

/** Case 002 · Heat transfer. Misconception: insulators produce heat. */
export const shawlAndIce: SeedCase = {
  row: {
    id: "00000000-0000-4000-8000-000000000002",
    number: 2,
    slug: "the-shawl-and-the-ice",
    topic_id: "heat_transfer",
    misconception_id: "heat_insulator_makes_heat",
    title: "The Shawl and the Ice",
    hook: "The kulfi for Nani's party has melted.",
    language: "en",
    status: "published",
    is_library: true,
    created_by: null,
    audit_report: null,
    content: {
      title: "The Shawl and the Ice",
      hook: "The kulfi for Nani's party has melted. One tray is a sticky puddle. Who spoiled it?",
      setting: "A family home in Multan, on a hot afternoon before a birthday party.",
      language: "en",
      concept: {
        name: "Heat transfer",
        one_line_truth: "Insulators make no heat. They slow heat moving from hot to cold.",
      },
      misconception: {
        id: "heat_insulator_makes_heat",
        wrong_idea: "Insulators like wool make heat.",
        correct_idea: "Insulators make no heat. They slow heat moving from a hotter thing to a colder thing.",
      },
      suspects: [
        {
          id: "A",
          name: "Sara",
          role: "The cousin",
          what_they_did: "Wrapped both kulfi trays in wool shawls.",
          personality: "Organised and sure of herself. Talks fast.",
          is_culprit: false,
          truths: [
            "I wrapped both trays in Nani's wool shawls at two o'clock.",
            "I wrapped them to keep the kulfi safe until the party.",
            "When I left the room, both trays were still wrapped.",
            "Later, one shawl was folded on the sofa, not on its tray.",
          ],
        },
        {
          id: "B",
          name: "Uncle Tariq",
          role: "The uncle",
          what_they_did: "Took the shawl off one tray.",
          personality: "Loud and cheerful. Sure he is always right.",
          is_culprit: true,
          lie: "Wool makes things warm, so the shawl melted it.",
          truths: [
            "I took the shawl off one tray at three o'clock.",
            "I folded that shawl and put it on the sofa.",
            "I left the tray on the table by the sunny window.",
            "I did not touch the other tray.",
          ],
        },
        {
          id: "C",
          name: "Hamza",
          role: "The brother",
          what_they_did: "Brought the kulfi home from the shop.",
          personality: "Relaxed. A bit sleepy. Honest.",
          is_culprit: false,
          truths: [
            "I rode my bike home from the shop in twenty minutes.",
            "Both trays were frozen hard when I got home.",
            "I put both trays on the table at two o'clock.",
          ],
        },
      ],
      clues: [
        { id: "c1", text: "Both trays were frozen hard at two o'clock.", linked_suspect_id: "C", unlock: { type: "free" } },
        { id: "c2", text: "A wool shawl was folded on the sofa.", linked_suspect_id: "A", unlock: { type: "free" } },
        { id: "c3", text: "Both trays sat on the same table, by the same window.", unlock: { type: "free" } },
        {
          id: "c4",
          text: "The tray still inside a shawl melted the least.",
          unlock: {
            type: "concept_gate",
            question: "Does a wool shawl make heat, or slow heat down?",
            accepted_idea: "Wool makes no heat. It is an insulator that slows heat moving from the warm room into the cold kulfi.",
          },
        },
        {
          id: "c5",
          text: "A thermometer under the shawl read colder than the room.",
          unlock: {
            type: "concept_gate",
            question: "Which way does heat move: from hot to cold, or cold to hot?",
            accepted_idea: "Heat moves from a hotter thing to a colder thing, so heat moves from the warm room into the kulfi.",
          },
        },
      ],
      key_clue_id: "c4",
      solution: {
        culprit_id: "B",
        reasoning_chain: {
          clue: "The tray still inside a shawl melted the least.",
          concept: "Wool makes no heat. It slows heat moving in from the warm room.",
          conclusion: "The uncle took the shawl off, so room heat reached that kulfi faster and it melted.",
        },
      },
      debrief: {
        explanation: "Wool makes no heat. It traps air and slows heat moving through it. A shawl keeps you warm by holding in your body heat, and keeps kulfi cold by keeping room heat out.",
        real_world_link: "Street kulfi sellers wrap their pots in thick cloth for the same reason: to keep the heat out.",
      },
      rubric: {
        clue: [
          "No clue cited, or a clue that does not help.",
          "A useful clue, but not the key one.",
          "Cites the key clue: the wrapped tray melted the least.",
        ],
        concept: [
          "No science idea, or the wrong idea that wool makes heat.",
          "Says wool keeps things the same, but not why.",
          "Explains that wool makes no heat and slows heat moving in.",
        ],
        conclusion: [
          "Wrong suspect, or no reason given.",
          "Right suspect, but a weak link to the clue.",
          "Right suspect, clearly linked: no shawl, so room heat got in faster.",
        ],
      },
    },
  },

  script: {
    concept_keywords: [
      ["slow", "stop", "block", "keep", "trap", "insulat"],
      ["heat", "warm", "garmi", "hot"],
    ],
    key_clue_keywords: [
      ["shawl", "wrap", "wool", "covered"],
      ["least", "less", "slower", "frozen", "melted"],
    ],
    misconception_keywords: [["make heat", "makes heat", "makes things warm", "gives heat", "produce heat", "wool is warm"]],
    crack_line: "The wrapped tray melted least? So the shawl kept the heat out... Oh. I took it off. I melted Nani's kulfi.",
    culprit_defence: "Wool makes things warm. That is why we wear shawls in winter! The shawl melted it.",
    deflections: {
      A: "I do not have time for that. Ask me about the trays.",
      B: "Ho ho, clever question! But let us talk about the kulfi, beta.",
      C: "Huh? I just brought the kulfi. Ask me about that.",
    },
    nothing_more: {
      A: "That is everything. I wrapped them properly, I promise.",
      B: "I have told you everything. Wool makes things warm. Simple.",
      C: "That is all I know. Can I go nap now?",
    },
    starters: {
      A: ["Why did you wrap the trays?", "Were both trays wrapped when you left?"],
      B: ["What did you do with the shawl?", "Where did you put the tray?"],
      C: ["Were the trays frozen when you got home?", "How long did the ride take?"],
    },
    gates: {
      c4: {
        groups: [
          ["slow", "stop", "block", "keep", "trap", "insulat", "no heat", "not make", "does not make", "doesnt make"],
          ["heat", "warm", "garmi"],
        ],
        nudge: "Close. Does the shawl make heat itself, or does it change how fast heat moves?",
      },
      c5: {
        groups: [
          ["hot to cold", "hotter to colder", "warm to cold", "room to", "into the kulfi", "into the ice"],
        ],
        nudge: "Think about a cup of hot tea on a cold day. Which way does the heat go?",
      },
    },
  },

  check: [
    {
      id: "q1",
      prompt: "You wrap a cold drink can in a wool scarf. After one hour, how does it compare with an unwrapped can?",
      answers: [
        { id: "a", text: "It is warmer", correct: false, misconception_id: "heat_insulator_makes_heat" },
        { id: "b", text: "It is colder", correct: true },
        { id: "c", text: "They are the same", correct: false },
      ],
      reasons: [
        { id: "r1", text: "Wool makes heat, so it warms the can.", correct: false, misconception_id: "heat_insulator_makes_heat" },
        { id: "r2", text: "Wool slows heat moving in from the room.", correct: true },
        { id: "r3", text: "Wool makes cold.", correct: false, misconception_id: "heat_cold_flows" },
      ],
    },
    {
      id: "q2",
      prompt: "Why does a blanket keep you warm at night?",
      answers: [
        { id: "a", text: "The blanket makes heat", correct: false, misconception_id: "heat_insulator_makes_heat" },
        { id: "b", text: "The blanket holds in your own heat", correct: true },
      ],
      reasons: [
        { id: "r1", text: "Blankets are warm things by themselves.", correct: false, misconception_id: "heat_insulator_makes_heat" },
        { id: "r2", text: "Your body makes heat, and the blanket slows it escaping.", correct: true },
      ],
    },
    {
      id: "q3",
      prompt: "A metal spoon and a wooden spoon sit in the same room all day. Which is colder?",
      answers: [
        { id: "a", text: "The metal spoon", correct: false, misconception_id: "heat_metal_is_colder" },
        { id: "b", text: "The wooden spoon", correct: false },
        { id: "c", text: "Both are the same temperature", correct: true },
      ],
      reasons: [
        { id: "r1", text: "Metal is a cold material.", correct: false, misconception_id: "heat_metal_is_colder" },
        { id: "r2", text: "Things in one room reach the same temperature. Metal only feels colder.", correct: true },
        { id: "r3", text: "Wood makes its own heat.", correct: false, misconception_id: "heat_insulator_makes_heat" },
      ],
    },
  ],
};
