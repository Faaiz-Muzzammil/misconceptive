/**
 * Locales. English is the base and the only one switched on at launch.
 * Roman Urdu (ur-Latn) and Urdu script (ur, right to left, Noto Nastaliq
 * Urdu) are structured here but stay off until their flags are set and their
 * message files exist.
 */
export const locales = ["en", "ur-Latn", "ur"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const localeFlags: Record<Locale, boolean> = {
  en: true,
  "ur-Latn": process.env.NEXT_PUBLIC_ROMAN_URDU_ENABLED === "true",
  ur: process.env.NEXT_PUBLIC_URDU_SCRIPT_ENABLED === "true",
};

export function isEnabledLocale(value: string | undefined): value is Locale {
  return !!value && (locales as readonly string[]).includes(value) && localeFlags[value as Locale];
}

export function dir(locale: Locale): "ltr" | "rtl" {
  return locale === "ur" ? "rtl" : "ltr";
}
