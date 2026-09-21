import type { ProgramSuggestedSetShape } from "../../types/domain";

/**
 * One shape for prescribed work, whichever way it was stored.
 *
 * A daily prescription used to carry a SUMMARY — `targetSets: 4`,
 * `targetReps: "10-12"`, `restTime: "60s"` — while a program session carried
 * per-set targets. Two models for the same idea, so the two screens could never
 * share a card, and a coach could not prescribe a top set on the daily path at
 * all: "4 sets of 10-12" cannot say 8×80 · 8×80 · 6×90.
 *
 * Worse, `targetReps` is a STRING. Nothing downstream could compare "10-12"
 * against what was actually lifted, which is why the coach's review can only
 * line up program sessions and not daily prescriptions.
 *
 * Nothing here migrates a document. Old prescriptions are read through
 * `prescriptionSets` and rendered like every other set; new ones are written
 * with real per-set targets.
 */

export type LegacyPrescribedExercise = {
  type?: string | null;
  suggestedSets?: ProgramSuggestedSetShape[] | null;
  targetSets?: number | null;
  targetReps?: string | null;
  restTime?: string | null;
};

/** The leading number in free text like "10-12" or "8 reps", or undefined. */
export const parseLegacyReps = (raw: string | null | undefined): number | undefined => {
  const match = /(\d+)/.exec(String(raw ?? ""));
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
};

/** Seconds from free text like "60s" or "90", or undefined. */
export const parseLegacyRest = (raw: string | null | undefined): number | undefined => {
  const match = /(\d+)/.exec(String(raw ?? ""));
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
};

/**
 * The sets to render for an exercise, from either storage shape.
 *
 * When only the legacy summary exists, "4 sets of 10-12" expands to four sets
 * of ten. That expansion is a READING of what the coach wrote, not an
 * invention: the count and the number both came from them. The upper bound of
 * a range is deliberately dropped rather than averaged — a range cannot be
 * represented per-set, and picking the middle would state a number nobody set.
 */
export const prescriptionSets = (
  exercise: LegacyPrescribedExercise,
): ProgramSuggestedSetShape[] => {
  const stored = exercise?.suggestedSets;
  if (Array.isArray(stored) && stored.length > 0) return stored;

  const count = exercise?.targetSets;
  if (!Number.isInteger(count) || (count as number) < 1) return [];

  const type = (exercise?.type ?? "WEIGHT_REPS") as ProgramSuggestedSetShape["type"];
  const reps = parseLegacyReps(exercise?.targetReps);
  return Array.from({ length: count as number }, () => ({
    type,
    // A legacy prescription never recorded load or RPE, so neither is invented.
    ...(type === "TIME" ? { targetDurationSec: reps } : { targetReps: reps }),
  }));
};

/** True when the exercise still only has the old summary. */
export const isLegacyPrescription = (exercise: LegacyPrescribedExercise): boolean =>
  !Array.isArray(exercise?.suggestedSets) || exercise.suggestedSets.length === 0;

/**
 * The legacy pair, kept in sync when writing.
 *
 * Older clients still read `targetSets`/`targetReps`, so a new prescription
 * writes both shapes. `targetReps` reports the range it actually contains
 * rather than flattening to one number.
 */
export const legacySummaryFor = (
  sets: ProgramSuggestedSetShape[],
): { targetSets: number; targetReps: string } => {
  const list = sets ?? [];
  const reps = list
    .map((set) => set.targetReps ?? set.targetDurationSec)
    .filter((value): value is number => typeof value === "number" && value > 0);
  if (reps.length === 0) return { targetSets: list.length, targetReps: "" };
  const low = Math.min(...reps);
  const high = Math.max(...reps);
  return { targetSets: list.length, targetReps: low === high ? String(low) : `${low}-${high}` };
};
