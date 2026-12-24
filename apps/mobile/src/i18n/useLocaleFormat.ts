import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  formatClientProgramDate,
  programDateRangeLabel,
} from "../features/programs/programDateInput";
import { intlLocaleFor, pluralKey } from "./say";

export { intlLocaleFor, pluralKey };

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
