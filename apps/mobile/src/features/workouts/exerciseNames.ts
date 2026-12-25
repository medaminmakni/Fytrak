import { EXERCISE_LIBRARY, t as inReadersLanguage, type ExerciseLibraryItem } from "../../constants/exercises";

/**
 * One exercise, whatever language it was saved in.
 *
 * Workouts and programs store an exercise's NAME, in the language of whoever
 * picked it. A coach's "Barbell Bench Press" and a client's "Développé couché
 * barre" are the same lift, so names are never compared or shown directly:
 * compare with `exerciseKey`, show with `exerciseLabel`.
 *
 * Only the bundled library is known here. A name someone typed, or one from the
 * online library, stays exactly as written.
 */
const tidy = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, " ");

const libraryByName = new Map<string, ExerciseLibraryItem>();
EXERCISE_LIBRARY.forEach((exercise) => {
  [exercise.name.en, exercise.name.fr, exercise.name.ar].forEach((name) => {
    if (name && !libraryByName.has(tidy(name))) libraryByName.set(tidy(name), exercise);
  });
});

export const libraryExerciseNamed = (name: string | null | undefined): ExerciseLibraryItem | null =>
  (name && libraryByName.get(tidy(name))) || null;

/** Same key = same exercise. Empty when there is no name. */
export const exerciseKey = (name: string | null | undefined): string => {
  const exercise = libraryExerciseNamed(name);
  return exercise ? `library:${exercise.id}` : tidy(name ?? "");
};

/** The name in the reader's language, or as stored when it is not a library exercise. */
export const exerciseLabel = (name: string | null | undefined): string => {
  const exercise = libraryExerciseNamed(name);
  return exercise ? inReadersLanguage(exercise.name) : name ?? "";
};
