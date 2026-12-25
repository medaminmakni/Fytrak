import i18n from "i18next";
import { keepOrder } from "../utils/bidi";

/**
 * Translation for plain functions, where no React hook is available.
 *
 * Imports `i18next` itself, not `./index`, so these functions still run outside
 * the app: the logic checks load the English table and assert the sentences.
 * Components use `useLocaleFormat` instead, which re-renders on a language change.
 */

/**
 * The `Intl` locale for an app language.
 *
 * Arabic uses Tunisian conventions with Western digits (`nu-latn`): Fytrak's
 * users are in Tunisia, where "17" is written 17, and plain `ar` would render
 * Eastern Arabic numerals that sit oddly beside every weight and rep count.
 */
export const intlLocaleFor = (language: string | undefined): string => {
  const base = (language ?? "en").toLowerCase().split("-")[0];
  if (base === "ar") return "ar-TN-u-nu-latn";
  if (base === "fr") return "fr-FR";
  return "en";
};

/** `.one` for exactly one, `.other` otherwise. See programStrings.ts for why. */
export const pluralKey = (base: string, count: number): string =>
  `${base}.${count === 1 ? "one" : "other"}`;

export const appLocale = (): string => intlLocaleFor(i18n.language);

export const say = (key: string, params: Record<string, unknown> = {}): string =>
  String(i18n.t(key, params));

export const sayCount = (base: string, count: number, params: Record<string, unknown> = {}): string =>
  say(pluralKey(base, count), { count, ...params });

/** Figures such as "8/8/6 × 60", kept in reading order inside Arabic text only. */
export const figures = (text: string): string =>
  appLocale().startsWith("ar") ? keepOrder(text) : text;

/**
 * A line that opens with something the coach typed. Without the mark, Arabic
 * text starting with a Latin title is laid out left to right, back to front.
 */
export const openingWithName = (text: string): string =>
  appLocale().startsWith("ar") ? `\u200f${text}` : text;

/** An exercise-library value ("Chest", "Barbell"), or as stored when unknown. */
export const libraryLabel = (value: string | null | undefined): string => {
  const raw = (value ?? "").trim();
  const key = `forms.library.${raw.toLowerCase().replace(/\s+/g, "_")}`;
  return raw && i18n.exists(key) ? say(key) : raw;
};

/**
 * What to show when a save failed. Our own checks explain themselves; a
 * Firebase error (it carries a `code`) is English and technical, so it is not shown.
 */
export const saveErrorText = (error: unknown): string =>
  error instanceof Error && !("code" in error) && error.message
    ? error.message
    : say("forms.common.tryAgain");
