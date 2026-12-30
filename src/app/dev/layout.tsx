import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { HomeLink } from "@/components/brand/home-link";
import { HistoryNav } from "@/components/nav/history-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { env } from "@/lib/env";

/** Internal checkpoint pages. Hidden in production, except in the end to end test build. */
export default async function DevLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production" && !env.TEST_FIXTURES) notFound();
  const t = await getTranslations("common");

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-hairline bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2">
          <HomeLink />
          <HistoryNav />
          <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto" aria-label="Checkpoint pages">
            {[
              ["/dev/tokens", "Tokens"],
              ["/dev/seed", "Seed data"],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="inline-flex min-h-11 items-center rounded-full px-3 font-mono text-label uppercase text-fg-muted hover:text-fg">
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <ThemeToggle labels={{ light: t("themeLight"), dark: t("themeDark"), toggle: t("themeToggle") }} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
    </div>
  );
}
