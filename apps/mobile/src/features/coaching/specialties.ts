/**
 * The specialties a coach can pick, and the trainee's discovery filters.
 *
 * These were two separate lists. Discovery offered "Weight Loss" and
 * "Endurance", which no coach could ever select, so those filters could only
 * ever return an empty page — while "Fat Loss", "HIIT", "Rehab" and others
 * that coaches DID pick could not be filtered for at all. One list now feeds
 * both screens.
 *
 * The stored value is the English label (existing profiles already hold these
 * strings). Display goes through `specialty.<value>` when a translation
 * exists; a custom specialty typed in the profile editor shows as written.
 */
export const COACH_SPECIALTIES = [
  "Fat Loss",
  "Muscle Gain",
  "Bodybuilding",
  "Yoga",
  "Powerlifting",
  "HIIT",
  "Nutrition",
  "Rehab",
] as const;

export type CoachSpecialty = (typeof COACH_SPECIALTIES)[number];

export const isKnownSpecialty = (value: string): value is CoachSpecialty =>
  (COACH_SPECIALTIES as readonly string[]).includes(value);

/** Translation key for a stored specialty, or null for a custom one. */
export const specialtyKey = (value: string): string | null =>
  isKnownSpecialty(value) ? `specialty.${value.replace(/\s+/g, "_")}` : null;
