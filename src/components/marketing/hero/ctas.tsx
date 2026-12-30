import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";

/** The two ways in: play a case (students) and the teacher desk. */
export function HeroCtas() {
  const t = useTranslations("hero");
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/play" className={buttonVariants({ variant: "brand", size: "lg", shape: "pill" })}>
        {t("play")}
      </Link>
      <Link href="/teacher" className={buttonVariants({ variant: "secondary", size: "lg", shape: "pill" })}>
        {t("teacher")}
      </Link>
    </div>
  );
}
