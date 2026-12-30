"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { HomeLink } from "@/components/brand/home-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/teacher", key: "dashboard", match: (p: string) => p === "/teacher" || p.startsWith("/teacher/sessions") || p.startsWith("/teacher/classes") },
  { href: "/teacher/insights", key: "insights", match: (p: string) => p.startsWith("/teacher/insights") },
  { href: "/teacher/cases", key: "cases", match: (p: string) => p.startsWith("/teacher/cases") },
  { href: "/teacher/run", key: "run", match: (p: string) => p.startsWith("/teacher/run") },
] as const;

/**
 * Top bar of the teacher desk: the logo (opens the landing page), the four places a teacher goes,
 * and who is signed in. The current page is marked with weight and a filled
 * pill, never colour alone. On phones the links sit on their own row.
 */
export function DeskNav({ name, signOut }: { name: string; signOut: () => Promise<void> }) {
  const t = useTranslations("teacher.nav");
  const path = usePathname();
  const list = useRef<HTMLUListElement>(null);

  // On a narrow phone the row scrolls sideways: bring the current page into view.
  useEffect(() => {
    const ul = list.current;
    const link = ul?.querySelector("[aria-current=page]");
    if (!ul || !link) return;
    const row = ul.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    if (box.right > row.right) ul.scrollLeft += box.right - row.right;
    else if (box.left < row.left) ul.scrollLeft += box.left - row.left;
  }, [path]);

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-bg short:static print:hidden">
      <nav aria-label={t("label")} className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-6 lg:px-10">
        <HomeLink className="min-h-16" />
        <ul ref={list} className="order-last -mx-1 flex w-full gap-1 overflow-x-auto pb-2 max-sm:gap-0 max-md:[scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:pb-0">
          {LINKS.map((l) => {
            const active = l.match(path);
            return (
              <li key={l.key} className="shrink-0">
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 max-sm:px-3 text-[0.9375rem] transition-colors duration-150",
                    active ? "bg-accent-soft font-semibold text-accent" : "text-fg-muted hover:bg-panel hover:text-fg",
                  )}
                >
                  {t(l.key)}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="ml-auto flex items-center gap-3">
          {name && <span className="hidden max-w-48 truncate text-sm text-fg-muted lg:inline">{name}</span>}
          <form action={signOut}>
            <button type="submit" className={cn(buttonVariants({ variant: "secondary", size: "sm", shape: "pill" }), "whitespace-nowrap")}>
              {t("signOut")}
            </button>
          </form>
        </div>
      </nav>
    </header>
  );
}
