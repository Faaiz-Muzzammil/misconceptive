"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode, useId } from "react";
import { Meta } from "@/components/ui/case-primitives";
import type { CaseStatus, SessionStatus } from "@/lib/domain";
import type { TeacherErrorCode } from "@/lib/teacher/types";
import { cn } from "@/lib/utils";

/** Page heading block: heavy title, optional case or class details above it, lede and actions. */
export function PageHeader({ eyebrow, title, lede, actions, className }: { eyebrow?: ReactNode[]; title: ReactNode; lede?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-5", className)}>
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <Meta parts={eyebrow} className="mb-2 block" />}
        <h1 className="text-h1">{title}</h1>
        {lede && <p className="mt-3 max-w-2xl text-lead text-fg-muted">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Session or case status: a pill with a dot. Live is filled; words always carry the meaning. */
export function StatusStamp({ status, className }: { status: SessionStatus | CaseStatus; className?: string }) {
  const t = useTranslations("teacher.status");
  const accent = status === "live" || status === "report_ready" || status === "published";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap",
        status === "live" ? "bg-brand text-brand-fg" : accent ? "bg-accent-soft text-accent" : "bg-panel text-panel-muted",
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      <span>{t(status)}</span>
    </span>
  );
}

/** Teacher error copy, announced. */
export function TeacherNote({ code, className, action }: { code: TeacherErrorCode | null; className?: string; action?: ReactNode }) {
  const t = useTranslations("teacher.errors");
  if (!code) return null;
  return (
    <div role="alert" className={cn("flex flex-wrap items-center gap-3 rounded-[12px] border border-accent bg-surface px-4 py-3 text-[0.9375rem]", className)}>
      <span className="min-w-0 flex-1">{t(code)}</span>
      {action}
    </div>
  );
}

/** Label, control, hint and error, wired with ids for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: (ids: { id: string; describedBy?: string }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children({ id, describedBy })}
      {hint && (
        <p id={hintId} className="text-sm text-fg-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-sm font-semibold text-accent">
          {error}
        </p>
      )}
    </div>
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "min-h-11 w-full rounded-[var(--radius-control)] border border-hairline-strong bg-surface px-3 text-base text-fg",
        "focus-visible:border-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/15",
        className,
      )}
      {...props}
    />
  );
}

/** A checkbox row with a 44px target. */
export function Check({ label, hint, className, ...props }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode; hint?: ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <span className="grid size-11 shrink-0 place-items-center">
        <input id={id} type="checkbox" aria-describedby={hint ? `${id}-hint` : undefined} className="size-5 accent-[var(--fg)]" {...props} />
      </span>
      <span className="min-w-0 flex-1">
        <label htmlFor={id} className="flex min-h-11 items-center py-2 leading-snug font-semibold">
          {label}
        </label>
        {hint && (
          <span id={`${id}-hint`} className="block text-sm text-fg-muted">
            {hint}
          </span>
        )}
      </span>
    </div>
  );
}

/** What this is, why it is empty, how to start. */
export function Empty({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-hairline bg-surface p-6", className)}>
      <p className="text-fg-muted">{children}</p>
      {action}
    </div>
  );
}

/** "Grade 7 · Class code ABCDEF" style line. */
export { Meta };
