/**
 * Public website data. Stats come from the proposal and must not be changed
 * or added to without a source. The competitor cells are to be verified by
 * the team before launch; edit them here only.
 */

export interface Stat {
  id: string;
  value: string;
  /** Numeric part for the scroll counter, when the value is a percentage. */
  count?: number;
  label: string;
  source: string;
}

export const problemStats: { headline: Stat; rows: Stat[] } = {
  headline: {
    id: "pisa",
    value: "1 in 4",
    label: "15 year olds can't use basic science to explain everyday things.",
    source: "OECD, PISA 2025 Results (2026)",
  },
  rows: [
    {
      id: "one_wrong_answer",
      value: "60%",
      count: 60,
      label: "of key middle school science questions had one popular wrong answer.",
      source: "Sadler & Sonnert, 2016",
    },
    {
      id: "teacher_prediction",
      value: "43%",
      count: 43,
      label: "is how often teachers could predict that wrong answer.",
      source: "Sadler & Sonnert, 2016",
    },
    {
      id: "ai_schoolwork",
      value: "54%",
      count: 54,
      label: "of US teens now use AI chatbots for schoolwork.",
      source: "Pew Research Center, 2026",
    },
  ],
};

export type Support = "does" | "partly" | "doesnt";

export interface CompetitorRow {
  tool: string;
  science_lies: Support;
  checks_reasoning: Support;
  teacher_report: Support;
  local_curriculum: Support;
  highlight?: boolean;
}

export const competitorColumns = [
  { key: "science_lies", label: "Science lies" },
  { key: "checks_reasoning", label: "Checks reasoning" },
  { key: "teacher_report", label: "Teacher report" },
  { key: "local_curriculum", label: "Local curriculum" },
] as const;

export const supportLabel: Record<Support, string> = {
  does: "Does",
  partly: "Partly",
  doesnt: "Doesn't",
};

export const competitors: CompetitorRow[] = [
  { tool: "MagicSchool mystery chatbots", science_lies: "partly", checks_reasoning: "doesnt", teacher_report: "doesnt", local_curriculum: "doesnt" },
  { tool: "SchoolAI witness chatbots", science_lies: "partly", checks_reasoning: "partly", teacher_report: "partly", local_curriculum: "doesnt" },
  { tool: "Breakout EDU escape rooms", science_lies: "doesnt", checks_reasoning: "doesnt", teacher_report: "doesnt", local_curriculum: "doesnt" },
  { tool: "Khanmigo AI tutor", science_lies: "doesnt", checks_reasoning: "does", teacher_report: "partly", local_curriculum: "doesnt" },
  { tool: "Misconceptive", science_lies: "does", checks_reasoning: "does", teacher_report: "does", local_curriculum: "does", highlight: true },
];

export const team = ["Faaiz Muzzammil", "Tayyaba Naseem", "Minahil Fatima", "Eisha Rao"];

export const course = {
  name: "Role of Tech in Learning",
  instructor: "Sara Tariq Sheikh",
};
