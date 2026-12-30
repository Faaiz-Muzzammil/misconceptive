"use client";

import { AnimatePresence, m, useScroll, useSpring } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HomeLink } from "@/components/brand/home-link";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Container } from "./landing/section";
import { SECTION_LINKS } from "./landing/links";

type SectionKey = (typeof SECTION_LINKS)[number];

/**
 * Sticky site header: wordmark, section links, the theme switch and the two
 * ways in (teacher desk, play a case).
 * - Clear over the hero; a solid bar and a hairline once the page scrolls.
 * - A thin lilac line along the bottom edge shows how far down the page is.
 * - A lilac underline slides to the section in view (scroll spy), and that
 *   link carries aria-current so the position is not shown by colour alone.
 * - No Back and Forward here: those belong to the app screens only.
 * - Below md the links move into a menu that drops in (250ms) and leaves
 *   faster (150ms). Escape closes it. Below sm the theme switch moves into
 *   that menu too, so the bar fits a 360px phone.
 */
export function SiteHeader() {
  const t = useTranslations("site.nav");
  const tc = useTranslations("common");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const active = useActiveSection(SECTION_LINKS);

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 260, damping: 40, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Escape closes the menu; a wide screen never keeps it open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const mq = window.matchMedia("(min-width: 48rem)");
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color] duration-200",
        scrolled || open ? "border-hairline bg-bg" : "border-transparent",
      )}
    >
      <Container className="flex h-16 items-center gap-2 sm:gap-4">
        <HomeLink className="max-[359px]:text-lg" />

        <DesktopNav label={t("label")} active={active} items={SECTION_LINKS.map((k) => ({ key: k, text: t(k) }))} />

        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <ThemeSwitch className="hidden sm:inline-grid" labels={{ toLight: tc("themeToLight"), toDark: tc("themeToDark") }} />
          <Link href="/teacher" className={cn(buttonVariants({ variant: "ghost", size: "sm", shape: "pill" }), "hidden whitespace-nowrap sm:inline-flex")}>
            {t("signIn")}
          </Link>
          <Link href="/play" className={cn(buttonVariants({ variant: "brand", size: "sm", shape: "pill" }), "whitespace-nowrap")}>
            {t("play")}
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((o) => !o)}
            className="inline-grid size-11 place-items-center rounded-full border border-hairline-strong md:hidden"
          >
            <span className="sr-only">{open ? t("closeMenu") : t("menu")}</span>
            <span aria-hidden="true" className="relative block h-3 w-4">
              <span className={cn("absolute left-0 h-0.5 w-4 rounded bg-fg transition-[top,rotate] duration-200 ease-[var(--ease-out)]", open ? "top-[5px] rotate-45" : "top-0")} />
              <span className={cn("absolute left-0 h-0.5 w-4 rounded bg-fg transition-[top,rotate] duration-200 ease-[var(--ease-out)]", open ? "top-[5px] -rotate-45" : "top-[10px]")} />
            </span>
          </button>
        </div>
      </Container>

      {/* Reading progress. Decorative: the scroll bar already says this. */}
      <m.span aria-hidden="true" className="absolute inset-x-0 bottom-[-1px] h-0.5 origin-left bg-accent" style={{ scaleX: progress }} />

      <AnimatePresence>
        {open && (
          <m.div
            id="site-menu"
            className="max-h-[calc(100dvh-4rem)] origin-top overflow-y-auto overscroll-contain border-t border-hairline bg-bg md:hidden"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] } }}
          >
            <Container className="flex flex-col py-3">
              <ul className="flex flex-col">
                {SECTION_LINKS.map((k) => (
                  <li key={k}>
                    <a
                      href={`#${k}`}
                      onClick={() => setOpen(false)}
                      aria-current={active === k ? "location" : undefined}
                      className="flex min-h-12 items-center justify-between border-b border-hairline text-lead font-semibold aria-[current]:text-accent"
                    >
                      {t(k)}
                      {active === k && <span aria-hidden="true" className="size-2 rounded-full bg-accent" />}
                    </a>
                  </li>
                ))}
              </ul>
              <Link href="/teacher" className={cn(buttonVariants({ variant: "secondary", size: "lg", shape: "pill" }), "mt-4")}>
                {t("signIn")}
              </Link>
              <ThemeToggle className="mt-4 self-start sm:hidden" labels={{ light: tc("themeLight"), dark: tc("themeDark"), toggle: tc("themeToggle") }} />
            </Container>
          </m.div>
        )}
      </AnimatePresence>
    </header>
  );
}

/** Section links with one underline that travels to the active link. */
function DesktopNav({ label, items, active }: { label: string; items: { key: SectionKey; text: string }[]; active: SectionKey | null }) {
  const list = useRef<HTMLUListElement>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);

  // Measure the active link against the list, again whenever fonts or size change.
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const measure = () => {
      const a = active ? ul.querySelector<HTMLElement>(`[data-key="${active}"]`) : null;
      if (!a) return setBar(null);
      const pad = 14; // matches px-3.5, so the bar sits under the text only
      setBar({ x: a.offsetLeft + pad, w: a.offsetWidth - pad * 2 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [active]);

  return (
    <nav aria-label={label} className="hidden flex-1 justify-center md:flex">
      <ul ref={list} className="relative flex items-center gap-0.5">
        {items.map(({ key, text }) => (
          <li key={key}>
            <a
              href={`#${key}`}
              data-key={key}
              aria-current={active === key ? "location" : undefined}
              className="inline-flex min-h-11 items-center rounded-full px-3.5 text-[0.9375rem] text-fg-muted transition-colors duration-150 hover:text-fg aria-[current]:text-fg"
            >
              {text}
            </a>
          </li>
        ))}
        {/* A 100px bar scaled to the link width, so only transforms animate. */}
        <m.span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-0 h-0.5 w-[100px] origin-left rounded-full bg-accent"
          initial={false}
          animate={bar ? { x: bar.x, scaleX: bar.w / 100, opacity: 1 } : { opacity: 0 }}
          transition={{ type: "spring", duration: 0.4, bounce: 0 }}
        />
      </ul>
    </nav>
  );
}

/** The section whose middle band is on screen, or null over the hero. */
function useActiveSection(keys: readonly SectionKey[]): SectionKey | null {
  const [active, setActive] = useState<SectionKey | null>(null);
  useEffect(() => {
    const els = keys.map((k) => document.getElementById(k)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = keys.find((k) => seen.get(k));
        setActive(first ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [keys]);
  return active;
}
