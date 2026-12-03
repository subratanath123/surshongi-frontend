import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "bn"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  // Every first visit opens in English at `/`; Bangla lives under `/bn`.
  // The toggle uses the URL, not the browser language.
  localeDetection: false,
});

export type AppLocale = (typeof routing.locales)[number];
