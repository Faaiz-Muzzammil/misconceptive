import { CaseFileCard } from "@/components/case/case-file-card";
import { Button } from "@/components/ui/button";
import { Card, ConceptPill, Hairline, LetterBadge, Meta, MonoLabel, Stamp, Tag } from "@/components/ui/case-primitives";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/brand/wordmark";
import { contrast, grade } from "@/lib/color";

export const metadata = { title: "Design tokens · Misconceptive" };

const palette = [
  { name: "ink", hex: "#0A090C", use: "Dark page background and text on lilac" },
  { name: "paper", hex: "#FDFCFE", use: "Light page background" },
  { name: "card", hex: "#FFFFFF", use: "Light card surface" },
  { name: "sand", hex: "#F5F1FA", use: "Light secondary panels" },
  { name: "muted", hex: "#5F5869", use: "Light secondary text" },
  { name: "line", hex: "#E6DFF0", use: "Light hairlines" },
  { name: "lilac 200", hex: "#DDD0F0", use: "Accent text on black" },
  { name: "lilac 300", hex: "#CEBDE8", use: "Brand fill on black" },
  { name: "lilac 400", hex: "#C4AFE2", use: "Brand fill on white" },
  { name: "lilac 700", hex: "#5E4487", use: "Accent text and control edges on white" },
  { name: "lilac 800", hex: "#2D243C", use: "Badges on black" },
  { name: "lilac 900", hex: "#1E1828", use: "Badges on white" },
  { name: "lilac 950", hex: "#15121b", use: "The stage panel" },
];

const pairs: { fg: string; bg: string; label: string }[] = [
  { fg: "#131116", bg: "#FDFCFE", label: "ink on paper" },
  { fg: "#5F5869", bg: "#FDFCFE", label: "muted on paper" },
  { fg: "#564F60", bg: "#F5F1FA", label: "muted on light panel" },
  { fg: "#5F5869", bg: "#EEE6F8", label: "muted on soft lilac" },
  { fg: "#5E4487", bg: "#FDFCFE", label: "lilac 700 on paper" },
  { fg: "#5E4487", bg: "#EEE6F8", label: "lilac 700 on soft lilac" },
  { fg: "#0A090C", bg: "#C4AFE2", label: "black on lilac 400 (light)" },
  { fg: "#EEE7F8", bg: "#1E1828", label: "lilac 100 on badge (light)" },
  { fg: "#C2B8CF", bg: "#15121b", label: "stage muted on stage" },
  { fg: "#F5F2F9", bg: "#0A090C", label: "white on ink (dark)" },
  { fg: "#A9A1B5", bg: "#1A1720", label: "muted on dark panel" },
  { fg: "#A9A1B5", bg: "#221b2e", label: "muted on soft lilac (dark)" },
  { fg: "#DDD0F0", bg: "#0A090C", label: "lilac 200 on ink (dark)" },
  { fg: "#DDD0F0", bg: "#221b2e", label: "lilac 200 on soft lilac (dark)" },
  { fg: "#0A090C", bg: "#CEBDE8", label: "black on lilac 300 (dark)" },
  { fg: "#EEE7F8", bg: "#2D243C", label: "lilac 100 on badge (dark)" },
];

const typeScale = [
  { token: "display", sample: "Solve the case.", cls: "text-display font-extrabold" },
  { token: "h1", sample: "Students memorise. They don't reason.", cls: "text-h1 font-extrabold" },
  { token: "h2", sample: "The lie is a science mistake.", cls: "text-h2 font-extrabold" },
  { token: "h3", sample: "The Dying Garden", cls: "text-h3 font-extrabold" },
  { token: "lead", sample: "Teams question suspects and catch the lie.", cls: "text-lead" },
  { token: "body", sample: "Plants make their own food using sunlight. Body text never drops below 16px.", cls: "text-body" },
  { token: "label", sample: "Case file · No. 001", cls: "font-mono text-label uppercase" },
];

const motion = [
  ["fast", "150ms", "Hover, press, toggles"],
  ["base", "240ms", "Cards, tabs, clue reveal"],
  ["slow", "400ms", "Stamp landing, case card slide"],
  ["spring", "cubic bezier 0.34, 1.56, 0.64, 1", "Stamp settle, badge pop"],
  ["reduced", "fade only", "prefers reduced motion"],
];

function Section({ title, meta, children }: { title: string; meta: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-hairline py-10">
      <MonoLabel>{meta}</MonoLabel>
      <h2 className="mt-2 text-h2">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function TokensPage() {
  return (
    <div>
      <Meta parts={["Checkpoint 1", "Design tokens"]} />
      <Wordmark as="h1" className="mt-3 block text-display" />
      <p className="mt-3 max-w-2xl text-lead text-fg-muted">Solve the case. Learn the science.</p>

      <Section meta="01 · Colour" title="Palette">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {palette.map((c) => (
            <li key={c.name}>
              <Card className="overflow-hidden">
                <div className="h-20 border-b border-hairline" style={{ background: c.hex }} />
                <div className="p-3">
                  <p className="font-semibold">{c.name}</p>
                  <MonoLabel>{c.hex}</MonoLabel>
                  <p className="mt-1 text-sm leading-snug text-fg-muted">{c.use}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <h3 className="mt-10 text-h3">Contrast · WCAG 2.2</h3>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {pairs.map((p) => {
            const r = contrast(p.fg, p.bg);
            const g = grade(r);
            return (
              <li key={p.label} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-hairline p-2 pr-3">
                <span className="grid h-11 w-16 shrink-0 place-items-center rounded-md font-bold" style={{ background: p.bg, color: p.fg }}>
                  Aa
                </span>
                <span className="flex-1 text-sm">{p.label}</span>
                <span className="font-mono text-sm tabular-nums">{r.toFixed(2)}</span>
                <Tag tone={g === "Fail" ? "accent" : "neutral"}>{g}</Tag>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 max-w-2xl text-sm text-fg-muted">
          Every pair here passes AA for body text. The lowest is muted text on a light panel, at about 5.9:1.
        </p>
      </Section>

      <Section meta="02 · Type" title="Type scale">
        <p className="mb-6 text-fg-muted">Bricolage Grotesque for headings. Geist for body and interface text. Geist Mono for labels, metadata and case numbers. Fluid, self hosted, latin subset.</p>
        <ul className="space-y-6">
          {typeScale.map((t) => (
            <li key={t.token} className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:items-baseline">
              <MonoLabel>{t.token}</MonoLabel>
              <p className={t.cls}>{t.sample}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section meta="03 · Components" title="Primitives">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <Button>Open the case</Button>
              <Button variant="secondary">Ask a suspect</Button>
              <Button variant="ghost">Find a clue</Button>
              <Button variant="accent">Make your accusation</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LetterBadge letter="A" size="sm" />
              <LetterBadge letter="B" />
              <LetterBadge letter="C" size="lg" />
              <ConceptPill>Photosynthesis</ConceptPill>
              <Tag>Innocent</Tag>
              <Tag tone="accent">Culprit</Tag>
            </div>
            <div className="flex flex-wrap items-center gap-6 py-2">
              <Stamp>Open</Stamp>
              <Stamp tone="accent">Solved</Stamp>
              <Stamp tone="accent">Caught</Stamp>
            </div>
            <label className="block">
              <MonoLabel>Class code</MonoLabel>
              <Input className="mt-2 font-mono uppercase tracking-[0.3em]" placeholder="K7Q2MX" maxLength={6} />
            </label>
            <Card className="border-accent p-4">
              <MonoLabel className="text-accent">Misconception caught</MonoLabel>
              <p className="mt-1 font-semibold">Plants get food from soil.</p>
            </Card>
            <Card className="bg-panel p-4 shadow-none">
              <MonoLabel className="text-panel-muted">Sand panel</MonoLabel>
              <p className="mt-1 text-panel-muted">Secondary text on sand uses the panel muted token.</p>
            </Card>
            <Hairline />
            <Meta parts={["Case file", "No. 001", "Suspect · the neighbour"]} />
          </div>
          <div className="flex items-start justify-center py-4">
            <CaseFileCard
              number={1}
              title="The Dying Garden"
              hook="Mr. Rashid's plants are dying."
              concept="Photosynthesis"
              stamp="Open"
              suspects={[
                { id: "A", role: "The gardener", what_they_did: "Watered them every morning." },
                { id: "B", role: "The neighbour", what_they_did: "Put a black sheet on them.", tag: "Culprit" },
                { id: "C", role: "The son", what_they_did: "Added extra soil to the pots." },
              ]}
            />
          </div>
        </div>
      </Section>

      <Section meta="04 · Shape and motion" title="Radius, shadow, motion">
        <div className="grid gap-6 sm:grid-cols-3">
          <Card className="p-4">
            <MonoLabel>Card · 14px · soft</MonoLabel>
          </Card>
          <Card file className="p-4">
            <MonoLabel>Case card · stack of files</MonoLabel>
          </Card>
          <div className="rounded-[var(--radius-control)] border border-hairline p-4">
            <MonoLabel>Control · 10px · hairline</MonoLabel>
          </div>
        </div>
        <table className="mt-8 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-hairline">
              <th className="py-2 font-mono text-label uppercase text-fg-muted">Token</th>
              <th className="py-2 font-mono text-label uppercase text-fg-muted">Value</th>
              <th className="py-2 font-mono text-label uppercase text-fg-muted">Use</th>
            </tr>
          </thead>
          <tbody>
            {motion.map(([k, v, u]) => (
              <tr key={k} className="border-b border-hairline">
                <td className="py-2 font-mono">{k}</td>
                <td className="py-2">{v}</td>
                <td className="py-2 text-fg-muted">{u}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  );
}
