import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { CursorPing } from "@/components/cursor/cursor-ping";
import { themeInitScript } from "@/components/theme/theme-script";
import { dir, type Locale } from "@/i18n/config";
import "./globals.css";
import "./cursor.css";
import "./how-story.css";

// Self hosted at build time by next/font, latin subset only. Three variable faces:
// Bricolage Grotesque gives headings their character (its optical size axis tightens
// big type and opens small type), Geist keeps body and UI text calm and legible, and
// Geist Mono sets labels, metadata and case numbers.
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display-face",
  display: "swap",
  axes: ["opsz"],
});

const grotesk = Geist({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono-face",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("title"), description: t("description") };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The page shrinks when the keyboard opens, so the question box stays above it.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0a090c" },
    { media: "(prefers-color-scheme: dark)", color: "#0a090c" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await getLocale()) as Locale;
  return (
    <html lang={locale} dir={dir(locale)} data-scroll-behavior="smooth" className={`dark ${display.variable} ${grotesk.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <CursorPing />
      </body>
    </html>
  );
}
