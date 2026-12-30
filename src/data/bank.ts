import type { Misconception, Topic } from "@/lib/domain";

/**
 * Curated misconception bank (brief gap 2). The case generator must pick a
 * misconception from here and never invent one. Admins edit this bank.
 *
 * Sources are well known research on student ideas in science. They should be
 * checked against the originals before launch. `curriculum_ref` values are
 * editable placeholders that map each topic to the National Curriculum of
 * Pakistan; confirm the grade and unit with a teacher.
 */

const DRIVER = "Driver et al., Making Sense of Secondary Science (1994)";
const LEWIS_LINN = "Lewis & Linn, Heat energy and temperature concepts of adolescents, adults, and experts (1994)";
const ERICKSON = "Erickson, Children's conceptions of heat and temperature (1979)";
const HALLOUN = "Halloun & Hestenes, Common sense concepts about motion (1985)";
const THIN_AIR = "Schneps & Sadler, Lessons from Thin Air (1997)";

export const topics: Topic[] = [
  {
    id: "photosynthesis",
    subject: "science",
    grade: 7,
    unit: "Plants and their nutrition",
    concept: "Photosynthesis",
    curriculum_ref: "National Curriculum of Pakistan 2023 · General Science · Grade 7 · Nutrition in plants",
  },
  {
    id: "heat_transfer",
    subject: "science",
    grade: 6,
    unit: "Heat and temperature",
    concept: "Heat transfer and insulation",
    curriculum_ref: "National Curriculum of Pakistan 2023 · General Science · Grade 6 · Heat and its transfer",
  },
  {
    id: "gravity_falling",
    subject: "science",
    grade: 8,
    unit: "Forces and motion",
    concept: "Gravity and falling objects",
    curriculum_ref: "National Curriculum of Pakistan 2023 · General Science · Grade 8 · Gravitational force",
  },
];

export const misconceptions: Misconception[] = [
  // Photosynthesis
  {
    id: "photo_food_from_soil",
    topic_id: "photosynthesis",
    wrong_idea: "Plants get their food from the soil.",
    correct_idea: "Plants make their own food in their leaves, using sunlight, water and carbon dioxide from the air. Soil gives water and minerals, not food.",
    why_students_believe_it: "Roots grow into the soil, plants die in bad soil, and fertiliser is often called plant food.",
    probe_question: "A big tree grew from a tiny seed. Where did the stuff to build it come from?",
    source: DRIVER,
  },
  {
    id: "photo_fertiliser_is_food",
    topic_id: "photosynthesis",
    wrong_idea: "Fertiliser is food for plants.",
    correct_idea: "Fertiliser adds minerals that help a plant stay healthy. The plant still makes its own food by photosynthesis.",
    why_students_believe_it: "Packets and shopkeepers call fertiliser plant food, and plants grow better with it.",
    probe_question: "If a plant gets fertiliser but no light, will it grow well?",
    source: DRIVER,
  },
  {
    id: "photo_light_is_food",
    topic_id: "photosynthesis",
    wrong_idea: "Sunlight is the plant's food.",
    correct_idea: "Sunlight gives the energy. The plant uses it to make sugar, and the sugar is the food.",
    why_students_believe_it: "Plants need light to live, so light feels like what they eat.",
    probe_question: "What does a plant make in its leaves when the sun shines on them?",
    source: DRIVER,
  },
  {
    id: "photo_mass_from_soil",
    topic_id: "photosynthesis",
    wrong_idea: "Most of a tree's mass comes from the soil.",
    correct_idea: "Most of a tree's mass comes from carbon dioxide taken from the air during photosynthesis.",
    why_students_believe_it: "Air feels like nothing, and soil is the only solid thing a plant touches.",
    probe_question: "If you weigh the soil in a pot before and after a plant grows, how much does it change?",
    source: THIN_AIR,
  },

  // Heat transfer
  {
    id: "heat_insulator_makes_heat",
    topic_id: "heat_transfer",
    wrong_idea: "Insulators like wool make heat.",
    correct_idea: "Insulators make no heat. They slow heat moving from a hotter thing to a colder thing.",
    why_students_believe_it: "We call sweaters and shawls warm clothes, and we feel warm when we wear them.",
    probe_question: "Would a wool shawl help ice melt faster, or keep it frozen longer?",
    source: LEWIS_LINN,
  },
  {
    id: "heat_cold_flows",
    topic_id: "heat_transfer",
    wrong_idea: "Cold moves into things and makes them cold.",
    correct_idea: "Only heat moves, from hotter to colder. A thing gets cold when heat leaves it.",
    why_students_believe_it: "People say the cold is coming in, and ice feels like it gives out cold.",
    probe_question: "When you hold ice, does cold go into your hand, or heat go out of it?",
    source: ERICKSON,
  },
  {
    id: "heat_metal_is_colder",
    topic_id: "heat_transfer",
    wrong_idea: "Metal is colder than wood in the same room.",
    correct_idea: "Both are the same temperature. Metal feels colder because it carries heat away from your hand faster.",
    why_students_believe_it: "A metal chair feels much colder to touch than a wooden one.",
    probe_question: "A metal spoon and a wooden spoon sit in one room all day. Which is colder?",
    source: LEWIS_LINN,
  },
  {
    id: "heat_equals_temperature",
    topic_id: "heat_transfer",
    wrong_idea: "Heat and temperature are the same thing.",
    correct_idea: "Temperature is how hot something is. Heat is energy that moves because of a temperature difference.",
    why_students_believe_it: "In daily talk we use hot, heat and temperature to mean the same thing.",
    probe_question: "A cup and a bucket of water are both at 60 degrees. Which holds more heat energy?",
    source: ERICKSON,
  },

  // Gravity and falling
  {
    id: "grav_heavier_falls_faster",
    topic_id: "gravity_falling",
    wrong_idea: "Heavier things always fall faster.",
    correct_idea: "When air barely slows them, all objects fall at the same rate, whatever their mass.",
    why_students_believe_it: "A stone falls faster than a feather, but that is because air slows the feather.",
    probe_question: "Drop a cricket ball and a tennis ball together. Which lands first?",
    source: HALLOUN,
  },
  {
    id: "grav_light_things_float",
    topic_id: "gravity_falling",
    wrong_idea: "Light things fall slowly because they are light.",
    correct_idea: "Wide, light things fall slowly because air pushes on them. Crumple a paper sheet and it falls fast.",
    why_students_believe_it: "Paper and feathers drift down, and they are light, so lightness seems to be the reason.",
    probe_question: "Why does a crumpled paper ball fall faster than a flat sheet of the same paper?",
    source: DRIVER,
  },
  {
    id: "grav_needs_air",
    topic_id: "gravity_falling",
    wrong_idea: "There is no gravity where there is no air.",
    correct_idea: "Gravity does not need air. The Moon has no air, but things there still fall down.",
    why_students_believe_it: "Astronauts float in space, and space has no air, so the two seem linked.",
    probe_question: "On the Moon there is no air. If you drop a hammer there, what happens?",
    source: DRIVER,
  },
  {
    id: "grav_only_when_falling",
    topic_id: "gravity_falling",
    wrong_idea: "Gravity only pulls on things while they are falling.",
    correct_idea: "Gravity pulls on everything all the time. A book on a table is pulled down; the table pushes back up.",
    why_students_believe_it: "We only notice gravity when something drops.",
    probe_question: "Is gravity pulling on a book that is resting on a table?",
    source: DRIVER,
  },
];

export function getMisconception(id: string): Misconception | undefined {
  return misconceptions.find((m) => m.id === id);
}
