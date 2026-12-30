import { getTranslations } from "next-intl/server";

/** A class, session or case that is missing or belongs to someone else. The desk bar and Back stay in place. */
export default async function DeskNotFound() {
  const t = await getTranslations("common.notFound");
  const te = await getTranslations("teacher.errors");
  return (
    <div className="max-w-xl">
      <h1 className="text-h1">{t("title")}</h1>
      <p className="mt-3 text-lead text-fg-muted">{te("not_found")}</p>
    </div>
  );
}
