import { addDaysToDateKey, daysBetweenDateKeys, isValidDateKey } from "../../utils/dateKeys";

export const WEEKLY_GOAL_OPTIONS = [2, 3, 4, 5, 6] as const;

/** A stored goal, or null when the person has not chosen one. Never a default. */
export const readWeeklyGoal = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 7 ? value : null;

export type WeekDay = { dateKey: string; trained: boolean; isToday: boolean; isFuture: boolean };

export type WeekProgress = {
  /** Monday to Sunday, containing today. */
  days: WeekDay[];
  /** Days trained, not sessions: training twice on Monday is one day. */
  trainedDays: number;
  goal: number | null;
  goalReached: boolean;
  /**
   * Consecutive weeks with at least one training day.
   *
   * Weeks and not days, because a daily streak punishes rest, and rest is part
   * of the plan. This week only ever adds: having not trained YET breaks nothing.
   */
  weeksInARow: number;
  daysSinceLastWorkout: number | null;
  trainedToday: boolean;
};

export const mondayOf = (dateKey: string): string => {
  const weekday = new Date(`${dateKey}T12:00:00Z`).getUTCDay();
  return addDaysToDateKey(dateKey, -((weekday + 6) % 7));
};

type DatedLog = { date?: string | null; clientDateKey?: string | null };

export function buildWeekProgress(logs: readonly DatedLog[], todayKey: string, goal: number | null): WeekProgress {
  const trained = new Set(
    logs
      .map((log) => log.clientDateKey ?? log.date)
      .filter((key): key is string => isValidDateKey(key) && key <= todayKey),
  );
  const monday = mondayOf(todayKey);
  const days = Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDaysToDateKey(monday, index);
    return { dateKey, trained: trained.has(dateKey), isToday: dateKey === todayKey, isFuture: dateKey > todayKey };
  });
  const trainedDays = days.filter((day) => day.trained).length;

  const trainedWeeks = new Set([...trained].map(mondayOf));
  let weeksInARow = trainedWeeks.has(monday) ? 1 : 0;
  for (let week = addDaysToDateKey(monday, -7); trainedWeeks.has(week); week = addDaysToDateKey(week, -7)) {
    weeksInARow += 1;
  }

  const last = [...trained].sort().pop();
  return {
    days,
    trainedDays,
    goal,
    goalReached: goal !== null && trainedDays >= goal,
    weeksInARow,
    daysSinceLastWorkout: last ? daysBetweenDateKeys(last, todayKey) : null,
    trainedToday: trained.has(todayKey),
  };
}

export type TodayLine =
  | { key: "first" | "trainedToday" | "goalReached" | "oneToGo" | "comeback" }
  | { key: "weeks"; count: number };

/**
 * One true sentence about this person's own training, or nothing.
 *
 * Never guilt: someone coming back after a break is welcomed, not told how long
 * they were gone.
 */
export function pickTodayLine(week: WeekProgress): TodayLine | null {
  if (week.daysSinceLastWorkout === null) return { key: "first" };
  if (week.goalReached) return { key: "goalReached" };
  if (week.trainedToday) return { key: "trainedToday" };
  if (week.daysSinceLastWorkout >= 7) return { key: "comeback" };
  if (week.goal !== null && week.goal - week.trainedDays === 1) return { key: "oneToGo" };
  if (week.weeksInARow >= 2) return { key: "weeks", count: week.weeksInARow };
  return null;
}
