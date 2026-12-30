import { getTranslations } from "next-intl/server";
import { MonoLabel } from "@/components/ui/case-primitives";

/** Shown while the case file loads on a slow connection. */
export default async function Loading() {
  const t = await getTranslations("play");
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 py-6" aria-busy="true">
      <MonoLabel role="status">{t("loading")}</MonoLabel>
      <div className="h-40 animate-pulse rounded-[var(--radius-card)] border border-hairline bg-surface motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-[var(--radius-card)] border border-hairline bg-surface motion-reduce:animate-none" />
    </div>
  );
}
