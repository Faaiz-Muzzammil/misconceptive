/**
 * The page one level up. "Back" opens it when there is no earlier page to
 * return to, for example after opening a shared link. Null on the home page.
 */
export function parentOf(path: string): string | null {
  const p = path.replace(/\/+$/, "");
  if (!p) return null;
  const report = p.match(/^(\/teacher\/sessions\/[^/]+)\/report$/);
  if (report) return report[1];
  if (p.startsWith("/teacher/cases/")) return "/teacher/cases";
  if (p === "/teacher/login") return "/";
  if (p.startsWith("/teacher/")) return "/teacher";
  // The join page sends a team straight back into its case, so a case goes home.
  return "/";
}
