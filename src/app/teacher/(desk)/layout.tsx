import { getTranslations } from "next-intl/server";
import { HistoryNav } from "@/components/nav/history-nav";
import { DeskNav } from "@/components/teacher/desk-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { requireTeacher } from "@/lib/teacher/auth";
import { signOutAction } from "../actions";

/** Every desk page needs a signed in teacher (the local teacher in LOCAL_MODE). */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const teacher = await requireTeacher();
  const t = await getTranslations("teacher.nav");
  const tc = await getTranslations("common");
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-inverse focus:px-4 focus:py-2 focus:text-inverse-fg">
        {t("skip")}
      </a>
      <DeskNav name={teacher.name || teacher.email || ""} signOut={signOutAction} />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 pb-16 pt-3 outline-none sm:px-6 lg:px-10 lg:pt-5 print:pt-0">
        <HistoryNav labels className="-mx-3.5 mb-5 lg:mb-7" />
        {children}
      </main>
      <footer className="mx-auto flex w-full max-w-7xl items-center justify-end border-t border-hairline px-4 py-5 sm:px-6 lg:px-10 print:hidden">
        <ThemeToggle labels={{ light: tc("themeLight"), dark: tc("themeDark"), toggle: tc("themeToggle") }} />
      </footer>
    </>
  );
}
