import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  formatClientProgramDate,
  programDateRangeLabel,
} from "../features/programs/programDateInput";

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

/**
 * Translation plus the formatting that has to follow the app language: client
 * dates and code-selected plurals.
 */
export function useLocaleFormat() {
  const { t, i18n } = useTranslation();
  const locale = useMemo(() => intlLocaleFor(i18n.language), [i18n.language]);

  const formatDate = useCallback(
    (dateKey: string | null | undefined) => formatClientProgramDate(dateKey, locale),
    [locale],
  );
  const formatRange = useCallback(
    (start: string | null | undefined, end: string | null | undefined) =>
      programDateRangeLabel(start, end, locale),
    [locale],
  );
  const tCount = useCallback(
    (base: string, count: number, params: Record<string, unknown> = {}) =>
      t(pluralKey(base, count), { count, ...params }),
    [t],
  );

  return { t, locale, formatDate, formatRange, tCount };
}
