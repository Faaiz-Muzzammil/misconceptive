"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

function format(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Remaining time on the team's clock. Updates each second, never announced.
 * While paused the clock stands still at `pausedAt`.
 */
export function useTimeLeft(endsAt: string | null, pausedAt: string | null = null): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!endsAt || pausedAt) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [endsAt, pausedAt]);
  if (!endsAt) return null;
  if (pausedAt) return new Date(endsAt).getTime() - new Date(pausedAt).getTime();
  if (now === null) return null;
  return new Date(endsAt).getTime() - now;
}

export function Timer({ endsAt, pausedAt = null }: { endsAt: string | null; pausedAt?: string | null }) {
  const t = useTranslations("play.header");
  const left = useTimeLeft(endsAt, pausedAt);
  if (left === null) return null;
  const up = left <= 0;
  if (pausedAt) return <span>{t("timePaused", { time: format(left) })}</span>;
  return (
    <span className={up || left < 5 * 60_000 ? "text-accent" : undefined}>
      {up ? t("timeUp") : t("timeLeft", { time: format(left) })}
    </span>
  );
}
