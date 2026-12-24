import type { MacroTargets } from "../../types/domain";

/**
 * Below this, a number is a meal and not a day.
 *
 * One prescribed meal used to become the client's whole-day target the moment
 * they tapped "Apply targets", so a 550 kcal lunch turned into "eat 550 kcal
 * today". Diets of 800 kcal or less need medical supervision, and ordinary
 * low-calorie diets start around 1,000, so nothing under that is ever treated
 * as a daily goal here.
 */
export const MIN_DAILY_TARGET_KCAL = 1000;

export const isDailyTarget = (macros: Partial<MacroTargets> | null | undefined): macros is MacroTargets =>
  typeof macros?.calories === "number" && macros.calories >= MIN_DAILY_TARGET_KCAL;

/** What a coach's nutrition plan asks of the client. */
export type NutritionPlanKind = "daily_targets" | "single_meal" | "guidelines";

export const nutritionPlanKind = (macros: Partial<MacroTargets> | null | undefined): NutritionPlanKind => {
  if (isDailyTarget(macros)) return "daily_targets";
  return (macros?.calories ?? 0) > 0 ? "single_meal" : "guidelines";
};
