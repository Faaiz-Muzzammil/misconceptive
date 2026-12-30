/**
 * Small text helpers shared by validators, the mock AI and tests.
 * Matching is forgiving: lowercase, punctuation stripped, prefix matches
 * ("sun" matches "sunlight") and one typo allowed on longer words.
 */

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(input: string): string[] {
  const n = normalize(input);
  return n ? n.split(" ") : [];
}

export function wordCount(input: string): number {
  return tokens(input).length;
}

export function sentences(input: string): string[] {
  return input
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** True when `keyword` appears in `text`, tolerating plurals and one typo. */
export function containsKeyword(text: string, keyword: string): boolean {
  const k = normalize(keyword);
  if (!k) return false;
  const n = normalize(text);
  if (k.includes(" ")) return ` ${n} `.includes(` ${k}`);
  // Typos are only forgiven on words of 6+ letters, so "right" never matches "light".
  return tokens(text).some(
    (t) =>
      t.startsWith(k) ||
      (k.length >= 6 && [t, t.slice(0, k.length), t.slice(0, k.length + 1)].some((p) => editDistanceAtMostOne(p, k))),
  );
}

/** How many keyword groups match. A group matches when any of its words appears. */
export function countGroupsMatched(text: string, groups: string[][]): number {
  return groups.filter((g) => g.some((k) => containsKeyword(text, k))).length;
}

export function allGroupsMatch(text: string, groups: string[][]): boolean {
  return groups.length > 0 && countGroupsMatched(text, groups) === groups.length;
}

/** Characters banned from UI text by the design rules: hyphen and all dashes. */
export const DASH_PATTERN = /[-‐‑‒–—―−]/;
