import type { ClassRow, SessionRow } from "@/lib/domain";
import { LOCAL_TEACHER_ID } from "@/lib/teacher/local";

/**
 * Test fixtures: classes and live sessions, one per seeded case. Loaded only
 * when TEST_FIXTURES=true, which the unit and end to end tests set. The app
 * itself starts with no classes. Join codes use the class code alphabet (no
 * I, O, 0 or 1).
 */
const settings = {
  timer_minutes: 25,
  max_questions: 12,
  max_accusations: 2,
  hints_on: true,
  pre_post_check_on: true,
} as const;

export const fixtureClasses: ClassRow[] = [
  { id: "00000000-0000-4000-b000-000000000001", teacher_id: LOCAL_TEACHER_ID, name: "Class · Grade 7", grade: 7, join_code: "GARDEN" },
  { id: "00000000-0000-4000-b000-000000000002", teacher_id: LOCAL_TEACHER_ID, name: "Class · Grade 6", grade: 6, join_code: "MELTED" },
  { id: "00000000-0000-4000-b000-000000000003", teacher_id: LOCAL_TEACHER_ID, name: "Class · Grade 8", grade: 8, join_code: "FALLEN" },
];

export const fixtureSessions: SessionRow[] = fixtureClasses.map((k, i) => ({
  id: `00000000-0000-4000-c000-00000000000${i + 1}`,
  case_id: `00000000-0000-4000-8000-00000000000${i + 1}`,
  class_id: k.id,
  status: "live",
  settings: { ...settings },
  started_at: "2026-12-06T00:00:00.000Z",
  ended_at: null,
  paused_at: null,
  paused_ms: 0,
  report: null,
  created_at: "2026-12-06T00:00:00.000Z",
}));
