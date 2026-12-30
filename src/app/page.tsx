import { getTranslations } from "next-intl/server";
import { CtaSection } from "@/components/marketing/sections/cta";
import { FaqSection } from "@/components/marketing/sections/faq";
import { FeaturesSection } from "@/components/marketing/sections/features";
import { HeroSection } from "@/components/marketing/sections/hero";
import { HowSection } from "@/components/marketing/sections/how";
import { ProblemSection } from "@/components/marketing/sections/problem";
import { ResearchSection } from "@/components/marketing/sections/research";
import { TeachersSection } from "@/components/marketing/sections/teachers";
import { TrySection } from "@/components/marketing/sections/try";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { MotionProvider } from "@/components/motion/motion-provider";

/** The public website: header, nine sections, footer. */
export default async function Home() {
  const t = await getTranslations("site");
  return (
    <MotionProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-[var(--radius-control)] bg-inverse px-4 py-3 text-inverse-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("skip")}
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        <HeroSection />
        <ProblemSection />
        <HowSection />
        <TrySection />
        <FeaturesSection />
        <TeachersSection />
        <ResearchSection />
        <FaqSection />
        <CtaSection />
      </main>
      <SiteFooter />
    </MotionProvider>
  );
}
