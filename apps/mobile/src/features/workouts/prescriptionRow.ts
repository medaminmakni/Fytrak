import type { ProgramSuggestedSetShape, WorkoutSet } from "../../types/domain";

/**
 * The bridge between a PRESCRIBED set and the shared set row.
 *
 * `WorkoutSetRow` was built for logging, so it binds to what was done —
 * `weight`, `reps`, `durationSec`, `rpe`, `isCompleted`. A prescription holds
 * what was ASKED — `targetWeight`, `targetReps`, `targetDurationSec`,
 * `targetRpe`, and nothing completed. Same five columns, different nouns.
 *
 * These two functions are the whole translation. They lived as private copies
 * inside PrescribeWorkoutScreen; the template editor needed the identical pair,
 * and a second copy is how the two screens quietly drift into disagreeing about
 * what a set is.
 */

/** A prescription set, shaped for the shared row. Never completed, never rated. */
export const asRowSet = (set: ProgramSuggestedSetShape): WorkoutSet => ({
  weight: set.targetWeight,
  reps: set.targetReps,
  durationSec: set.targetDurationSec,
  /* The row renders rpe as text; storage keeps it numeric. */
  rpe: set.targetRpe != null ? String(set.targetRpe) : "",
  isCompleted: false,
} as WorkoutSet);

/** The row edits `weight`/`reps`/`durationSec`/`rpe`; storage holds targets. */
export const TARGET_FIELD: Record<string, keyof ProgramSuggestedSetShape> = {
  weight: "targetWeight",
  reps: "targetReps",
  durationSec: "targetDurationSec",
  rpe: "targetRpe",
};
