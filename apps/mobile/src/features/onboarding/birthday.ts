/**
 * The birthday, held as `YYYY-MM-DD` and edited as three numbers.
 *
 * Stepping back through onboarding re-mounts the picker, so the stored string
 * has to survive the round trip. Parsing is deliberately strict: a value that
 * cannot be read yields null and the caller falls back to its own default,
 * rather than a partially-applied date that silently changes the user's answer.
 */

export type BirthdayParts = { day: number; month: number; year: number };

const pad = (value: number): string => String(value).padStart(2, "0");

export const parseBirthday = (value: string | null | undefined): BirthdayParts | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ""));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // A real calendar day, so 2001-02-30 is rejected rather than rolled forward.
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return { day, month, year };
};

export const formatBirthday = ({ day, month, year }: BirthdayParts): string =>
  `${year}-${pad(month)}-${pad(day)}`;
