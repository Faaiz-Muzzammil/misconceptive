import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Wordmark } from "./wordmark";

/** The logo. Everywhere in the app it opens the landing page. */
export function HomeLink({ className }: { className?: string }) {
  const t = useTranslations("site.nav");
  return (
    <Link href="/" aria-label={t("home")} className={cn("inline-flex min-h-11 w-fit shrink-0 items-center text-xl", className)}>
      <Wordmark />
    </Link>
  );
}
