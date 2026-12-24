import { figures, say, sayCount } from "../../i18n/say";
import { validateSuggestedSet } from "./programSchedule";

/**
 * The session editor's rules, kept out of the component.
 *
 * Two of these fix data the editor was quietly corrupting.
 *
 * STALE FIELDS. Switching an exercise from "Weight × reps" to "Time" used to
 * keep `targetWeight` and `targetReps` on every set. `validateSuggestedSet`
 * only checks the field the CURRENT type requires, so the program saved
 * happily — carrying a weight prescription on a timed plank. Switch back and
 * the old numbers reappear as though the coach had typed them. A set now
 * carries only the fields its own type uses.
 *
 * ADD SET. The design says "Add set · copies the last one", and it matters more
 * than it sounds: prescribing 3 × 8 × 80 kg meant typing eight and eighty three
 * times, into 44pt inputs, on a phone. Copying is also the safe direction — the
 * coach edits down from a real prescription rather than up from blanks.
 */

export type EditorSetType = "WEIGHT_REPS" | "BODYWEIGHT" | "REPS_ONLY" | "TIME";

export type EditorSet = {
  type: EditorSetType;
  targetReps?: number;
  targetWeight?: number;
  targetDurationSec?: number;
  /** Asked-for effort, 1–10. Carried by every set type. */
  targetRpe?: number;
};

export type EditorExercise = {
  id?: string;
  name: string;
  instructions?: string;
  restTimeSec?: number;
  suggestedSets: EditorSet[];
};

/** Which fields each type actually uses. The single source for both rules below. */
const FIELDS_FOR: Record<EditorSetType, (keyof EditorSet)[]> = {
  WEIGHT_REPS: ["targetReps", "targetWeight", "targetRpe"],
  BODYWEIGHT: ["targetReps", "targetRpe"],
  REPS_ONLY: ["targetReps", "targetRpe"],
  // Effort applies to a timed set as much as a loaded one, so switching type
  // must not silently discard an RPE the coach already asked for.
  TIME: ["targetDurationSec", "targetRpe"],
};

/**
 * A set carrying only what its type uses.
 *
 * Dropping rather than zeroing: `targetWeight: 0` is a prescription of zero
 * kilograms, which is a claim. Absent is the absence of a claim.
 */
export const normalizeSetForType = (set: EditorSet, type: EditorSetType): EditorSet => {
  const keep = FIELDS_FOR[type] ?? [];
  const next: EditorSet = { type };
  keep.forEach((field) => {
    const value = set?.[field];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      (next as Record<string, unknown>)[field] = value;
    }
  });
  return next;
};

/** Retypes every set in an exercise, discarding fields the new type cannot use. */
export const applySetType = (sets: EditorSet[], type: EditorSetType): EditorSet[] =>
  (sets ?? []).map((set) => normalizeSetForType(set, type));

/**
 * The next set, copied from the last one.
 *
 * Falls back to a bare set of the right type when there is nothing to copy —
 * never to an invented 8 × 60, which would put numbers the coach never chose
 * into a client's prescription.
 */
export const nextSetFrom = (sets: EditorSet[], fallbackType: EditorSetType = "WEIGHT_REPS"): EditorSet => {
  const last = (sets ?? [])[sets.length - 1];
  if (!last) return { type: fallbackType };
  return normalizeSetForType(last, last.type ?? fallbackType);
};

/** Stable, never derived from array position — `move` reorders these. */
let exerciseCounter = 0;
export const makeExerciseId = (): string => {
  exerciseCounter += 1;
  return `ex-${Date.now().toString(36)}-${exerciseCounter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
};

/**
 * Backfills ids without touching anything that already has one.
 *
 * `ProgramSessionExercise.id` is documented as "Stable identity. Never array
 * position — reordering must not re-identify", and nothing ever wrote it. The
 * editor lets a coach reorder exercises, which is exactly when identity matters.
 */
export const withExerciseIds = <E extends EditorExercise>(exercises: E[]): E[] =>
  (exercises ?? []).map((exercise) =>
    exercise?.id ? exercise : { ...exercise, id: makeExerciseId() },
  );

/** Keeps the same exercise expanded when two rows trade places. */
export const openIndexAfterMove = (
  openIndex: number | null,
  fromIndex: number,
  toIndex: number,
): number | null => {
  if (openIndex === fromIndex) return toIndex;
  if (openIndex === toIndex) return fromIndex;
  return openIndex;
};

/** Keeps indexes aligned after deletion; deleting the open row closes it. */
export const openIndexAfterRemoval = (
  openIndex: number | null,
  removedIndex: number,
): number | null => {
  if (openIndex === null) return null;
  if (openIndex === removedIndex) return null;
  return openIndex > removedIndex ? openIndex - 1 : openIndex;
};

const distinct = (values: number[]): number[] => Array.from(new Set(values));

const joinValues = (values: (number | undefined)[]): string | null => {
  const present = values.filter((value): value is number => typeof value === "number" && value > 0);
  if (present.length === 0) return null;
  const unique = distinct(present);
  // Uniform reads as one number; varied is spelled out rather than averaged.
  return unique.length === 1 ? String(unique[0]) : present.join("/");
};

export type ExerciseSummary = {
  /** "3 sets · 8 × 80 kg · rest 90s", built only from what the coach entered. */
  text: string;
  /** True when any set fails the same rule the save path enforces. */
  hasIssue: boolean;
};

/**
 * The one-line summary a COLLAPSED exercise card shows.
 *
 * `hasIssue` exists because collapsing must never hide an incomplete set. A
 * card folded shut over a set with no target weight would let a coach reach the
 * footer believing the session was finished.
 */
export const exerciseSummary = (exercise: EditorExercise): ExerciseSummary => {
  const sets = exercise?.suggestedSets ?? [];
  const hasIssue = sets.length === 0 || sets.some((set) => validateSuggestedSet(set) !== null);
  if (sets.length === 0) return { text: say("forms.program.noSetsYet"), hasIssue: true };

  const type = sets[0]?.type ?? "WEIGHT_REPS";
  const parts: string[] = [sayCount("forms.unit.sets", sets.length)];

  if (type === "TIME") {
    const durations = joinValues(sets.map((set) => set.targetDurationSec));
    if (durations) parts.push(say("forms.unit.seconds", { value: figures(durations) }));
  } else {
    const reps = joinValues(sets.map((set) => set.targetReps));
    const weights = type === "WEIGHT_REPS" ? joinValues(sets.map((set) => set.targetWeight)) : null;
    if (reps && weights) parts.push(say("forms.unit.kg", { value: figures(`${reps} × ${weights}`) }));
    else if (reps) parts.push(say("forms.unit.reps", { value: figures(reps) }));
  }

  if (typeof exercise.restTimeSec === "number" && exercise.restTimeSec > 0) {
    parts.push(say("forms.unit.rest", { value: say("forms.unit.seconds", { value: exercise.restTimeSec }) }));
  }
  return { text: parts.join(" · "), hasIssue };
};

/** Column headings for the open card, matching the fields the type shows. */
export const setColumnsFor = (type: EditorSetType): string[] => {
  switch (type) {
    case "TIME":
      return ["Set", "Duration"];
    case "WEIGHT_REPS":
      // The component renders weight first, then reps.
      return ["Set", "Weight", "Reps"];
    default:
      return ["Set", "Reps"];
  }
};
