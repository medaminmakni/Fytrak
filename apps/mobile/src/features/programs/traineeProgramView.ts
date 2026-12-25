import { say } from "../../i18n/say";
import { addDaysToDateKey, isValidDateKey } from "../../utils/dateKeys";
import { programDayCount, selectActiveProgram, sessionDateKey } from "./programSchedule";
import { formatClientProgramDate } from "./programDateInput";
import { findSessionCompletions, type CompletionCandidate } from "./programWorkout";

/**
 * What the trainee sees of their own program.
 *
 * THE RULE THIS FILE ENFORCES
 *
 * Nothing here is a score, a streak, or a verdict. A rest day is the plan
 * working, not a gap; a past session with no log is "No workout logged", not
 * "missed". Those two words are the whole difference between a schedule and a
 * report card, and this app stores a coach's decisions rather than grading the
 * person following them.
 *
 * Rest is a FIRST-CLASS ROW, never an absence. Leaving Tuesday out of the list
 * makes an empty Tuesday read as a failure; naming it "Rest day" makes it read
 * as what the coach actually chose.
 */

export type DayRowState =
  /** A source-matched log exists for this session. */
  | "done"
  /** The program covers the day and placed no session on it. */
  | "rest"
  /** Scheduled today, not yet logged. */
  | "today"
  /** Scheduled later. */
  | "upcoming"
  /** Scheduled in the past with no matching log. Stated, never scored. */
  | "not_logged"
  /** The logs could not be read, so completion is unknown rather than false. */
  | "unknown";

export type TraineeDayRow = {
  dateKey: string;
  /** "Mon 24 Aug". */
  dateLabel: string;
  /** Null on a rest day — there is no session to name. */
  sessionId: string | null;
  title: string | null;
  exerciseCount: number;
  estimatedMinutes: number | null;
  state: DayRowState;
};

export type TraineeProgramSession = {
  id: string;
  title?: string | null;
  dayOffset?: number | null;
  estimatedMinutes?: number | null;
  exercises?: unknown[] | null;
};

export type TraineeProgram = {
  id: string;
  title?: string | null;
  coachName?: string | null;
  startDateKey?: string | null;
  durationWeeks: number;
  status?: string | null;
  weeks?: { sessions?: TraineeProgramSession[] | null }[] | null;
};

const sessionsOf = (program: TraineeProgram): TraineeProgramSession[] =>
  (program?.weeks ?? []).flatMap((week) => week?.sessions ?? []).filter((s): s is TraineeProgramSession => Boolean(s?.id));

/**
 * Seven consecutive days from `fromDateKey`, every one of them present.
 *
 * `logsAvailable` distinguishes "not done" from "we could not check". Unlike a
 * whole-program completion total — which the capped workout listener cannot
 * prove — a seven-day window sits comfortably inside any recent-logs read, so
 * this is answerable where the program-wide count is not.
 */
export const traineeWeekRows = (
  program: TraineeProgram | null,
  fromDateKey: string,
  todayDateKey: string,
  logs: CompletionCandidate[] = [],
  logsAvailable = true,
): TraineeDayRow[] => {
  if (!program || !isValidDateKey(fromDateKey) || !isValidDateKey(todayDateKey)) return [];
  if (!isValidDateKey(program.startDateKey)) return [];

  const totalDays = programDayCount(program.durationWeeks);
  if (totalDays === 0) return [];
  const lastDateKey = addDaysToDateKey(program.startDateKey as string, totalDays - 1);

  const byDate = new Map<string, TraineeProgramSession>();
  sessionsOf(program).forEach((session) => {
    const key = sessionDateKey(program.startDateKey, session.dayOffset);
    // First session wins on a collision; validation blocks two per day, and
    // inventing a second row would be worse than showing the one that exists.
    if (key && !byDate.has(key)) byDate.set(key, session);
  });

  const rows: TraineeDayRow[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dateKey = addDaysToDateKey(fromDateKey, i);
    // Days outside the program are not this program's business.
    if (dateKey < (program.startDateKey as string) || dateKey > lastDateKey) continue;

    const session = byDate.get(dateKey) ?? null;
    const label = formatClientProgramDate(dateKey) as string;

    if (!session) {
      rows.push({
        dateKey, dateLabel: label, sessionId: null, title: null,
        exerciseCount: 0, estimatedMinutes: null, state: "rest",
      });
      continue;
    }

    const done = logsAvailable
      && findSessionCompletions(logs, program.id, session.id, dateKey).length > 0;

    let state: DayRowState;
    if (!logsAvailable) state = "unknown";
    else if (done) state = "done";
    else if (dateKey === todayDateKey) state = "today";
    else if (dateKey > todayDateKey) state = "upcoming";
    // Past and unlogged. NOT "missed" — the app records, it does not grade.
    else state = "not_logged";

    rows.push({
      dateKey,
      dateLabel: label,
      sessionId: session.id,
      title: session.title?.trim() || say("forms.program.untitledSession"),
      exerciseCount: Array.isArray(session.exercises) ? session.exercises.length : 0,
      estimatedMinutes:
        typeof session.estimatedMinutes === "number" && session.estimatedMinutes > 0
          ? session.estimatedMinutes
          : null,
      state,
    });
  }
  return rows;
};

/** The words each row state shows. Factual, never a judgement. */
export const dayRowLabel = (state: DayRowState): string => {
  switch (state) {
    case "done": return "Done";
    case "rest": return "Rest day";
    case "today": return "Today";
    case "upcoming": return "Upcoming";
    case "not_logged": return "No workout logged";
    default: return "Not checked";
  }
};

export type TraineeProgramState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "none" }
  | { kind: "upcoming"; startDateKey: string; startLabel: string; title: string }
  | { kind: "active"; weekNumber: number; totalWeeks: number; title: string }
  | { kind: "completed"; title: string };

/**
 * Which of the trainee-side states applies.
 *
 * Seven branches, each mapping to something the read path already produces. No
 * adherence, compliance or risk figure appears in any of them.
 */
export const traineeProgramState = (
  program: TraineeProgram | null,
  todayDateKey: string,
  loading = false,
  failed = false,
): TraineeProgramState => {
  if (loading) return { kind: "loading" };
  // A failed read is not "no program" — that would tell a trainee their coach
  // had removed their plan.
  if (failed) return { kind: "error" };
  if (!program || program.status === "draft") return { kind: "none" };

  const title = program.title?.trim() || say("myProgram.title");
  if (!isValidDateKey(program.startDateKey) || !isValidDateKey(todayDateKey)) return { kind: "none" };

  const totalDays = programDayCount(program.durationWeeks);
  if (totalDays === 0) return { kind: "none" };
  const start = program.startDateKey as string;
  const end = addDaysToDateKey(start, totalDays - 1);

  if (todayDateKey < start) {
    return { kind: "upcoming", startDateKey: start, startLabel: formatClientProgramDate(start) as string, title };
  }
  if (todayDateKey > end) return { kind: "completed", title };

  const elapsed = Math.floor(
    (Date.parse(`${todayDateKey}T00:00:00.000Z`) - Date.parse(`${start}T00:00:00.000Z`)) / 86400000,
  );
  return {
    kind: "active",
    weekNumber: Math.floor(elapsed / 7) + 1,
    totalWeeks: program.durationWeeks,
    title,
  };
};

/** How long a finished program stays visible to the trainee, in days. */
export const COMPLETED_PROGRAM_VISIBLE_DAYS = 14;

/**
 * Which program the trainee's program view is about.
 *
 * `selectActiveProgram` answers "what covers today", which is right for
 * resolving today's session but wrong here: used alone, a program starting
 * next Monday and one that finished yesterday both read as "No program yet",
 * and the `upcoming` / `completed` states above could never be reached.
 *
 * Order: the program covering today; else the nearest one yet to start; else
 * the most recently finished one, for a short window — a block that ended
 * months ago is history, not "your program".
 */
export const selectTraineeProgram = <
  P extends TraineeProgram & { assignedAtMillis?: number | null },
>(
  programs: P[],
  todayDateKey: string,
): P | null => {
  if (!isValidDateKey(todayDateKey)) return null;
  const active = selectActiveProgram(programs ?? [], todayDateKey);
  if (active) return active;

  const dated = (programs ?? []).filter((program) =>
    program.status !== "draft"
    && isValidDateKey(program.startDateKey)
    && programDayCount(program.durationWeeks) > 0,
  );
  const newestFirst = (a: P, b: P) =>
    (b.assignedAtMillis ?? 0) - (a.assignedAtMillis ?? 0) || b.id.localeCompare(a.id);

  const upcoming = dated
    .filter((program) => (program.startDateKey as string) > todayDateKey)
    .sort((a, b) => (a.startDateKey as string).localeCompare(b.startDateKey as string) || newestFirst(a, b));
  if (upcoming.length > 0) return upcoming[0];

  const endOf = (program: P) =>
    addDaysToDateKey(program.startDateKey as string, programDayCount(program.durationWeeks) - 1);
  const oldestVisibleEnd = addDaysToDateKey(todayDateKey, -COMPLETED_PROGRAM_VISIBLE_DAYS);
  const finished = dated
    .filter((program) => endOf(program) < todayDateKey && endOf(program) >= oldestVisibleEnd)
    .sort((a, b) => endOf(b).localeCompare(endOf(a)) || newestFirst(a, b));
  return finished[0] ?? null;
};

/** The session a program schedules on one date, or null on a rest day. */
export const programSessionOn = <S extends TraineeProgramSession>(
  program: (TraineeProgram & { weeks?: { sessions?: S[] | null }[] | null }) | null,
  dateKey: string,
): S | null => {
  if (!program || !isValidDateKey(dateKey)) return null;
  const sessions = (program.weeks ?? []).flatMap((week) => week?.sessions ?? []) as S[];
  return sessions.find((session) =>
    Boolean(session?.id) && sessionDateKey(program.startDateKey, session.dayOffset) === dateKey,
  ) ?? null;
};

/** The next session on or after today, so a rest day can name what follows. */
export const nextTraineeSession = (
  program: TraineeProgram | null,
  todayDateKey: string,
): { dateKey: string; dateLabel: string; title: string; exerciseCount: number } | null => {
  if (!program || !isValidDateKey(todayDateKey)) return null;
  const dated = sessionsOf(program)
    .map((session) => ({ session, dateKey: sessionDateKey(program.startDateKey, session.dayOffset) }))
    .filter((entry): entry is { session: TraineeProgramSession; dateKey: string } => entry.dateKey !== null)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const next = dated.find((entry) => entry.dateKey > todayDateKey);
  if (!next) return null;
  return {
    dateKey: next.dateKey,
    dateLabel: formatClientProgramDate(next.dateKey) as string,
    title: next.session.title?.trim() || say("forms.program.untitledSession"),
    exerciseCount: Array.isArray(next.session.exercises) ? next.session.exercises.length : 0,
  };
};
