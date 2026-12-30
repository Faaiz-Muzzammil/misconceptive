import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Buttons on the lilac and black tokens. 44px minimum target.
 * brand: solid lilac with black text, for the one action a view is about. primary: ink on
 * light, white on dark. secondary: hairline outline. ghost: text only.
 * stage: the lilac button that sits on a black panel (stage or badge).
 * onBrand: the black button that sits on a lilac panel.
 * A child with `data-arrow` nudges 2px right on hover (decorative).
 */
export const buttonVariants = cva(
  "inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-[var(--radius-control)] px-5 font-sans text-[0.9375rem] font-semibold transition-[background-color,border-color,color,box-shadow,scale,opacity] duration-150 ease-[var(--ease-out)] enabled:active:scale-[0.98] [&:is(a):active]:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_[data-arrow]]:transition-transform [&_[data-arrow]]:duration-200 [&_[data-arrow]]:ease-[var(--ease-out)] hover:[&_[data-arrow]]:translate-x-0.5",
  {
    variants: {
      variant: {
        primary: "bg-inverse text-inverse-fg shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset] hover:opacity-90",
        brand: "bg-brand text-brand-fg shadow-[0_1px_0_0_rgb(255_255_255/0.16)_inset,0_10px_28px_-12px_var(--brand-ring)] hover:brightness-110",
        stage: "bg-brand text-brand-fg hover:brightness-110 focus-visible:outline-brand",
        onBrand: "bg-brand-fg text-brand hover:opacity-90 focus-visible:outline-brand-fg",
        stageOutline: "border border-stage-muted/50 text-stage-fg hover:border-stage-fg",
        secondary: "border border-hairline-strong bg-surface text-fg hover:border-fg/40 hover:bg-panel",
        ghost: "text-fg hover:bg-panel",
        accent: "bg-accent text-accent-fg hover:opacity-90",
      },
      size: {
        md: "",
        lg: "min-h-12 px-6 text-base",
        sm: "min-h-11 px-3.5 text-sm",
      },
      shape: {
        rounded: "",
        pill: "rounded-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md", shape: "rounded" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, shape, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size, shape }), className)} {...props} />;
}
