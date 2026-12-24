import { addDaysToDateKey, isValidDateKey } from "../../utils/dateKeys";

/**
 * This week's average weight against last week's.
 *
 * One weigh-in mostly shows water and food, so a coach who changes calories on
 * a single number is reacting to noise. Two averages can be compared; two
 * mornings cannot.
 *
 * States what was measured and nothing else: whether a change is good depends
 * on the goal, and that judgement belongs to the coach.
 */
export type WeightTrend = {
  currentAverage: number | null;
  currentCount: number;
  previousAverage: number | null;
  previousCount: number;
  /** Null until BOTH weeks have enough weigh-ins to be an average. */
  changeKg: number | null;
};

/** Fewer than this in a week is a single reading, not an average. */
export const MIN_WEIGH_INS = 2;

/**
 * "+0.5" or "-0.7", kept in one piece inside Arabic text. Without the isolate
 * marks the sign, the number and the unit change places.
 */
export const signedChange = (changeKg: number, text: string = String(changeKg)): string =>
  `\u2066${changeKg > 0 ? "+" : ""}${text}\u2069`;

const round1 = (value: number) => Math.round(value * 10) / 10;

export function buildWeightTrend(
  metrics: readonly { date?: string; weight?: number }[],
  clientTodayDateKey: string,
): WeightTrend | null {
  if (!isValidDateKey(clientTodayDateKey)) return null;

  // One weight per client day. The list arrives newest first, so the first one
  // seen for a day is the latest correction of it.
  const byDay = new Map<string, number>();
  metrics.forEach(({ date, weight }) => {
    if (!isValidDateKey(date) || typeof weight !== "number" || !(weight > 0)) return;
    if (!byDay.has(date)) byDay.set(date, weight);
  });

  const week = (daysBack: number) => {
    const from = addDaysToDateKey(clientTodayDateKey, -(daysBack + 6));
    const to = addDaysToDateKey(clientTodayDateKey, -daysBack);
    const values = [...byDay].filter(([day]) => day >= from && day <= to).map(([, weight]) => weight);
    const average = values.length > 0
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
    return { average, count: values.length };
  };

  const current = week(0);
  const previous = week(7);
  const comparable = current.count >= MIN_WEIGH_INS && previous.count >= MIN_WEIGH_INS;

  return {
    currentAverage: current.average === null ? null : round1(current.average),
    currentCount: current.count,
    previousAverage: previous.average === null ? null : round1(previous.average),
    previousCount: previous.count,
    // From the unrounded averages, so rounding twice cannot invent 0.1 kg.
    changeKg: comparable ? round1((current.average as number) - (previous.average as number)) : null,
  };
}
