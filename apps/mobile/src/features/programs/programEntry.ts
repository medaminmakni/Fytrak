import { say } from "../../i18n/say";
import { daysBetweenDateKeys, isValidDateKey } from "../../utils/dateKeys";
import {
  classifyProgramsForDate,
  type ManageableProgram,
  type ManagedProgram,
} from "./programManagement";
import { sessionDateKey } from "./programSchedule";
import { findSessionCompletions, type CompletionCandidate } from "./programWorkout";

/**
 * What a coach sees when they open a client's programs, derived and nothing more.
 *
 * This module answers four questions and refuses to guess at any of them:
 * which program is running, how far into it the client is, how many of its
 * sessions they have actually logged, and which session comes next.
 *
 * WHY EVERY COUNT CAN BE NULL
 *
 * The logged-sessions figure is derived from the client's workout logs. If that
 * read failed, the honest answer is "we don't know" — not zero. A coach reading
 * "0 of 12 sessions logged" off a failed query concludes their client has done
 * nothing, and that is a lie told in the exact place they decide what to
 * prescribe next. `logsAvailable: false` therefore yields `loggedSessions:
 * null`, and the view renders the absence rather than a number.
 *
 * NEVER FEED IT THE CAPPED LISTENER
 *
 * A failed read is not the only way to get a number you cannot defend. The one
 * general workout listener, `subscribeToWorkouts`, is capped at 50 documents.
 * A twelve-week program at four sessions a week is 48 prescribed sessions and
 * manual logs share that same 50, so a count derived from it would start
 * silently undercounting exactly for the clients who train most — and it would
 * do so while looking completely plausible.
 *
 * The logs passed here come from `subscribeToProgramLogs`: only the logs that
 * carry one program's `sourceProgramId`, with a limit sized to that program and
 * a truncation flag. A truncated read is reported as unavailable, per program,
 * through `logsAvailable`.
 *
 * WHY THE DENOMINATOR EXCLUDES UNSCHEDULED SESSIONS
 *
 * Completion is proven by matching all four source fields on a log, one of
 * which is the scheduled date. A session with no `dayOffset` has no date, so it
 * can never be matched and can never be completed. Counting it in the
 * denominator would set a target the client is structurally unable to reach.
 * They are reported separately instead.
 *
 * NO RAW OFFSETS LEAVE THIS MODULE. `dayOffset` is the persisted placement and
 * stays in the model; every session that escapes carries a resolved `dateKey`.
 */

/*
 * Formatting lives in `programDateInput.ts` and nowhere else. This module
 * re-exports it so callers have one import for the screen, but it owns no
 * spelling of its own — that is how three different renderings of the same day
 * appeared in the first place.
 */
export { formatClientProgramDate, programDateRangeLabel } from "./programDateInput";

/** Structural, so this module never imports a service and stays harness-testable. */
export type EntryProgramSession = {
  id: string;
  title?: string | null;
  dayOffset?: number | null;
  estimatedMinutes?: number | null;
  exercises?: unknown[] | null;
};

export type EntryProgramWeek = {
  sessions?: EntryProgramSession[] | null;
};

export type EntryProgram = ManageableProgram & {
  title?: string | null;
  level?: string | null;
  coachName?: string | null;
  weeks?: EntryProgramWeek[] | null;
};

/** A session that has been placed on a real client-local date. */
export type ScheduledEntrySession = {
  id: string;
  title: string;
  dateKey: string;
  exerciseCount: number;
  /** Null when the coach never set one — never a default 60. */
  estimatedMinutes: number | null;
};

export type ProgramEntryCard<P extends EntryProgram> = ManagedProgram<P> & {
  /** 1-based week the client is in, or null when the program isn't running today. */
  weekNumber: number | null;
  totalWeeks: number;
  /** Sessions that carry a resolvable date — the only ones that can be completed. */
  scheduledSessions: number;
  /** Sessions with no `dayOffset`. Reported, not hidden, not counted. */
  unscheduledSessions: number;
  /** Null when the logs could not be read. Never 0 as a stand-in for unknown. */
  loggedSessions: number | null;
  /**
   * Sessions the client could have logged by now: every one dated before the
   * client's today, plus today's once it is logged. Today's unlogged session is
   * still open, so it is not yet owed. Null exactly when `loggedSessions` is.
   */
  dueSessions: number | null;
  /** Earliest session dated on or after today. Purely schedule-derived. */
  nextSession: ScheduledEntrySession | null;
};

export type ProgramEntryModel<P extends EntryProgram> = {
  active: ProgramEntryCard<P> | null;
  upcoming: ProgramEntryCard<P>[];
  /** Completed, superseded and unscheduled, newest first. Read-only history. */
  history: ProgramEntryCard<P>[];
  /** True when there is no published program at all. */
  isEmpty: boolean;
};

const sessionsOf = (program: EntryProgram): EntryProgramSession[] =>
  (program.weeks ?? [])
    .flatMap((week) => week?.sessions ?? [])
    .filter((session): session is EntryProgramSession => Boolean(session?.id));

/**
 * Every session placed on a real date, ascending.
 *
 * Sorted by the resolved date rather than by week and session number: those are
 * display ordinals, and a coach who reorders a week would otherwise see the
 * schedule march out of chronological order.
 */
export const scheduledSessionsOf = (program: EntryProgram): ScheduledEntrySession[] =>
  sessionsOf(program)
    .map((session) => {
      const dateKey = sessionDateKey(program.startDateKey, session.dayOffset);
      if (!dateKey) return null;
      return {
        id: session.id,
        title: session.title?.trim() || say("forms.program.untitledSession"),
        dateKey,
        exerciseCount: Array.isArray(session.exercises) ? session.exercises.length : 0,
        estimatedMinutes:
          typeof session.estimatedMinutes === "number" && session.estimatedMinutes > 0
            ? session.estimatedMinutes
            : null,
      };
    })
    .filter((session): session is ScheduledEntrySession => session !== null)
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : a.id.localeCompare(b.id)));

export const unscheduledSessionCount = (program: EntryProgram): number =>
  sessionsOf(program).filter((session) => !sessionDateKey(program.startDateKey, session.dayOffset)).length;

/**
 * Which week of the program `clientDateKey` falls in, 1-based.
 *
 * Null when the program has no start date or the date sits outside its span —
 * "Week 0 of 4" and "Week 7 of 4" are both nonsense a coach would have to
 * mentally correct.
 */
export const programWeekNumber = (
  startDateKey: string | null | undefined,
  clientDateKey: string,
  durationWeeks: number,
): number | null => {
  if (!isValidDateKey(startDateKey) || !isValidDateKey(clientDateKey)) return null;
  if (!Number.isInteger(durationWeeks) || durationWeeks < 1) return null;
  const elapsed = daysBetweenDateKeys(startDateKey as string, clientDateKey);
  if (elapsed < 0) return null;
  const week = Math.floor(elapsed / 7) + 1;
  return week > durationWeeks ? null : week;
};

/**
 * How many of this program's scheduled sessions the client actually logged.
 *
 * Source-matched on all four fields, the same derivation the trainee side uses.
 * A workout logged on the right day but against a different session — or no
 * session at all — is not this session's completion.
 */
export const countLoggedSessions = (
  program: EntryProgram,
  logs: CompletionCandidate[],
): number =>
  scheduledSessionsOf(program).filter(
    (session) => findSessionCompletions(logs, program.id, session.id, session.dateKey).length > 0,
  ).length;

/**
 * How many scheduled sessions have come due by `clientDateKey`.
 *
 * Past days count; today counts only once logged, because an unlogged session
 * on the client's own today is pending, not owed. This keeps `logged <= due`
 * and stops "3 of 4" from being read as a miss while the client is still
 * getting changed for the gym.
 */
export const countDueSessions = (
  program: EntryProgram,
  clientDateKey: string,
  logs: CompletionCandidate[],
): number => {
  if (!isValidDateKey(clientDateKey)) return 0;
  return scheduledSessionsOf(program).filter((session) =>
    session.dateKey < clientDateKey
    || (session.dateKey === clientDateKey
      && findSessionCompletions(logs, program.id, session.id, session.dateKey).length > 0),
  ).length;
};

/** The earliest session dated on or after today, or null once the schedule is exhausted. */
export const nextScheduledSession = (
  program: EntryProgram,
  clientDateKey: string,
): ScheduledEntrySession | null => {
  if (!isValidDateKey(clientDateKey)) return null;
  return scheduledSessionsOf(program).find((session) => session.dateKey >= clientDateKey) ?? null;
};

const toCard = <P extends EntryProgram>(
  managed: ManagedProgram<P>,
  clientDateKey: string,
  logs: CompletionCandidate[],
  logsAvailable: boolean,
): ProgramEntryCard<P> => {
  const scheduled = scheduledSessionsOf(managed);
  return {
    ...managed,
    weekNumber: programWeekNumber(managed.startDateKey, clientDateKey, managed.durationWeeks),
    totalWeeks: Number.isInteger(managed.durationWeeks) && managed.durationWeeks > 0 ? managed.durationWeeks : 0,
    scheduledSessions: scheduled.length,
    unscheduledSessions: unscheduledSessionCount(managed),
    // Unknown, not zero.
    loggedSessions: logsAvailable ? countLoggedSessions(managed, logs) : null,
    dueSessions: logsAvailable ? countDueSessions(managed, clientDateKey, logs) : null,
    nextSession: nextScheduledSession(managed, clientDateKey),
  };
};

/**
 * The whole read-only entry screen, as data.
 *
 * `clientDateKey` must be the CLIENT's today, resolved from their captured
 * timezone. A coach in London reading a client in Tunis must not have their own
 * device decide which program is running. When the client has no timezone the
 * caller passes an empty string and gets an empty model — the screen then says
 * so rather than classifying against the wrong calendar.
 */
export const buildProgramEntryModel = <P extends EntryProgram>(
  programs: P[],
  clientDateKey: string,
  logs: CompletionCandidate[] = [],
  /**
   * Per program when a function: logs are read one program at a time, so one
   * program's logs can be complete while another's were never read.
   */
  logsAvailable: boolean | ((programId: string) => boolean) = true,
): ProgramEntryModel<P> => {
  const classified = classifyProgramsForDate(programs ?? [], clientDateKey);
  const isAvailable = (programId: string) =>
    typeof logsAvailable === "function" ? logsAvailable(programId) : logsAvailable;
  const cards = classified.map((managed) =>
    toCard(managed, clientDateKey, logs, isAvailable(managed.id)));

  const active = cards.find((card) => card.lifecycle === "active") ?? null;
  const upcoming = cards
    .filter((card) => card.lifecycle === "upcoming")
    .sort((a, b) => String(a.startDateKey).localeCompare(String(b.startDateKey)));

  /*
   * Everything a coach can only read. Newest first by assignment time, because
   * a program with no start date has no other ordering available and falling
   * back to document id would look arbitrary.
   */
  const history = cards
    .filter((card) => card.lifecycle === "completed" || card.lifecycle === "superseded" || card.lifecycle === "unscheduled")
    .sort((a, b) => {
      const delta = (b.assignedAtMillis ?? 0) - (a.assignedAtMillis ?? 0);
      return delta !== 0 ? delta : b.id.localeCompare(a.id);
    });

  return { active, upcoming, history, isEmpty: cards.length === 0 };
};
