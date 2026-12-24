/**
 * What the exercise search sheet is actually showing, and why.
 *
 * THE FAILURE THIS EXISTS TO SURFACE
 *
 * `useExerciseSearch` caught its remote failure and set the results to an empty
 * array. Worse than it sounds, because `filteredExercises` merges the LOCAL
 * library in first — so an outage did not produce an empty sheet, it produced a
 * short one. A coach searching "bulgarian" saw whatever the bundled library
 * happened to hold, concluded the exercise was missing, and typed a custom
 * name. That custom name then fails to match the library in `sessionReview`,
 * so the coach's own review of the session cannot line the log up against the
 * prescription. A silent partial result is how a search outage turns into
 * permanently mismatched data.
 *
 * There were TWO such paths: the Ascend API call had its own `.catch(() => [])`
 * inside the fetch, so a partial outage never reached the outer handler at all.
 * `scope` distinguishes them — losing every source is a different sentence from
 * losing one.
 */

export type SearchFailureScope = "all" | "partial";

export type ExerciseSourceResult<E> =
  | { ok: true; results: E[] }
  | { ok: false };

/** Combines independent sources without letting one failure suppress another. */
export const mergeExerciseSources = <E extends { id?: string }>(
  sources: ExerciseSourceResult<E>[],
): { results: E[]; failure: SearchFailureScope | null } => {
  const successful = (sources ?? []).filter(
    (source): source is { ok: true; results: E[] } => source?.ok === true,
  );
  const seen = new Set<string>();
  const results: E[] = [];
  successful.forEach((source) => {
    (source.results ?? []).forEach((exercise) => {
      const id = exercise?.id;
      if (id && seen.has(id)) return;
      if (id) seen.add(id);
      results.push(exercise);
    });
  });
  const failedCount = (sources?.length ?? 0) - successful.length;
  return {
    results,
    failure: failedCount === 0 ? null : successful.length === 0 ? "all" : "partial",
  };
};

export type ExerciseSearchStatus =
  /** Query too short to search. The library list stands on its own. */
  | "idle"
  | "searching"
  | "error"
  /** Searched, nothing matched, and nothing failed. */
  | "empty"
  | "results";

export type SearchStateInput = {
  query: string;
  minQueryLength: number;
  isSearching: boolean;
  resultCount: number;
  failure: SearchFailureScope | null;
};

/**
 * Which body the sheet renders.
 *
 * `error` outranks `empty` deliberately. Both look like "nothing here", and the
 * whole point is that a coach must be able to tell them apart — "no match" ends
 * the search, "we could not look" means try again.
 */
export const resolveSearchStatus = (input: SearchStateInput): ExerciseSearchStatus => {
  const trimmed = (input?.query ?? "").trim();
  if (input?.isSearching) return "searching";
  // A total failure is reported even mid-query: the results shown are wrong.
  if (input?.failure === "all") return "error";
  if (trimmed.length < (input?.minQueryLength ?? 0)) return "idle";
  if (input?.failure === "partial" && (input?.resultCount ?? 0) === 0) return "error";
  return (input?.resultCount ?? 0) > 0 ? "results" : "empty";
};

/**
 * The message for a failure, or null when there is nothing to report.
 *
 * A partial failure still shows results, so it must NOT claim nothing loaded.
 * It says the list is incomplete, which is the one fact that changes what the
 * coach should do with it.
 */
export const searchFailureMessage = (
  scope: SearchFailureScope | null,
  resultCount = 0,
): string | null => {
  if (!scope) return null;
  if (scope === "all") return "Couldn't load exercises. Check the connection — your session draft is safe.";
  return resultCount > 0
    ? "Some exercises couldn't be loaded, so this list may be incomplete."
    : "Couldn't load exercises. Check the connection — your session draft is safe.";
};

export type GroupableExercise = {
  id?: string;
  muscleGroup?: string | null;
};

export type ExerciseGroup<E extends GroupableExercise> = {
  /** The heading, or "Other" when the library row carries no group. */
  title: string;
  exercises: E[];
};

/**
 * The library grouped by muscle group, in first-seen order.
 *
 * The design's "Recent exercises" row is NOT built: no such data exists
 * anywhere in the app, and a row headed "Recent" populated from the library
 * would be a claim about the coach's history that nothing supports.
 *
 * First-seen rather than alphabetical, so the ordering the search already
 * produced — relevance — survives grouping instead of being resorted under it.
 */
export const groupByMuscleGroup = <E extends GroupableExercise>(
  exercises: E[],
): ExerciseGroup<E>[] => {
  const order: string[] = [];
  const buckets = new Map<string, E[]>();

  (exercises ?? []).forEach((exercise) => {
    const raw = exercise?.muscleGroup;
    const title = typeof raw === "string" && raw.trim() ? raw.trim() : "Other";
    if (!buckets.has(title)) {
      buckets.set(title, []);
      order.push(title);
    }
    buckets.get(title)!.push(exercise);
  });

  return order.map((title) => ({ title, exercises: buckets.get(title)! }));
};

/**
 * The label on the confirm button.
 *
 * Named rather than a bare "Add", so a coach who scrolled after tapping cannot
 * add a different exercise from the one they meant.
 */
export const addExerciseLabel = (name: string | null | undefined): string => {
  const trimmed = (name ?? "").trim();
  return trimmed ? `Add ${trimmed}` : "Add exercise";
};

/** The offer to create what the coach typed, when nothing matched it. */
export const createCustomLabel = (query: string | null | undefined): string | null => {
  const trimmed = (query ?? "").trim();
  return trimmed ? `Create "${trimmed}"` : null;
};
