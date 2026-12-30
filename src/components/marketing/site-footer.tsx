import Link from "next/link";
import { useTranslations } from "next-intl";
import { HomeLink } from "@/components/brand/home-link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { team } from "@/data/marketing";
import { Container } from "./landing/section";
import { SECTION_LINKS } from "./landing/links";

/** Site footer: brand, product links, the project credit, and the theme switch. */
export function SiteFooter() {
  const t = useTranslations("site.footer");
  const nav = useTranslations("site.nav");
  const tc = useTranslations("common");

  return (
    <footer aria-label={t("label")} className="border-t border-hairline">
      <Container className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr] lg:py-20">
        <div className="flex flex-col gap-4">
          <HomeLink className="text-2xl" />
          <p className="max-w-xs text-fg-muted">{t("blurb")}</p>
        </div>

        <nav aria-labelledby="footer-product" className="flex flex-col gap-4">
          <h2 id="footer-product" className="font-mono text-label font-normal uppercase tracking-[0.12em] text-fg-muted">
            {t("productTitle")}
          </h2>
          <ul className="flex flex-col">
            <li>
              <Link href="/play" className="inline-flex min-h-11 min-w-11 items-center hover:text-accent">
                {nav("play")}
              </Link>
            </li>
            <li>
              <Link href="/teacher" className="inline-flex min-h-11 min-w-11 items-center hover:text-accent">
                {nav("signIn")}
              </Link>
            </li>
            {SECTION_LINKS.map((k) => (
              <li key={k}>
                <a href={`#${k}`} className="inline-flex min-h-11 min-w-11 items-center text-fg-muted hover:text-fg">
                  {nav(k)}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-4">
          <h2 className="font-mono text-label font-normal uppercase tracking-[0.12em] text-fg-muted">{t("projectTitle")}</h2>
          <dl className="flex flex-col gap-4">
            <div>
              <dt className="sr-only">{t("teamLabel")}</dt>
              <dd>
                <ul className="flex flex-col gap-1">
                  {team.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-fg-muted">{t("courseLabel")}</dt>
              <dd className="text-sm">{t("course")}</dd>
            </div>
          </dl>
        </div>
      </Container>

      <Container>
        <div className="flex justify-end pb-8">
        <ThemeToggle labels={{ light: tc("themeLight"), dark: tc("themeDark"), toggle: tc("themeToggle") }} />
        </div>
      </Container>
    </footer>
  );
}
