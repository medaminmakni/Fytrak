import { say } from "../../i18n/say";
import { formatClientProgramDate } from "../programs/programDateInput";
import { isValidDateKey } from "../../utils/dateKeys";

/**
 * Between a picker's `Date` and the `YYYY-MM-DD` key the app stores.
 *
 * THE CONVERSION HAS TO USE LOCAL PARTS, NOT `toISOString()`.
 *
 * A picker returns a `Date` at local midnight. `toISOString()` converts that to
 * UTC first, so anyone west of Greenwich gets the PREVIOUS day: midnight on the
 * 18th in New York is 04:00 UTC on the 18th — fine — but midnight on the 18th
 * in Auckland is 11:00 UTC on the 17th. Reading `getFullYear/getMonth/getDate`
 * takes the calendar day the user actually tapped, which is the only thing a
 * date key is meant to record.
 *
 * This is the same class of bug the client-timezone work fixed on the read
 * side; it would have re-entered through the write side.
 */

const pad = (value: number): string => String(value).padStart(2, "0");

/** The calendar day a picker landed on, as a date key. */
export const dateToKey = (date: Date | null | undefined): string | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * A date key as a `Date` at LOCAL midnight, for seeding the picker.
 *
 * Parsing `new Date("2026-08-18")` would read it as UTC midnight and shift the
 * displayed day backwards for western zones — the inverse of the bug above.
 */
export const keyToDate = (key: string | null | undefined): Date | null => {
  if (!isValidDateKey(key)) return null;
  const [year, month, day] = (key as string).split("-").map(Number);
  return new Date(year, month - 1, day);
};

/** The picker's starting point: the current value, else a sensible default. */
export const initialPickerDate = (
  value: string | null | undefined,
  fallback: string | null | undefined,
  now: Date = new Date(),
): Date => keyToDate(value) ?? keyToDate(fallback) ?? now;

/**
 * Clamps a chosen key into an allowed window.
 *
 * Returns the reason rather than silently moving the date: a field that
 * relocates the user's choice without saying so is how a session ends up on a
 * day nobody picked.
 */
export const checkDateBounds = (
  key: string,
  minDateKey?: string | null,
  maxDateKey?: string | null,
): { ok: true } | { ok: false; message: string } => {
  if (!isValidDateKey(key)) return { ok: false, message: say("forms.date.real") };
  if (isValidDateKey(minDateKey) && key < (minDateKey as string)) {
    return { ok: false, message: say("forms.date.from", { date: formatClientProgramDate(minDateKey) }) };
  }
  if (isValidDateKey(maxDateKey) && key > (maxDateKey as string)) {
    return { ok: false, message: say("forms.date.upTo", { date: formatClientProgramDate(maxDateKey) }) };
  }
  return { ok: true };
};
