"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A class code big enough to read across a room, with one tap to copy it. */
export function ClassCode({ code }: { code: string }) {
  const t = useTranslations("teacher.dashboard");
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const id = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(id);
  }, [status]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[14px] bg-accent-soft py-3 pr-2 pl-4">
      <div>
        <p className="text-sm text-fg-muted">{t("code")}</p>
        <p className="font-mono text-2xl font-bold tracking-[0.14em]">{code}</p>
      </div>
      <button
        type="button"
        aria-label={`${t("copy")} ${code}`}
        onClick={() =>
          navigator.clipboard
            .writeText(code)
            .then(() => setStatus("copied"))
            .catch(() => setStatus("failed"))
        }
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-accent hover:bg-surface")}
      >
        {status === "copied" ? t("copied") : t("copy")}
      </button>
      <p role="status" className={status === "failed" ? "w-full text-sm" : "sr-only"}>
        {status === "copied" ? t("copied") : status === "failed" ? t("copyFailed") : ""}
      </p>
    </div>
  );
}
