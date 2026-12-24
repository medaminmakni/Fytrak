import { addDaysToDateKey, isValidDateKey } from "../../utils/dateKeys";
import { buildWeightTrend, type WeightTrend } from "../coaching/weightTrend";
import { mondayOf, type WeekDay } from "../motivation/weekProgress";

/**
 * One client week, Monday to Sunday, as facts.
 *
 * Counts and averages of what was logged, always next to how many days they
 * come from. No score and no grade: what a week means depends on the client,
 * and saying so is what the coach's reply is for.
 */

export const REVIEW_REPLY_MAX = 1000;
/** How far back the page can go. */
export const REVIEW_WEEKS_BACK = 12;

type Workout = {
  date?: string | null;
  name?: string;
  duration?: number;
  totalVolume?: number;
  checkIn?: { sleepHours?: number; energy?: number; painFlagged?: boolean; painNote?: string } | null;
};
type Meal = { date?: string | null; calories?: number; protein?: number };
type Metric = { date?: string; weight?: number };

export type WeeklyReview = {
  days: WeekDay[];
  sessions: number;
  /** Days the coach planned a session on. */
  plannedSessions: number;
  minutes: number;
  volumeKg: number;
  /** Null when no finished day has a meal. */
  food: { daysLogged: number; calories: number; protein: number } | null;
  /** Meals exist for today, which is not over, so they are not in the average. */
  todayFoodLeftOut: boolean;
  weight: WeightTrend | null;
  sleep: { hours: number; answers: number } | null;
  energy: { rating: number; answers: number } | null;
  pains: { dateKey: string; note: string | null }[];
};

const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const round1 = (value: number) => Math.round(value * 10) / 10;

/** The week to open on: this one on a Sunday, otherwise the last finished one. */
export const defaultReviewWeek = (todayKey: string): string => {
  const monday = mondayOf(todayKey);
  return addDaysToDateKey(monday, 6) === todayKey ? monday : addDaysToDateKey(monday, -7);
};

export const weekEnd = (monday: string): string => addDaysToDateKey(monday, 6);

/** Null when that step would leave the range the page covers. */
export const stepReviewWeek = (monday: string, step: 1 | -1, todayKey: string): string | null => {
  const next = addDaysToDateKey(monday, step * 7);
  const newest = mondayOf(todayKey);
  return next > newest || next < addDaysToDateKey(newest, -7 * REVIEW_WEEKS_BACK) ? null : next;
};

export function buildWeeklyReview(input: {
  monday: string;
  /** The CLIENT's today. */
  todayKey: string;
  workouts: readonly Workout[];
  meals: readonly Meal[];
  /** Newest first, reaching back one week further than the review. */
  metrics: readonly Metric[];
  plannedDateKeys: ReadonlySet<string>;
}): WeeklyReview {
  const { monday, todayKey } = input;
  const sunday = weekEnd(monday);
  const inWeek = (key: unknown): key is string => isValidDateKey(key) && key >= monday && key <= sunday;

  const workouts = input.workouts.filter((workout) => inWeek(workout.date));
  const trained = new Set(workouts.map((workout) => workout.date));
  const days = Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDaysToDateKey(monday, index);
    return { dateKey, trained: trained.has(dateKey), isToday: dateKey === todayKey, isFuture: dateKey > todayKey };
  });

  const byDay = new Map<string, { calories: number; protein: number }>();
  let todayFoodLeftOut = false;
  for (const meal of input.meals) {
    if (!inWeek(meal.date)) continue;
    // Half a day of meals would drag the average down.
    if (meal.date >= todayKey) { todayFoodLeftOut = true; continue; }
    const day = byDay.get(meal.date) ?? { calories: 0, protein: 0 };
    byDay.set(meal.date, { calories: day.calories + num(meal.calories), protein: day.protein + num(meal.protein) });
  }
  const foodDays = [...byDay.values()];

  const answered = (pick: (checkIn: NonNullable<Workout["checkIn"]>) => unknown) =>
    workouts
      .map((workout) => (workout.checkIn ? pick(workout.checkIn) : undefined))
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const sleep = answered((checkIn) => checkIn.sleepHours);
  const energy = answered((checkIn) => checkIn.energy);

  return {
    days,
    sessions: workouts.length,
    plannedSessions: days.filter((day) => input.plannedDateKeys.has(day.dateKey)).length,
    minutes: Math.round(workouts.reduce((sum, workout) => sum + num(workout.duration), 0)),
    volumeKg: Math.round(workouts.reduce((sum, workout) => sum + num(workout.totalVolume), 0)),
    food: foodDays.length === 0 ? null : {
      daysLogged: foodDays.length,
      calories: Math.round(mean(foodDays.map((day) => day.calories))),
      protein: Math.round(mean(foodDays.map((day) => day.protein))),
    },
    todayFoodLeftOut,
    weight: buildWeightTrend(input.metrics, sunday),
    sleep: sleep.length === 0 ? null : { hours: round1(mean(sleep)), answers: sleep.length },
    energy: energy.length === 0 ? null : { rating: round1(mean(energy)), answers: energy.length },
    pains: workouts
      .filter((workout) => workout.checkIn?.painFlagged === true)
      .map((workout) => ({ dateKey: workout.date as string, note: workout.checkIn?.painNote?.trim() || null }))
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
  };
}

/** Adds a ready-made sentence to what is already written, without repeating it. */
export const addSentence = (draft: string, sentence: string): string => {
  if (draft.includes(sentence)) return draft;
  const next = draft.trim() ? `${draft.trim()} ${sentence}` : sentence;
  return next.length <= REVIEW_REPLY_MAX ? next : draft;
};
