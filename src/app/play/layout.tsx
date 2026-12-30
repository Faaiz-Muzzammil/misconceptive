import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MotionProvider } from "@/components/motion/motion-provider";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("play");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** Student routes: phone first, on the same lilac and black tokens as the site. */
export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-surface="app" className="min-h-dvh text-fg">
      <MotionProvider>{children}</MotionProvider>
    </div>
  );
}
