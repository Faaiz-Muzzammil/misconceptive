import { z } from "zod";

/**
 * Request bodies for /api/play/*. Shared by the route handlers (validation)
 * and the client (types). Length limits here are generous outer bounds; the
 * engine applies the exact game limits and returns friendly codes.
 */

const suspect = z.enum(["A", "B", "C"]);
const role = z.enum(["detective", "analyst", "recorder"]);

export const JoinBody = z.object({
  code: z.string().max(20),
  teamName: z.string().max(80),
  members: z.array(z.object({ nickname: z.string().max(40), role })).min(1).max(3),
});

export const RejoinBody = z.object({ resumeCode: z.string().max(20) });

export const AskBody = z.object({ suspectId: suspect, question: z.string().max(1000) });

export const GateBody = z.object({ clueId: z.string().regex(/^c[1-9]$/), answer: z.string().max(1000) });

export const AccuseBody = z.object({
  suspectId: suspect,
  citedClueIds: z.array(z.string().regex(/^c[1-9]$/)).max(6),
  conceptNamed: z.string().max(200),
  explanation: z.string().max(2000),
  pasted: z.boolean(),
  votes: z.array(z.object({ nickname: z.string().max(40), suspectId: suspect, reason: z.string().max(400) })).max(3),
});

export const CheckBody = z.object({
  phase: z.enum(["pre", "post"]),
  answers: z.array(z.object({ question_id: z.string().max(20), answer_id: z.string().max(20), reason_id: z.string().max(20) })).max(20),
});

export type JoinBody = z.infer<typeof JoinBody>;
export type AccuseBody = z.infer<typeof AccuseBody>;
export type CheckBody = z.infer<typeof CheckBody>;
