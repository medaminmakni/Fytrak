import { say } from "../../i18n/say";
import { MAX_SESSIONS_PER_WEEK, programDayCount } from "./programSchedule";
import { formatClientProgramDate, programDateRangeLabel, programWeekDateRange } from "./programDateInput";
import { sessionDateKey } from "./programSchedule";

/**
 * The schedule builder's rules, kept out of the screen.
 *
 * Three things went wrong in the previous builder, and all three were
 * structural rather than cosmetic:
 *
 * 1. "Duplicate week" APPENDED a week without touching `durationWeeks`. A
 *    four-week program silently grew a fifth week whose sessions landed on
 *    offsets outside `programDayCount(4)` — invisible until final validation
 *    rejected the whole program. Copying now targets an EXISTING week only, so
 *    duration is a fact the coach set and nothing else may change.
 *
 * 2. New sessions took `${week.id}-s${n}` as an id, derived from position.
 *    Add, remove, add again and two sessions collide. The builder's own
 *    docblock records this as a fixed bug, and it was still live in the add
 *    path. Completion matches on session id, so a collision credits one
 *    session's workout to another.
 *
 * 3. `Array.find` for a free day returned `undefined` when a week was full,
 *    producing a session with no day rather than refusing to add one.
 */

export type BuilderSession = {
  id: string;
  sessionNumber: number;
  title: string;
  estimatedMinutes: number;
  exercises: unknown[];
  isCompleted: boolean;
  dayOffset?: number | null;
};

export type BuilderWeek = {
  id: string;
  weekNumber: number;
  title: string;
  sessions: BuilderSession[];
};

export type BuilderScaffoldConfig = {
  durationWeeks: number;
  sessionsPerWeek: number;
};

export type ProgramIssueLayout = {
  scaffoldY: number | null | undefined;
  weekY: number | null | undefined;
  sessionListY?: number | null;
  sessionY?: number | null;
};

/** Translates nested onLayout coordinates into ScrollView content space. */
export const programIssueScrollOffset = (layout: ProgramIssueLayout): number | null => {
  if (
    typeof layout.scaffoldY !== "number"
    || !Number.isFinite(layout.scaffoldY)
    || typeof layout.weekY !== "number"
    || !Number.isFinite(layout.weekY)
  ) return null;
  let y = layout.scaffoldY + layout.weekY;
  if (
    typeof layout.sessionListY === "number"
    && Number.isFinite(layout.sessionListY)
    && typeof layout.sessionY === "number"
    && Number.isFinite(layout.sessionY)
  ) {
    y += layout.sessionListY + layout.sessionY;
  }
  return Math.max(y - 12, 0);
};

/** Captures every scaffold field regeneration could destroy. */
export const builderStructureSignature = (weeks: BuilderWeek[]): string =>
  JSON.stringify((weeks ?? []).map((week) => ({
    id: week.id,
    weekNumber: week.weekNumber,
    title: week.title,
    sessions: (week.sessions ?? []).map((session) => ({
      id: session.id,
      sessionNumber: session.sessionNumber,
      title: session.title,
      estimatedMinutes: session.estimatedMinutes,
      dayOffset: session.dayOffset ?? null,
      exercises: session.exercises ?? [],
    })),
  })));

/** True when the visible parameter inputs no longer describe the scaffold. */
export const scaffoldParametersAreStale = (
  config: BuilderScaffoldConfig | null,
  durationWeeks: number,
  sessionsPerWeek: number,
): boolean =>
  config !== null
  && (config.durationWeeks !== durationWeeks || config.sessionsPerWeek !== sessionsPerWeek);

/**
 * Collision-resistant and never derived from position.
 *
 * Position-derived ids are the bug above. A counter alone is not enough either,
 * because a session removed and re-added would reuse its predecessor's id
 * within one editing session.
 */
let idCounter = 0;
export const makeBuilderId = (prefix: string): string => {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
};

/** Offsets already occupied anywhere in the program. Collisions are program-wide. */
export const occupiedOffsets = (weeks: BuilderWeek[]): number[] =>
  (weeks ?? [])
    .flatMap((week) => week.sessions ?? [])
    .map((session) => session.dayOffset)
    .filter((offset): offset is number => Number.isInteger(offset));

export const canAddSession = (week: BuilderWeek): boolean =>
  (week?.sessions?.length ?? 0) < MAX_SESSIONS_PER_WEEK;

/** Lowest unused positive display ordinal within a week. */
export const nextSessionNumber = (week: BuilderWeek): number => {
  const used = new Set(
    (week?.sessions ?? [])
      .map((session) => session.sessionNumber)
      .filter((value): value is number => Number.isInteger(value) && value > 0),
  );
  for (let candidate = 1; candidate <= MAX_SESSIONS_PER_WEEK; candidate += 1) {
    if (!used.has(candidate)) return candidate;
  }
  return MAX_SESSIONS_PER_WEEK + 1;
};

/**
 * The first free day inside THIS week, or null when the week is full.
 *
 * Null is a real answer and the caller must refuse to add rather than create a
 * dateless session. A week holds seven days, so a full week and a week at
 * `MAX_SESSIONS_PER_WEEK` are the same condition.
 */
export const nextSessionOffset = (
  week: BuilderWeek,
  weeks: BuilderWeek[],
  durationWeeks: number,
): number | null => {
  if (!week) return null;
  const taken = new Set(occupiedOffsets(weeks));
  const weekStart = (week.weekNumber - 1) * 7;
  const totalDays = programDayCount(durationWeeks);
  for (let day = weekStart; day < weekStart + 7; day += 1) {
    if (totalDays > 0 && day >= totalDays) break;
    if (!taken.has(day)) return day;
  }
  return null;
};

export type AddSessionResult =
  | { ok: true; weeks: BuilderWeek[] }
  | { ok: false; message: string };

export const addSessionToWeek = (
  weeks: BuilderWeek[],
  weekId: string,
  durationWeeks: number,
): AddSessionResult => {
  const week = (weeks ?? []).find((candidate) => candidate.id === weekId);
  if (!week) return { ok: false, message: say("forms.program.weekGone") };
  if (!canAddSession(week)) {
    return { ok: false, message: say("forms.program.weekMax", { max: MAX_SESSIONS_PER_WEEK }) };
  }
  const offset = nextSessionOffset(week, weeks, durationWeeks);
  if (offset === null) {
    return { ok: false, message: say("forms.program.weekFull") };
  }

  const nextNumber = nextSessionNumber(week);
  const session: BuilderSession = {
    id: makeBuilderId("session"),
    sessionNumber: nextNumber,
    title: say("forms.program.session", { number: nextNumber }),
    estimatedMinutes: 60,
    exercises: [],
    isCompleted: false,
    dayOffset: offset,
  };
  return {
    ok: true,
    weeks: weeks.map((candidate) =>
      candidate.id === weekId ? { ...candidate, sessions: [...candidate.sessions, session] } : candidate,
    ),
  };
};

// ---------------------------------------------------------------------------
// Copy week
// ---------------------------------------------------------------------------

export type CopyWeekTarget = {
  weekId: string;
  weekNumber: number;
  /** "31 Aug – 6 Sep", or null when the program has no start date yet. */
  rangeLabel: string | null;
  sessionCount: number;
  /** True when copying would overwrite work. The screen must confirm first. */
  willReplace: boolean;
};

/**
 * Where week `sourceWeekNumber` may be copied.
 *
 * Only EXISTING weeks, never a new one. That is the whole difference between
 * this and the old Duplicate: duration is the coach's decision and copying is
 * not allowed to change it behind their back.
 */
export const copyWeekTargets = (
  weeks: BuilderWeek[],
  sourceWeekId: string,
  startDateKey: string | null | undefined,
  durationWeeks: number,
): CopyWeekTarget[] =>
  (weeks ?? [])
    .filter((week) => week.id !== sourceWeekId)
    .map((week) => {
      const range = programWeekDateRange(startDateKey, week.weekNumber, durationWeeks);
      return {
        weekId: week.id,
        weekNumber: week.weekNumber,
        rangeLabel: range ? programDateRangeLabel(range.firstDateKey, range.lastDateKey) : null,
        sessionCount: week.sessions?.length ?? 0,
        willReplace: (week.sessions?.length ?? 0) > 0,
      };
    });

export type CopyWeekResult =
  | { ok: true; weeks: BuilderWeek[] }
  | { ok: false; message: string };

/**
 * Copies one week's sessions onto another week's dates.
 *
 * Sessions get NEW ids — completion matches on session id, so a copy sharing
 * its source's identity would let one session's logged workout count as the
 * other's. Offsets are rebased onto the destination week rather than shifted
 * blindly, so the result lands inside the destination regardless of which
 * direction the copy went.
 */
export const copyWeekInto = (
  weeks: BuilderWeek[],
  sourceWeekId: string,
  targetWeekId: string,
): CopyWeekResult => {
  const source = (weeks ?? []).find((week) => week.id === sourceWeekId);
  const target = (weeks ?? []).find((week) => week.id === targetWeekId);
  if (!source) return { ok: false, message: say("forms.program.copyGone") };
  if (!target) return { ok: false, message: say("forms.program.copyPick") };
  if (source.id === target.id) return { ok: false, message: say("forms.program.copyOther") };

  const shift = (target.weekNumber - source.weekNumber) * 7;
  const copied = source.sessions.map((session, index) => ({
    ...session,
    exercises: (session.exercises ?? []).map((exercise) => {
      if (!exercise || typeof exercise !== "object") return exercise;
      const candidate = exercise as { suggestedSets?: unknown[] };
      return {
        ...candidate,
        ...(Array.isArray(candidate.suggestedSets)
          ? { suggestedSets: candidate.suggestedSets.map((set) =>
              set && typeof set === "object" ? { ...set } : set) }
          : {}),
      };
    }),
    id: makeBuilderId("session"),
    sessionNumber: index + 1,
    // Completion is derived from logs, and a fresh copy has none.
    isCompleted: false,
    dayOffset: typeof session.dayOffset === "number" ? session.dayOffset + shift : null,
  }));

  return {
    ok: true,
    // Duration is untouched: the array keeps exactly the weeks it had.
    weeks: weeks.map((week) => (week.id === targetWeekId ? { ...week, sessions: copied } : week)),
  };
};

// ---------------------------------------------------------------------------
// What the coach reads at the top of the builder
// ---------------------------------------------------------------------------

export type ScheduleSummary = {
  weekCount: number;
  sessionCount: number;
  /** "17 Aug – 13 Sep", or null without a start date. */
  rangeLabel: string | null;
  /** Sessions with no exercises. Named in the banner, never scored. */
  incompleteCount: number;
  /** Sessions with no day. Distinct from incomplete — a different fix. */
  undatedCount: number;
};

export const scheduleSummary = (
  weeks: BuilderWeek[],
  startDateKey: string | null | undefined,
  durationWeeks: number,
): ScheduleSummary => {
  const sessions = (weeks ?? []).flatMap((week) => week.sessions ?? []);
  const totalDays = programDayCount(durationWeeks);
  const lastDateKey =
    totalDays > 0 && startDateKey ? sessionDateKey(startDateKey, totalDays - 1) : null;

  return {
    weekCount: (weeks ?? []).length,
    sessionCount: sessions.length,
    rangeLabel: programDateRangeLabel(startDateKey, lastDateKey),
    incompleteCount: sessions.filter((session) => (session.exercises?.length ?? 0) === 0).length,
    undatedCount: sessions.filter((session) => !Number.isInteger(session.dayOffset)).length,
  };
};

/** One session row, fully resolved for display. No offset reaches the view. */
export type SessionRow = {
  id: string;
  title: string;
  dateLabel: string | null;
  exerciseCount: number;
  estimatedMinutes: number;
  /** What is missing, in words, or null when the row is complete. */
  missing: string | null;
};

export const sessionRow = (
  session: BuilderSession,
  startDateKey: string | null | undefined,
  /**
   * Whether a resolved date is REQUIRED for this row to be complete.
   *
   * False for a library template, which has no start date by definition. With
   * it left at true a template reported "Pick a date" on every session —
   * naming a field the template screen does not have, and hiding the real
   * problem, which is usually that the session has no exercises.
   */
  requireDate = true,
): SessionRow => {
  const dateLabel = formatClientProgramDate(sessionDateKey(startDateKey, session.dayOffset));
  const exerciseCount = session.exercises?.length ?? 0;
  return {
    id: session.id,
    title: session.title?.trim() || say("forms.program.session", { number: session.sessionNumber }),
    dateLabel,
    exerciseCount,
    estimatedMinutes: session.estimatedMinutes,
    /*
     * Stated in words rather than as a badge. "No exercises yet" tells the
     * coach what to do; a red dot tells them only that something is wrong.
     */
    missing: requireDate && !dateLabel
      ? say("forms.program.pickDate")
      : exerciseCount === 0
        ? say("forms.program.noExercises")
        : null,
  };
};

/** Week rows are ordered by number so a copy can never reorder the program. */
export const weekRangeLabel = (
  startDateKey: string | null | undefined,
  weekNumber: number,
  durationWeeks: number,
): string | null => {
  const range = programWeekDateRange(startDateKey, weekNumber, durationWeeks);
  return range ? programDateRangeLabel(range.firstDateKey, range.lastDateKey) : null;
};
