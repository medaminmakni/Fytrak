import { appLocale, say } from "../../i18n/say";
import { addDaysToDateKey, daysBetweenDateKeys, isValidDateKey } from "../../utils/dateKeys";
import { programDayCount, sessionDateKey } from "./programSchedule";

export type ProgramWeekDateRange = {
  firstDateKey: string;
  lastDateKey: string;
};

export type SessionDateInputResult =
  | { ok: true; dayOffset: number | null }
  | { ok: false; message: string };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Formats a client-local date key without consulting the reader's timezone.
 *
 * THE ONLY PROGRAM DATE FORMATTER. Everything a coach reads about a program
 * date comes through here or `programDateRangeLabel` below. Three spellings of
 * one day had briefly coexisted — "Monday, 17 August", "Mon, 17 Aug" and
 * "Mon 17 Aug" — two of them on the same screen, one row apart, describing the
 * same session. A coach reading that has to stop and check whether they are
 * looking at two different things.
 */
/**
 * Localised formatting for a non-English app language.
 *
 * English keeps the hand-rolled output above, byte for byte — it is asserted in
 * tests and matches the design. Other languages go through `Intl` pinned to
 * UTC, which is what keeps a date key on its own day whatever the device zone.
 * If the runtime lacks the locale, the English form is returned rather than
 * nothing: a readable date in the wrong language beats a blank.
 */
const intlFormat = (date: Date, locale: string | undefined, options: Intl.DateTimeFormatOptions): string | null => {
  if (!locale || locale.toLowerCase().startsWith("en")) return null;
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(date);
  } catch {
    return null;
  }
};

/** "Mon", in the app language. */
export const weekdayLabel = (dateKey: string): string => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return intlFormat(date, appLocale(), { weekday: "short" }) ?? WEEKDAYS[date.getUTCDay()];
};

export const formatClientProgramDate = (
  dateKey: string | null | undefined,
  locale: string = appLocale(),
): string | null => {
  if (!isValidDateKey(dateKey)) return null;
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return intlFormat(date, locale, { weekday: "short", day: "numeric", month: "short" })
    ?? `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
};

/** "17 Aug – 30 Aug". Null unless BOTH ends are known — a half range is not a range. */
export const programDateRangeLabel = (
  startDateKey: string | null | undefined,
  endDateKey: string | null | undefined,
  locale: string = appLocale(),
): string | null => {
  if (!isValidDateKey(startDateKey) || !isValidDateKey(endDateKey)) return null;
  const from = new Date(`${startDateKey}T00:00:00.000Z`);
  const to = new Date(`${endDateKey}T00:00:00.000Z`);
  const dayMonth: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const fromLocal = intlFormat(from, locale, dayMonth);
  const toLocal = intlFormat(to, locale, dayMonth);
  if (fromLocal && toLocal) return `${fromLocal} – ${toLocal}`;
  return `${from.getUTCDate()} ${MONTHS[from.getUTCMonth()]} – ${to.getUTCDate()} ${MONTHS[to.getUTCMonth()]}`;
};

/** Resolves an internal offset into the date key and label a coach can read. */
export const resolveSessionProgramDate = (
  startDateKey: string | null | undefined,
  dayOffset: number | null | undefined,
): { dateKey: string; label: string } | null => {
  const dateKey = sessionDateKey(startDateKey, dayOffset);
  const label = formatClientProgramDate(dateKey);
  return dateKey && label ? { dateKey, label } : null;
};

/** The seven client-local dates represented by a week in the builder. */
export const programWeekDateRange = (
  startDateKey: string | null | undefined,
  weekNumber: number,
  durationWeeks: number,
): ProgramWeekDateRange | null => {
  if (!isValidDateKey(startDateKey)) return null;
  if (!Number.isInteger(durationWeeks) || durationWeeks < 1) return null;
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > durationWeeks) return null;

  const firstOffset = (weekNumber - 1) * 7;
  return {
    firstDateKey: addDaysToDateKey(startDateKey as string, firstOffset),
    lastDateKey: addDaysToDateKey(startDateKey as string, firstOffset + 6),
  };
};

/**
 * Converts a coach-entered client date back to the persisted day offset.
 * Blank intentionally means unscheduled; malformed or misplaced dates never
 * get clamped or silently moved to another week.
 */
export const parseSessionProgramDate = ({
  startDateKey,
  selectedDateKey,
  weekNumber,
  durationWeeks,
  occupiedOffsets = [],
}: {
  startDateKey: string | null | undefined;
  selectedDateKey: string | null | undefined;
  weekNumber: number;
  durationWeeks: number;
  /** Offsets belonging to every other session in the program. */
  occupiedOffsets?: (number | null | undefined)[];
}): SessionDateInputResult => {
  if (!isValidDateKey(startDateKey)) {
    return { ok: false, message: say("forms.program.startFirst") };
  }

  const value = (selectedDateKey ?? "").trim();
  if (value.length === 0) return { ok: true, dayOffset: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !isValidDateKey(value)) {
    return { ok: false, message: say("forms.date.real") };
  }

  const totalDays = programDayCount(durationWeeks);
  if (totalDays === 0) {
    return { ok: false, message: say("forms.program.durationFirst") };
  }

  const offset = daysBetweenDateKeys(startDateKey as string, value);
  if (offset < 0 || offset >= totalDays) {
    const finalDateKey = addDaysToDateKey(startDateKey as string, totalDays - 1);
    return {
      ok: false,
      message: say("forms.date.between", {
        from: formatClientProgramDate(startDateKey),
        to: formatClientProgramDate(finalDateKey),
      }),
    };
  }

  const weekRange = programWeekDateRange(startDateKey, weekNumber, durationWeeks);
  if (!weekRange || value < weekRange.firstDateKey || value > weekRange.lastDateKey) {
    if (!weekRange) return { ok: false, message: say("forms.program.weekOutside") };
    return {
      ok: false,
      message: say("forms.program.weekRuns", {
        week: weekNumber,
        from: formatClientProgramDate(weekRange.firstDateKey),
        to: formatClientProgramDate(weekRange.lastDateKey),
      }),
    };
  }

  const occupied = occupiedOffsets.some(
    (candidate) => Number.isInteger(candidate) && candidate === offset,
  );
  if (occupied) return { ok: false, message: say("forms.program.dateTaken") };

  return { ok: true, dayOffset: offset };
};
