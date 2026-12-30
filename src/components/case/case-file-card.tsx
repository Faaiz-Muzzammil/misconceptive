import { Card, ConceptPill, LetterBadge, Meta, MonoLabel, Stamp, Tag } from "@/components/ui/case-primitives";
import { caseNumber, cn } from "@/lib/utils";

export interface CaseFileCardProps {
  number: number;
  subject?: string;
  title: string;
  hook: string;
  concept: string;
  suspects: { id: string; role: string; what_they_did: string; tag?: string }[];
  stamp?: string;
  className?: string;
}

/**
 * The case file card from the proposal: number, title, hook, concept pill,
 * suspects A to C. Static in Phase 1; Phase 2 adds the slide up, stamp and
 * suspect reveal motion variants.
 */
export function CaseFileCard({ number, subject = "Science", title, hook, concept, suspects, stamp, className }: CaseFileCardProps) {
  return (
    <Card file className={cn("relative w-full max-w-md p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-4">
        <Meta parts={[`Case ${caseNumber(number)}`, subject]} />
        {stamp && <Stamp className="-mt-1 text-base">{stamp}</Stamp>}
      </div>
      <h3 className="mt-3 text-h3 font-extrabold">{title}</h3>
      <p className="mt-1 text-fg-muted">{hook}</p>
      <div className="mt-4 flex items-center gap-2">
        <MonoLabel>Concept</MonoLabel>
        <ConceptPill>{concept}</ConceptPill>
      </div>
      <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
        {suspects.map((s) => (
          <li key={s.id} className="flex items-start gap-3 py-3">
            <LetterBadge letter={s.id} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">{s.role}</p>
              <p className="text-[0.9375rem] leading-snug text-fg-muted">{s.what_they_did}</p>
            </div>
            {s.tag && <Tag tone="accent">{s.tag}</Tag>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
