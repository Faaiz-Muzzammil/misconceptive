import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MotionProvider } from "@/components/motion/motion-provider";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("teacher");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** Teacher routes: desk and projector first, still usable on a phone. */
export default function TeacherRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-accent="red" data-surface="app" className="min-h-dvh text-fg">
      <MotionProvider>{children}</MotionProvider>
    </div>
  );
}
