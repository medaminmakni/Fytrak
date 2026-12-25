import { figures, say } from "../../i18n/say";
import { addDaysToDateKey, isValidDateKey } from "../../utils/dateKeys";
import { programDayCount, sessionDateKey } from "./programSchedule";
import { weekdayLabel, formatClientProgramDate, programDateRangeLabel } from "./programDateInput";
import type { EditorExercise, EditorSet } from "./sessionEditor";

/**
 * The gate before an irreversible write.
 *
 * Assignment publishes a program a client immediately trains against, and V0
 * has no edit path afterwards. So the last screen before it has one job: let a
 * coach confirm the program is the one they meant, including the single fact
 * counts cannot convey — WHICH DAY the first session lands on. A coach who
 * mistyped the start date catches it on that line and nowhere else.
 *
 * Everything here is derived from the draft in hand. Nothing is fetched, and
 * nothing is estimated.
 */

export type ReviewSession = {
  id: string;
  title: string;
  dayOffset?: number | null;
  estimatedMinutes?: number | null;
  exercises?: EditorExercise[] | null;
};

export type ReviewWeek = {
  id?: string;
  weekNumber: number;
  title?: string | null;
  sessions?: ReviewSession[] | null;
};

export type ReviewFirstSession = {
  /** "Monday, 17 August" — spelled out, because this is the sanity check. */
  dateLabel: string;
  title: string;
  exerciseCount: number;
  estimatedMinutes: number | null;
};

export type ProgramReviewSummary = {
  weekCount: number;
  sessionCount: number;
  exerciseCount: number;
  /** Total days the program spans, or 0 when the duration is unusable. */
  dayCount: number;
  /** "17 Aug – 13 Sep", or null without a valid start. */
  rangeLabel: string | null;
  /** Null when no session has a resolvable date — then there is nothing to confirm. */
  firstSession: ReviewFirstSession | null;
};

const allSessions = (weeks: ReviewWeek[]): ReviewSession[] =>
  (weeks ?? []).flatMap((week) => week?.sessions ?? []).filter(Boolean);

export const programReviewSummary = (
  weeks: ReviewWeek[],
  startDateKey: string | null | undefined,
  durationWeeks: number,
): ProgramReviewSummary => {
  const sessions = allSessions(weeks);
  const dayCount = programDayCount(durationWeeks);
  const lastDateKey =
    dayCount > 0 && isValidDateKey(startDateKey)
      ? addDaysToDateKey(startDateKey as string, dayCount - 1)
      : null;

  const dated = sessions
    .map((session) => ({ session, dateKey: sessionDateKey(startDateKey, session.dayOffset) }))
    .filter((entry): entry is { session: ReviewSession; dateKey: string } => entry.dateKey !== null)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const first = dated[0];
  return {
    weekCount: (weeks ?? []).length,
    sessionCount: sessions.length,
    exerciseCount: sessions.reduce((sum, session) => sum + (session.exercises?.length ?? 0), 0),
    dayCount,
    rangeLabel: programDateRangeLabel(startDateKey, lastDateKey),
    firstSession: first
      ? {
          dateLabel: formatClientProgramDate(first.dateKey) as string,
          title: first.session.title?.trim() || say("forms.program.untitledSession"),
          exerciseCount: first.session.exercises?.length ?? 0,
          estimatedMinutes:
            typeof first.session.estimatedMinutes === "number" && first.session.estimatedMinutes > 0
              ? first.session.estimatedMinutes
              : null,
        }
      : null,
  };
};

export type WeeklyScheduleRow = {
  weekNumber: number;
  title: string;
  /** ["Mon", "Wed", "Fri"] in date order. Empty when nothing is dated. */
  dayLabels: string[];
  sessionCount: number;
};

/** The at-a-glance shape of the program: which weekdays each week trains. */
export const weeklyScheduleRows = (
  weeks: ReviewWeek[],
  startDateKey: string | null | undefined,
): WeeklyScheduleRow[] =>
  (weeks ?? []).map((week) => {
    const dated = (week?.sessions ?? [])
      .map((session) => sessionDateKey(startDateKey, session?.dayOffset))
      .filter((key): key is string => key !== null)
      .sort();
    return {
      weekNumber: week.weekNumber,
      title: week.title?.trim() || say("forms.program.week", { number: week.weekNumber }),
      dayLabels: dated.map(weekdayLabel),
      sessionCount: week?.sessions?.length ?? 0,
    };
  });

// ---------------------------------------------------------------------------
// Overlap
// ---------------------------------------------------------------------------

export type ExistingProgramRange = {
  id: string;
  title?: string | null;
  startDateKey?: string | null;
  durationWeeks: number;
  status?: string | null;
  weeks?: ReviewWeek[] | null;
};

export type ProgramOverlap = {
  programId: string;
  title: string;
  /** The overlapping window itself, not either program's full range. */
  fromDateKey: string;
  toDateKey: string;
  fromLabel: string | null;
  toLabel: string | null;
  /** Sessions of the EXISTING program that fall inside the window. */
  supersededSessions: number;
  /** That program's total dated sessions, for "5 of 12". */
  totalSessions: number;
};

export type OverlapReadWindow = { fromDateKey: string; toDateKey: string };

/**
 * Bounded Firestore window containing every program that could overlap.
 * Sixteen weeks covers legacy programs created before the current 12-week cap.
 */
export const overlapReadWindow = (
  proposed: { startDateKey?: string | null; durationWeeks: number },
  maxExistingWeeks = 16,
): OverlapReadWindow | null => {
  const range = rangeOf(proposed?.startDateKey, proposed?.durationWeeks);
  if (!range || !Number.isInteger(maxExistingWeeks) || maxExistingWeeks < 1) return null;
  return {
    fromDateKey: addDaysToDateKey(range.from, -(maxExistingWeeks * 7 - 1)),
    toDateKey: range.to,
  };
};

const rangeOf = (startDateKey: string | null | undefined, durationWeeks: number) => {
  if (!isValidDateKey(startDateKey)) return null;
  const days = programDayCount(durationWeeks);
  if (days === 0) return null;
  return { from: startDateKey as string, to: addDaysToDateKey(startDateKey as string, days - 1) };
};

/**
 * Which existing programs the proposed one will overlap.
 *
 * Computed entirely client-side by comparing the two fields both programs
 * already carry — `startDateKey` and `durationWeeks`. No new Firestore field,
 * and no change to plan resolution: this only DESCRIBES what
 * `selectActiveProgram` will do once both are published.
 *
 * Drafts are excluded: an unpublished program cannot supersede anything.
 *
 * WHAT THIS DELIBERATELY DOES NOT REPORT
 *
 * The design's "4 logged · unchanged" line is absent. Completion counts come
 * from a workout listener capped at 50 documents, which cannot prove a total
 * for a twelve-week program — and a wrong number here sits directly above the
 * one irreversible button in the product. The superseded-session count is
 * derived from the schedule, which the program document states exactly.
 */
export const detectProgramOverlaps = (
  proposed: { startDateKey?: string | null; durationWeeks: number },
  existing: ExistingProgramRange[],
): ProgramOverlap[] => {
  const proposedRange = rangeOf(proposed?.startDateKey, proposed?.durationWeeks);
  if (!proposedRange) return [];

  return (existing ?? [])
    .filter((program) => program && program.status !== "draft")
    .map((program) => {
      const range = rangeOf(program.startDateKey, program.durationWeeks);
      if (!range) return null;

      const from = proposedRange.from > range.from ? proposedRange.from : range.from;
      const to = proposedRange.to < range.to ? proposedRange.to : range.to;
      if (from > to) return null;

      const dated = (program.weeks ?? [])
        .flatMap((week) => week?.sessions ?? [])
        .map((session) => sessionDateKey(program.startDateKey, session?.dayOffset))
        .filter((key): key is string => key !== null);

      return {
        programId: program.id,
        title: program.title?.trim() || say("forms.program.untitled"),
        fromDateKey: from,
        toDateKey: to,
        fromLabel: formatClientProgramDate(from),
        toLabel: formatClientProgramDate(to),
        supersededSessions: dated.filter((key) => key >= from && key <= to).length,
        totalSessions: dated.length,
      };
    })
    .filter((overlap): overlap is ProgramOverlap => overlap !== null)
    .sort((a, b) => a.fromDateKey.localeCompare(b.fromDateKey));
};

// ---------------------------------------------------------------------------
// Read-only prescription rendering
// ---------------------------------------------------------------------------

/**
 * One exercise's prescription, in its own type's idiom.
 *
 * Every set is listed rather than collapsed — this is the last place a coach
 * reads the plan before it becomes immutable, and "3 sets of 8" hides that the
 * third was meant to be a heavier six.
 */
export const prescriptionLine = (exercise: EditorExercise): string => {
  const sets: EditorSet[] = exercise?.suggestedSets ?? [];
  if (sets.length === 0) return say("forms.program.noSets");

  const type = sets[0]?.type ?? "WEIGHT_REPS";
  let body: string;

  if (type === "TIME") {
    body = sets.map((set) => (set.targetDurationSec ? say("forms.unit.seconds", { value: set.targetDurationSec }) : "—")).join(" · ");
  } else if (type === "WEIGHT_REPS") {
    body = say("forms.unit.kg", {
      value: figures(sets
        .map((set) => (set.targetReps && set.targetWeight ? `${set.targetReps}×${set.targetWeight}` : "—"))
        .join(" · ")),
    });
  } else {
    body = say("forms.unit.reps", {
      value: figures(sets.map((set) => (set.targetReps ? String(set.targetReps) : "—")).join(" · ")),
    });
  }

  const rest =
    typeof exercise.restTimeSec === "number" && exercise.restTimeSec > 0
      ? ` · ${say("forms.unit.rest", { value: say("forms.unit.seconds", { value: exercise.restTimeSec }) })}`
      : "";
  return `${body}${rest}`;
};

export type ReviewSessionRow = {
  id: string;
  title: string;
  /** "Week 1 · Mon 17 Aug", or just the week when undated. */
  heading: string;
  exerciseCount: number;
  estimatedMinutes: number | null;
  exercises: { id: string; name: string; prescription: string }[];
};

/** Every session, flattened and dated, for the read-only inspection list. */
export const reviewSessionRows = (
  weeks: ReviewWeek[],
  startDateKey: string | null | undefined,
): ReviewSessionRow[] =>
  (weeks ?? []).flatMap((week) =>
    (week?.sessions ?? []).map((session) => {
      const label = formatClientProgramDate(sessionDateKey(startDateKey, session?.dayOffset));
      return {
        id: session.id,
        title: session.title?.trim() || say("forms.program.untitledSession"),
        heading: say("forms.program.weekSession", {
          week: week.weekNumber,
          session: label ?? say("forms.program.noDate"),
        }),
        exerciseCount: session.exercises?.length ?? 0,
        estimatedMinutes:
          typeof session.estimatedMinutes === "number" && session.estimatedMinutes > 0
            ? session.estimatedMinutes
            : null,
        exercises: (session.exercises ?? []).map((exercise, exerciseIndex) => ({
          id: exercise.id ?? `${session.id}-exercise-${exerciseIndex}`,
          name: exercise.name?.trim() || say("forms.program.unnamedExercise"),
          prescription: prescriptionLine(exercise),
        })),
      };
    }),
  );
