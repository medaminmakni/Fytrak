import { addDaysToDateKey, isValidDateKey } from "../../utils/dateKeys";
import { programDayCount, selectActiveProgram } from "./programSchedule";

export type ProgramLifecycle =
  | "active"
  | "upcoming"
  | "completed"
  | "superseded"
  | "unscheduled";

export type ManageableProgram = {
  id: string;
  startDateKey?: string | null;
  durationWeeks: number;
  status?: string | null;
  assignedAtMillis?: number | null;
};

export type ManagedProgram<P extends ManageableProgram> = P & {
  lifecycle: ProgramLifecycle;
  endDateKey: string | null;
};

/** Inclusive final client-local day covered by a program. */
export const programEndDateKey = (
  startDateKey: string | null | undefined,
  durationWeeks: number,
): string | null => {
  if (!isValidDateKey(startDateKey)) return null;
  const days = programDayCount(durationWeeks);
  if (days === 0) return null;
  return addDaysToDateKey(startDateKey as string, days - 1);
};

/**
 * Classifies published programs for the coach's read-only program entry.
 *
 * The active winner comes from the same resolver used by plan delivery. A
 * second published program covering today is therefore described as
 * superseded rather than accidentally presented as another active plan.
 */
export const classifyProgramsForDate = <P extends ManageableProgram>(
  programs: P[],
  clientDateKey: string,
): ManagedProgram<P>[] => {
  if (!isValidDateKey(clientDateKey)) return [];

  const published = (programs ?? []).filter((program) => program.status !== "draft");
  const active = selectActiveProgram(published, clientDateKey);

  return published.map((program) => {
    const start = isValidDateKey(program.startDateKey) ? program.startDateKey as string : null;
    const endDateKey = programEndDateKey(start, program.durationWeeks);

    if (!start || !endDateKey) {
      return { ...program, lifecycle: "unscheduled", endDateKey };
    }
    if (clientDateKey < start) {
      return { ...program, lifecycle: "upcoming", endDateKey };
    }
    if (clientDateKey > endDateKey) {
      return { ...program, lifecycle: "completed", endDateKey };
    }
    return {
      ...program,
      lifecycle: active?.id === program.id ? "active" : "superseded",
      endDateKey,
    };
  });
};
